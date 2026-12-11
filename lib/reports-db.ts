// lib/reports-db.ts
// Saving and loading reports in Supabase.
// Uses createClient() from "@/lib/supabase/client" (the signed-in browser client).
// Row-level security already limits every query to the signed-in user.

import { createClient } from "@/lib/supabase/client";
import { getStatus } from "@/lib/sample-data";
import {
  MATCH_KEYS,
  toLabResult,
  type DraftReport,
  type MatchKey,
  type ReportSummary,
  type SavedReport,
  type SavedResult,
  type TrendPoint,
} from "@/lib/types";

type ResultRow = {
  id: string;
  position?: number;
  name: string;
  match_key: string | null;
  value: number | string | null;
  unit: string | null;
  normal_low: number | string | null;
  normal_high: number | string | null;
};

type ReportRow = {
  id: string;
  report_date: string;
  lab_name: string | null;
  panel: string | null;
  created_at?: string;
  results?: ResultRow[];
};

type TrendResultRow = {
  report_id: string;
  name: string;
  value: number | string | null;
  unit: string | null;
  normal_low: number | string | null;
  normal_high: number | string | null;
  reports:
    | {
        id: string;
        report_date: string;
        lab_name: string | null;
        created_at: string;
      }
    | {
        id: string;
        report_date: string;
        lab_name: string | null;
        created_at: string;
      }[]
    | null;
};

function toNumberOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toMatchKeyOrNull(value: string | null | undefined): MatchKey | null {
  if (!value) return null;
  return (MATCH_KEYS as readonly string[]).includes(value) ? (value as MatchKey) : null;
}

function mapSavedResult(row: ResultRow): SavedResult {
  return {
    id: row.id,
    name: row.name,
    matchKey: toMatchKeyOrNull(row.match_key),
    value: toNumberOrNull(row.value),
    unit: row.unit ?? "",
    normalLow: toNumberOrNull(row.normal_low),
    normalHigh: toNumberOrNull(row.normal_high),
  };
}

// Save a checked report and all its results. Returns the new report id.
export async function saveReport(draft: DraftReport): Promise<{ id: string }> {
  if (!draft.reportDate) {
    throw new Error("Report date is required before saving.");
  }

  const supabase = createClient();

  const { data: reportRow, error: reportError } = await supabase
    .from("reports")
    .insert({
      report_date: draft.reportDate,
      lab_name: draft.labName,
      panel: draft.panel,
    })
    .select("id")
    .single();

  if (reportError || !reportRow) {
    throw new Error(reportError?.message ?? "Could not save your report.");
  }

  if (draft.results.length > 0) {
    const resultRows = draft.results.map((result, index) => ({
      report_id: reportRow.id,
      position: index,
      name: result.name,
      match_key: result.matchKey,
      value: result.value,
      unit: result.unit ?? "",
      normal_low: result.normalLow,
      normal_high: result.normalHigh,
    }));

    const { error: resultsError } = await supabase.from("results").insert(resultRows);

    if (resultsError) {
      // Remove the parent report so no half-saved report stays in the database.
      await supabase.from("reports").delete().eq("id", reportRow.id);
      throw new Error(resultsError.message ?? "Could not save the report results.");
    }
  }

  return { id: reportRow.id };
}

// All of the signed-in user's reports, newest first.
export async function listReports(): Promise<ReportSummary[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("reports")
    .select(
      "id, report_date, lab_name, panel, results (id, name, match_key, value, unit, normal_low, normal_high)"
    )
    .order("report_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message ?? "Could not load your reports.");
  }

  const rows = (data ?? []) as ReportRow[];

  return rows.map((row) => {
    const savedResults = (row.results ?? []).map(mapSavedResult);
    let outsideCount = 0;

    for (const r of savedResults) {
      const labResult = toLabResult(r);
      if (!labResult) continue;
      const status = getStatus(labResult);
      if (status === "low" || status === "high" || status === "urgent") {
        outsideCount += 1;
      }
    }

    return {
      id: row.id,
      reportDate: row.report_date,
      labName: row.lab_name,
      panel: row.panel,
      outsideCount,
    };
  });
}

// One report with its results. Pass "latest" for the newest report. null if none.
export async function getReport(idOrLatest: string): Promise<SavedReport | null> {
  const supabase = createClient();

  let query = supabase
    .from("reports")
    .select(
      "id, report_date, lab_name, panel, results (id, position, name, match_key, value, unit, normal_low, normal_high)"
    );

  if (idOrLatest === "latest") {
    query = query
      .order("report_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1);
  } else {
    query = query.eq("id", idOrLatest).limit(1);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    throw new Error(error.message ?? "Could not load the report.");
  }

  if (!data) {
    return null;
  }

  const row = data as ReportRow;
  const sortedResults = [...(row.results ?? [])].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0)
  );

  return {
    id: row.id,
    reportDate: row.report_date,
    labName: row.lab_name,
    panel: row.panel,
    results: sortedResults.map(mapSavedResult),
  };
}

// One test over time (for the Trends screen), oldest first.
// matchKey is e.g. "haemoglobin". Tests with no matchKey are not trended.
export async function getTrend(matchKey: MatchKey): Promise<TrendPoint[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("results")
    .select(
      "report_id, name, value, unit, normal_low, normal_high, reports!inner (id, report_date, lab_name, created_at)"
    )
    .eq("match_key", matchKey)
    .not("value", "is", null);

  if (error) {
    throw new Error(error.message ?? "Could not load trend data.");
  }

  const rows = (data ?? []) as TrendResultRow[];

  const pointsWithSort = rows
    .map((row) => {
      const value = toNumberOrNull(row.value);
      const reportInfo = Array.isArray(row.reports) ? row.reports[0] : row.reports;
      if (value === null || !reportInfo) return null;

      return {
        createdAt: reportInfo.created_at,
        point: {
          reportId: row.report_id,
          date: reportInfo.report_date,
          value,
          unit: row.unit ?? "",
          lab: reportInfo.lab_name ?? null,
          printedAs: row.name,
          normalLow: toNumberOrNull(row.normal_low),
          normalHigh: toNumberOrNull(row.normal_high),
        } satisfies TrendPoint,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  pointsWithSort.sort((a, b) => {
    const dateCmp = a.point.date.localeCompare(b.point.date);
    if (dateCmp !== 0) return dateCmp;
    return a.createdAt.localeCompare(b.createdAt);
  });

  return pointsWithSort.map((item) => item.point);
}
