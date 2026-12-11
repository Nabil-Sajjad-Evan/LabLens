// lib/reports-db.ts
// Saving and loading reports in Supabase. Raihan builds the real versions
// (branch feature-save-load). Until then these stubs let Ismail and everyone else
// import the functions without errors.
//
// Rules for the real versions:
// - Use createClient() from "@/lib/supabase/client" (the signed-in browser client).
// - Row-level security already limits every query to the signed-in user.
// - Do not change the function names or types. Ask Evan first.

import type { DraftReport, ReportSummary, SavedReport, TrendPoint, MatchKey } from "@/lib/types";

const NOT_BUILT = "Not built yet (Raihan: branch feature-save-load)";

// Save a checked report and all its results. Returns the new report id.
export async function saveReport(draft: DraftReport): Promise<{ id: string }> {
  void draft;
  throw new Error(NOT_BUILT);
}

// All of the signed-in user's reports, newest first.
export async function listReports(): Promise<ReportSummary[]> {
  throw new Error(NOT_BUILT);
}

// One report with its results. Pass "latest" for the newest report. null if none.
export async function getReport(idOrLatest: string): Promise<SavedReport | null> {
  void idOrLatest;
  throw new Error(NOT_BUILT);
}

// One test over time (for the Trends screen), oldest first.
// matchKey is e.g. "haemoglobin". Tests with no matchKey are not trended.
export async function getTrend(matchKey: MatchKey): Promise<TrendPoint[]> {
  void matchKey;
  throw new Error(NOT_BUILT);
}
