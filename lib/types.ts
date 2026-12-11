// lib/types.ts
// The shared "contract" for the backend. Ismail (AI reading), Raihan (saving and
// loading) and Evan (database, sign-in) all import these types, so nobody has to guess.
// Do not change this file without telling the whole team.

import type { LabResult } from "@/lib/sample-data";

// ---------------------------------------------------------------------------
// 1. What the AI returns (a "draft": not saved yet, the user checks every value)
// ---------------------------------------------------------------------------

// A fixed list used to match the same test across labs (Hb, HGB, Haemoglobin).
// The AI picks one of these, or null if the test is not on the list.
export const MATCH_KEYS = [
  "haemoglobin",
  "rbc",
  "wbc",
  "platelets",
  "pcv",
  "mcv",
  "mch",
  "mchc",
  "rdw",
  "neutrophils",
  "lymphocytes",
  "monocytes",
  "eosinophils",
  "basophils",
  "esr",
  "mpv",
  "pdw",
] as const;
export type MatchKey = (typeof MATCH_KEYS)[number];

export type DraftResult = {
  name: string; // exactly as printed on the report, e.g. "Hb"
  matchKey: MatchKey | null; // see MATCH_KEYS
  value: number | null; // null = no value on the report
  unit: string; // as printed, e.g. "g/dl". Empty string if none.
  normalLow: number | null; // lower end of the normal levels printed on the report
  normalHigh: number | null; // upper end. null if the report prints none.
};

export type DraftReport = {
  reportDate: string | null; // "YYYY-MM-DD", or null if not found
  labName: string | null;
  panel: string | null; // e.g. "Blood count"
  results: DraftResult[];
};

// Where the Reading page keeps the draft until the Check screen saves it.
// Use: sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
export const DRAFT_KEY = "lablens-draft";

// ---------------------------------------------------------------------------
// 2. The AI route: POST /api/read-report   (built by Ismail)
//    Request: multipart form with one field "file" (jpg, png or pdf, max 4 MB)
//             and the header  Authorization: Bearer <the user's Supabase access token>
// ---------------------------------------------------------------------------

export type ReadReportError =
  | "unauthorized" // missing or bad token
  | "too_large" // file over 4 MB
  | "unsupported_file" // not jpg, png or pdf
  | "unreadable" // the AI could not read it -> app goes to /unreadable
  | "not_a_lab_report"
  | "server"; // anything else

export type ReadReportResponse =
  | { ok: true; report: DraftReport }
  | { ok: false; error: ReadReportError; message: string };

// ---------------------------------------------------------------------------
// 3. What comes back from the database (built by Raihan in lib/reports-db.ts)
// ---------------------------------------------------------------------------

export type SavedResult = DraftResult & { id: string };

export type SavedReport = {
  id: string;
  reportDate: string; // "YYYY-MM-DD"
  labName: string | null;
  panel: string | null;
  results: SavedResult[];
};

export type ReportSummary = {
  id: string;
  reportDate: string;
  labName: string | null;
  panel: string | null;
  outsideCount: number; // results that are low, high or urgent (use getStatus)
};

export type TrendPoint = {
  reportId: string;
  date: string; // "YYYY-MM-DD"
  value: number;
  unit: string;
  lab: string | null;
  printedAs: string; // the name as printed on that report
  normalLow: number | null;
  normalHigh: number | null;
};

// The UI components use the LabResult type from lib/sample-data.ts.
// A result with no value is kept (status null). A result with no printed normal
// levels cannot be shown on a range bar, so this returns null for it.
export function toLabResult(r: SavedResult): LabResult | null {
  if (r.normalLow === null || r.normalHigh === null) return null;
  return {
    id: r.id,
    name: r.name,
    value: r.value,
    unit: r.unit,
    normalLow: r.normalLow,
    normalHigh: r.normalHigh,
    // Critical (urgent) limits come only from a published list kept in code, never from the AI.
    ...(r.matchKey === "platelets" ? { criticalLow: 20000 } : {}),
  };
}
