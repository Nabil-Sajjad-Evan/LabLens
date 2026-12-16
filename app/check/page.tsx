// app/check/page.tsx
// Screen C5: Check your results (route: /check)
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Screen from "@/components/Screen";
import PrimaryButton from "@/components/PrimaryButton";
import { saveReport } from "@/lib/reports-db";
import {
  DRAFT_KEY,
  type DraftReport,
  type DraftResult,
  type MatchKey,
} from "@/lib/types";

interface EditableResult {
  id: string;
  name: string;
  matchKey: MatchKey | null;
  value: string;
  unit: string;
  normalLow: string;
  normalHigh: string;
  needsAttention: boolean;
}

const DEMO_RESULTS: EditableResult[] = [
  {
    id: "hb",
    name: "Haemoglobin",
    matchKey: "haemoglobin",
    value: "11.8",
    unit: "g/dl",
    normalLow: "13.0",
    normalHigh: "17.0",
    needsAttention: false,
  },
  {
    id: "rbc",
    name: "Total RBC",
    matchKey: "rbc",
    value: "4.74",
    unit: "million/Cmm",
    normalLow: "4.5",
    normalHigh: "5.5",
    needsAttention: false,
  },
  {
    id: "esr",
    name: "ESR",
    matchKey: "esr",
    value: "36",
    unit: "mm",
    normalLow: "0",
    normalHigh: "10",
    needsAttention: false,
  },
  {
    id: "platelet",
    name: "Platelet count",
    matchKey: "platelets",
    value: "135000",
    unit: "/Cmm",
    normalLow: "150000",
    normalHigh: "450000",
    needsAttention: false,
  },
  {
    id: "mpv",
    name: "MPV",
    matchKey: "mpv",
    value: "",
    unit: "fl",
    normalLow: "7.5",
    normalHigh: "11.5",
    needsAttention: true,
  },
  {
    id: "wbc",
    name: "Total WBC",
    matchKey: "wbc",
    value: "6800",
    unit: "/Cmm",
    normalLow: "4000",
    normalHigh: "11000",
    needsAttention: false,
  },
];

function isoToDisplayDate(iso: string | null): string {
  if (!iso) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function parseUserDateToIso(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Accept YYYY-MM-DD directly
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  // Accept DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(trimmed);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const dd = String(day).padStart(2, "0");
      const mm = String(month).padStart(2, "0");
      return `${year}-${mm}-${dd}`;
    }
  }

  return null;
}

function parseNullableNumber(raw: string): number | null {
  const cleaned = raw.replace(/,/g, "").trim();
  if (cleaned === "") return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function draftToEditable(draft: DraftReport): EditableResult[] {
  return draft.results.map((r, index) => ({
    id: `${r.matchKey ?? "row"}-${index}`,
    name: r.name,
    matchKey: r.matchKey,
    value: r.value !== null ? String(r.value) : "",
    unit: r.unit,
    normalLow: r.normalLow !== null ? String(r.normalLow) : "",
    normalHigh: r.normalHigh !== null ? String(r.normalHigh) : "",
    needsAttention: r.value === null,
  }));
}

export default function CheckResultsPage() {
  const router = useRouter();
  const [isSampleMode, setIsSampleMode] = useState(true);
  const [panel, setPanel] = useState<string | null>("Blood count");
  const [reportDate, setReportDate] = useState("07/10/2026");
  const [labName, setLabName] = useState("Lab A");
  const [resultsData, setResultsData] = useState<EditableResult[]>(DEMO_RESULTS);
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as DraftReport;
      if (parsed && Array.isArray(parsed.results)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the saved draft from sessionStorage on load
        setIsSampleMode(false);
        setPanel(parsed.panel ?? null);
        setReportDate(isoToDisplayDate(parsed.reportDate));
        setLabName(parsed.labName ?? "");
        setResultsData(draftToEditable(parsed));
      }
    } catch {
      // Fall back to sample data if storage is unreadable
    }
  }, []);

  const updateRow = (
    id: string,
    field: "value" | "unit" | "normalLow" | "normalHigh",
    newValue: string
  ) => {
    setResultsData((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: newValue } : item))
    );
  };

  async function handleSave() {
    setSaveError(null);

    // Keep the "Try a sample report" demo path working without requiring DB setup
    if (isSampleMode) {
      router.push("/reports/latest");
      return;
    }

    const isoDate = parseUserDateToIso(reportDate);
    if (!isoDate) {
      setSaveError(
        "Please enter a valid report date (day / month / year, e.g. 07/10/2026) before saving."
      );
      return;
    }

    const draftResults: DraftResult[] = resultsData.map((row) => ({
      name: row.name,
      matchKey: row.matchKey,
      value: parseNullableNumber(row.value),
      unit: row.unit.trim(),
      normalLow: parseNullableNumber(row.normalLow),
      normalHigh: parseNullableNumber(row.normalHigh),
    }));

    const draft: DraftReport = {
      reportDate: isoDate,
      labName: labName.trim() !== "" ? labName.trim() : null,
      panel,
      results: draftResults,
    };

    setSaving(true);
    try {
      await saveReport(draft);
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // Ignore storage errors
      }
      router.push("/reports/latest");
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Could not save your report. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  const missingCount = resultsData.filter((r) => r.value.trim() === "").length;
  const visibleResults = showAll ? resultsData : resultsData.slice(0, 6);
  const hiddenCount = Math.max(0, resultsData.length - 6);

  return (
    <Screen active="Upload" showAccount>
      {/* Top back navigation */}
      <div className="pt-1">
        <Link
          href="/upload"
          className="inline-flex items-center gap-1 font-sans text-[1rem] font-bold text-brand hover:underline"
        >
          <span className="text-base leading-none">&lsaquo;</span> Back
        </Link>
      </div>

      {/* Title & Description */}
      <h1 className="mt-3 font-serif text-[1.875rem] font-bold leading-tight text-ink">
        Check your results
      </h1>
      <p className="mt-2 font-sans text-[1.0625rem] leading-relaxed text-ink">
        LabLens read these from your report. Compare them with your paper report and fix anything that looks wrong.
      </p>

      {/* Date Input Field */}
      <div className="mt-6">
        <label
          htmlFor="report-date"
          className="block font-sans text-[1rem] font-bold text-ink"
        >
          Report date (day / month / year)
        </label>
        <input
          id="report-date"
          type="text"
          placeholder="07/10/2026"
          value={reportDate}
          onChange={(e) => setReportDate(e.target.value)}
          className="mt-2 h-12 w-full rounded border border-ink bg-white px-3 font-serif text-[1.125rem] font-bold text-ink focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>

      {/* Lab Name Input Field */}
      <div className="mt-5">
        <label
          htmlFor="lab-name"
          className="block font-sans text-[1rem] font-bold text-ink"
        >
          Lab name
        </label>
        <input
          id="lab-name"
          type="text"
          placeholder="Lab name"
          value={labName}
          onChange={(e) => setLabName(e.target.value)}
          className="mt-2 h-12 w-full rounded border border-ink bg-white px-3 font-sans text-[1.0625rem] text-ink focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>

      {/* Results Header */}
      <div className="mt-8 flex items-baseline justify-between border-b-2 border-ink pb-2">
        <h2 className="font-serif text-[1.375rem] font-bold text-ink">
          {resultsData.length} {resultsData.length === 1 ? "result" : "results"} found
        </h2>
        {missingCount > 0 && (
          <span className="font-sans text-[0.9375rem] font-bold text-warn">
            {missingCount} {missingCount === 1 ? "needs" : "need"} a look
          </span>
        )}
      </div>

      {/* Result Rows */}
      <div className="divide-y divide-rule">
        {visibleResults.map((item) => {
          const isEmpty = item.value.trim() === "";

          return (
            <div
              key={item.id}
              className={
                item.needsAttention && isEmpty ? "-mx-5 bg-warn-bg px-5 py-4" : "py-4"
              }
            >
              <h3 className="font-sans text-[1.125rem] font-bold text-ink">
                {item.name}
              </h3>
              <div className="mt-2 flex flex-wrap items-baseline gap-2">
                <input
                  type="text"
                  aria-label={`${item.name} value`}
                  value={item.value}
                  placeholder={item.needsAttention ? "empty" : ""}
                  onChange={(e) => updateRow(item.id, "value", e.target.value)}
                  className={`h-11 w-32 rounded border border-ink bg-white px-3 font-serif text-[1.25rem] font-bold focus:outline-none focus:ring-1 focus:ring-brand ${
                    isEmpty
                      ? "text-center text-muted placeholder:font-sans placeholder:text-[1.125rem] placeholder:font-bold placeholder:text-muted"
                      : "text-right text-ink"
                  }`}
                />
                <input
                  type="text"
                  aria-label={`${item.name} unit`}
                  value={item.unit}
                  placeholder="unit"
                  onChange={(e) => updateRow(item.id, "unit", e.target.value)}
                  className="h-11 w-28 rounded border border-rule bg-white px-2.5 font-sans text-[0.9375rem] text-muted focus:border-ink focus:text-ink focus:outline-none focus:ring-1 focus:ring-brand"
                />
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-2 font-serif text-[0.9375rem] text-muted">
                <span>Normal levels:</span>
                <input
                  type="text"
                  aria-label={`${item.name} normal low`}
                  value={item.normalLow}
                  placeholder="low"
                  onChange={(e) => updateRow(item.id, "normalLow", e.target.value)}
                  className="h-9 w-24 rounded border border-rule bg-white px-2 text-right font-serif text-[0.9375rem] text-ink focus:border-ink focus:outline-none focus:ring-1 focus:ring-brand"
                />
                <span>&ndash;</span>
                <input
                  type="text"
                  aria-label={`${item.name} normal high`}
                  value={item.normalHigh}
                  placeholder="high"
                  onChange={(e) => updateRow(item.id, "normalHigh", e.target.value)}
                  className="h-9 w-24 rounded border border-rule bg-white px-2 text-right font-serif text-[0.9375rem] text-ink focus:border-ink focus:outline-none focus:ring-1 focus:ring-brand"
                />
              </div>

              {item.needsAttention && isEmpty && (
                <p className="mt-3 font-sans text-[0.9375rem] font-bold leading-snug text-warn">
                  There is no value for this on your report. Add it, or leave it empty.
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Show more / fewer results link */}
      {hiddenCount > 0 && (
        <div className="mt-6 border-b border-rule pb-5">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="font-sans text-[1.0625rem] font-bold text-brand underline decoration-brand underline-offset-4 hover:opacity-80"
          >
            {showAll ? "Show fewer results" : `Show ${hiddenCount} more results`}
          </button>
        </div>
      )}

      {/* Save error banner */}
      {saveError && (
        <div
          role="alert"
          className="mt-6 rounded-md border-2 border-warn bg-warn-bg p-4 text-ink"
        >
          <p className="font-sans text-[0.9375rem] font-bold text-warn">
            {saveError}
          </p>
        </div>
      )}

      {/* Bottom CTA Button */}
      <div className="mt-6">
        <PrimaryButton onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Looks right, show my results"}
        </PrimaryButton>
      </div>

      {/* Cancel Link */}
      <div className="mt-4 pb-4">
        <Link
          href="/upload"
          className="font-sans text-[1.0625rem] font-bold text-ink underline underline-offset-4 hover:text-muted"
        >
          Cancel
        </Link>
      </div>
    </Screen>
  );
}