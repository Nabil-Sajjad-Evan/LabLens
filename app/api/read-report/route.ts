// app/api/read-report/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI, Type, type Schema } from "@google/genai";
import {
  MATCH_KEYS,
  type DraftReport,
  type DraftResult,
  type MatchKey,
  type ReadReportResponse,
} from "@/lib/types";

export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel request limit is ~4.5 MB)
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "application/pdf",
]);

const SYSTEM_INSTRUCTION = `You read lab reports and copy out what is printed. You do not interpret results, diagnose, or give advice. Return only JSON in the required shape.
- reportDate: the date of the report or sample collection, as YYYY-MM-DD, or null.
- labName: the name of the laboratory or hospital, or null.
- panel: the kind of test, such as "Blood count", or null.
- results: one entry per test line that has a test name. name is copied exactly as printed. value is the number for that test, or null if there is none. Remove thousands separators: "1,35,000" becomes 135000. unit is copied as printed, or "". normalLow and normalHigh are the two ends of the normal range printed beside the result ("13.0 - 17.0" gives 13.0 and 17.0). If only one end is printed or none, use null for the missing one.
- matchKey: choose from this exact list when the test clearly is one of them, otherwise null: haemoglobin, rbc, wbc, platelets, pcv, mcv, mch, mchc, rdw, neutrophils, lymphocytes, monocytes, eosinophils, basophils, esr, mpv, pdw.
- Never invent values. If the image is not a lab report or cannot be read, return an empty results list.`;

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    reportDate: { type: Type.STRING, nullable: true },
    labName: { type: Type.STRING, nullable: true },
    panel: { type: Type.STRING, nullable: true },
    results: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          matchKey: { type: Type.STRING, nullable: true },
          value: { type: Type.NUMBER, nullable: true },
          unit: { type: Type.STRING },
          normalLow: { type: Type.NUMBER, nullable: true },
          normalHigh: { type: Type.NUMBER, nullable: true },
        },
        required: ["name", "matchKey", "value", "unit", "normalLow", "normalHigh"],
      },
    },
  },
  required: ["reportDate", "labName", "panel", "results"],
};

const MATCH_KEY_SET = new Set<string>(MATCH_KEYS);

function toFiniteNumber(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const cleaned = val.replace(/,/g, "").trim();
    if (cleaned !== "" && !Number.isNaN(Number(cleaned))) {
      return Number(cleaned);
    }
  }
  return null;
}

function normalizeDate(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

function sanitizeDraftReport(raw: unknown): DraftReport | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.results)) return null;

  const results: DraftResult[] = [];
  for (const item of obj.results.slice(0, 60)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const name = typeof row.name === "string" ? row.name.trim() : "";
    if (!name) continue;

    const rawKey =
      typeof row.matchKey === "string" ? row.matchKey.trim().toLowerCase() : "";
    const matchKey: MatchKey | null = MATCH_KEY_SET.has(rawKey)
      ? (rawKey as MatchKey)
      : null;

    const unit = typeof row.unit === "string" ? row.unit.trim() : "";

    results.push({
      name,
      matchKey,
      value: toFiniteNumber(row.value),
      unit,
      normalLow: toFiniteNumber(row.normalLow),
      normalHigh: toFiniteNumber(row.normalHigh),
    });
  }

  return {
    reportDate: normalizeDate(obj.reportDate),
    labName:
      typeof obj.labName === "string" && obj.labName.trim() !== ""
        ? obj.labName.trim()
        : null,
    panel:
      typeof obj.panel === "string" && obj.panel.trim() !== ""
        ? obj.panel.trim()
        : null,
    results,
  };
}

function jsonError(
  status: number,
  error: Extract<ReadReportResponse, { ok: false }>["error"],
  message: string
) {
  return NextResponse.json<ReadReportResponse>(
    { ok: false, error, message },
    { status }
  );
}

export async function POST(request: Request) {
  // 1. Verify Supabase Bearer token
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token) {
    return jsonError(401, "unauthorized", "Please sign in to read a report.");
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return jsonError(500, "server", "Server authentication is not configured.");
  }

  const supabase = createClient(supabaseUrl, supabaseKey);
  const { data: userData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !userData.user) {
    return jsonError(401, "unauthorized", "Your session is invalid or expired.");
  }

  // 2. Parse multipart form and validate file type & size
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError(400, "unsupported_file", "Expected a multipart form upload.");
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return jsonError(400, "unsupported_file", "No report file was uploaded.");
  }

  const mimeType = file.type.toLowerCase();
  if (!ALLOWED_TYPES.has(mimeType)) {
    return jsonError(
      400,
      "unsupported_file",
      "Please upload a JPG, PNG, or PDF file."
    );
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return jsonError(
      413,
      "too_large",
      "File must be under 4 MB. Please compress or retake the photo."
    );
  }

  // 3. Call Gemini Flash models with structured JSON output & transient retry/fallback
  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) {
    return jsonError(500, "server", "AI service key is not configured.");
  }

  try {
    const bytes = await file.arrayBuffer();
    const base64Data = Buffer.from(bytes).toString("base64");
    const normalizedMime = mimeType === "image/jpg" ? "image/jpeg" : mimeType;

    const ai = new GoogleGenAI({ apiKey: geminiApiKey });
    const modelsToTry = [
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash-lite",
    ];
    let response;
    let lastError: unknown;

    for (let i = 0; i < modelsToTry.length; i++) {
      try {
        response = await ai.models.generateContent({
          model: modelsToTry[i],
          contents: [
            {
              role: "user",
              parts: [
                {
                  inlineData: {
                    data: base64Data,
                    mimeType: normalizedMime,
                  },
                },
                {
                  text: "Extract the lab report fields and test rows into the JSON schema.",
                },
              ],
            },
          ],
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
            temperature: 0,
          },
        });
        break;
      } catch (modelErr) {
        lastError = modelErr;
        const msg =
          modelErr instanceof Error ? modelErr.message : String(modelErr);
        const isTransient =
          msg.includes("503") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("429") ||
          msg.includes("RESOURCE_EXHAUSTED");
        if (!isTransient || i === modelsToTry.length - 1) {
          throw modelErr;
        }
        await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
      }
    }

    if (!response) {
      throw lastError ?? new Error("All Gemini models temporarily unavailable.");
    }

    const rawText = response.text;
    if (!rawText) {
      return jsonError(
        422,
        "unreadable",
        "We could not read any text from that file."
      );
    }

    const parsed = JSON.parse(rawText);
    const report = sanitizeDraftReport(parsed);

    if (!report || report.results.length === 0) {
      return jsonError(
        422,
        "unreadable",
        "We could not find any lab test results in that file."
      );
    }

    return NextResponse.json<ReadReportResponse>({ ok: true, report });
  } catch (err) {
    console.error("read-report error:", err instanceof Error ? err.message : err);
    return jsonError(
      500,
      "server",
      "Something went wrong while reading your report. Please try again."
    );
  }
}