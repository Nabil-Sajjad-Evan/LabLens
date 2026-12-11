// app/reports/_components/AllResultsView.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Screen from "@/components/Screen";
import ResultRow from "@/components/ResultRow";
import PrimaryButton from "@/components/PrimaryButton";
import SecondaryButton from "@/components/SecondaryButton";
import { PageTitle, Meta } from "@/components/Headings";
import { getReport } from "@/lib/reports-db";
import { formatReportDate } from "@/lib/dates";
import { formatValue } from "@/lib/format";
import { getStatus, type LabResult } from "@/lib/sample-data";
import { toLabResult, type SavedReport, type SavedResult } from "@/lib/types";

type TabKey = "all" | "low" | "high" | "normal";

export default function AllResultsView({ reportId }: { reportId: string }) {
  const [activeTab, setActiveTab] = useState<TabKey>("all");
  const [report, setReport] = useState<SavedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  function load() {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }

  useEffect(() => {
    let cancelled = false;
    getReport(reportId)
      .then((data) => {
        if (!cancelled) {
          setReport(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load this report.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reportId, reloadKey]);

  const backLink = (
    <Link
      href={`/reports/${reportId}`}
      className="mt-1 flex items-center gap-1.5 text-[1.0625rem] font-bold text-brand"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M15 18l-6-6 6-6" />
      </svg>
      Report summary
    </Link>
  );

  if (loading) {
    return (
      <Screen active="Reports" showAccount>
        {backLink}
        <PageTitle>All results</PageTitle>
        <p className="mt-6 text-[1.0625rem] text-muted">Loading results...</p>
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen active="Reports" showAccount>
        {backLink}
        <PageTitle>All results</PageTitle>
        <div className="mt-5 rounded-md bg-warn-bg p-4 text-[1.0625rem] text-warn">
          <p className="font-bold">Could not load results.</p>
          <p className="mt-1">{error}</p>
        </div>
        <div className="mt-6">
          <SecondaryButton onClick={load}>Try again</SecondaryButton>
        </div>
      </Screen>
    );
  }

  if (!report) {
    return (
      <Screen active="Reports" showAccount>
        {backLink}
        <PageTitle>All results</PageTitle>
        <p className="mt-5 text-[1.0625rem] text-muted">
          No reports yet. Upload a lab report to see your results.
        </p>
        <div className="mt-8">
          <PrimaryButton href="/upload">Add a new report</PrimaryButton>
        </div>
      </Screen>
    );
  }

  const labResults: LabResult[] = [];
  const noRangeResults: SavedResult[] = [];
  const missingValueNames: string[] = [];

  for (const r of report.results) {
    if (r.value === null) {
      missingValueNames.push(r.name);
    }
    const lr = toLabResult(r);
    if (lr) {
      labResults.push(lr);
    } else {
      noRangeResults.push(r);
    }
  }

  const lowResults = labResults.filter((r) => getStatus(r) === "low");
  const highResults = labResults.filter((r) => getStatus(r) === "high");
  const normalResults = labResults.filter((r) => getStatus(r) === "normal");
  const outsideResults = labResults.filter((r) => {
    const s = getStatus(r);
    return s === "low" || s === "high" || s === "urgent";
  });

  const countedTotal = outsideResults.length + normalResults.length;

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "all", label: "All", count: countedTotal },
    { key: "low", label: "Low", count: lowResults.length },
    { key: "high", label: "High", count: highResults.length },
    { key: "normal", label: "Normal", count: normalResults.length },
  ];

  const panelText = (report.panel ?? "lab report").toLowerCase();
  const labText = report.labName ? ` from ${report.labName}` : "";

  return (
    <Screen active="Reports" showAccount>
      {backLink}

      <PageTitle>All results</PageTitle>
      <Meta>
        {report.results.length} {report.results.length === 1 ? "result" : "results"},{" "}
        {panelText}
        {labText}, {formatReportDate(report.reportDate)}
      </Meta>

      {/* Filter Tabs */}
      <div className="mt-5 flex border-b border-rule" role="tablist">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 pb-2.5 text-center text-[1.0625rem] font-bold transition-colors ${
                isActive
                  ? "-mb-px border-b-[3px] border-ink font-bold text-ink"
                  : "text-muted hover:text-ink"
              }`}
            >
              {tab.label} <span className="font-serif font-bold">{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* All Tab (Grouped View) */}
      {activeTab === "all" && (
        <div className="mt-7">
          <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
            <h2 className="font-serif text-[1.375rem] font-semibold leading-snug text-ink">
              Outside normal levels
            </h2>
            <span className="font-serif text-[1.125rem] font-bold text-muted">
              {outsideResults.length}
            </span>
          </div>
          {outsideResults.length > 0 ? (
            <div>
              {outsideResults.map((r) => (
                <ResultRow key={r.id} result={r} showBar={false} />
              ))}
            </div>
          ) : (
            <p className="py-4 text-[1.0625rem] text-muted">
              No results outside normal levels.
            </p>
          )}

          <div className="mt-8 flex items-baseline justify-between border-b-2 border-ink pb-2">
            <h2 className="font-serif text-[1.375rem] font-semibold leading-snug text-ink">
              Normal
            </h2>
            <span className="font-serif text-[1.125rem] font-bold text-muted">
              {normalResults.length}
            </span>
          </div>
          {normalResults.length > 0 ? (
            <div>
              {normalResults.map((r) => (
                <ResultRow key={r.id} result={r} showBar={false} />
              ))}
            </div>
          ) : (
            <p className="py-4 text-[1.0625rem] text-muted">No normal results.</p>
          )}

          {noRangeResults.length > 0 && (
            <>
              <div className="mt-8 flex items-baseline justify-between border-b-2 border-ink pb-2">
                <h2 className="font-serif text-[1.375rem] font-semibold leading-snug text-ink">
                  No normal levels printed
                </h2>
                <span className="font-serif text-[1.125rem] font-bold text-muted">
                  {noRangeResults.length}
                </span>
              </div>
              <div className="divide-y divide-rule">
                {noRangeResults.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-baseline justify-between gap-3 py-[0.9375rem]"
                  >
                    <span className="text-lg font-bold">{r.name}</span>
                    {r.value !== null ? (
                      <span className="whitespace-nowrap">
                        <span className="font-serif text-[1.4375rem] font-bold text-ink">
                          {formatValue(r.value)}
                        </span>{" "}
                        <span className="text-[0.9375rem] text-muted">{r.unit}</span>
                      </span>
                    ) : (
                      <span className="text-[0.9375rem] text-warn">
                        No value on your report.
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Low Tab */}
      {activeTab === "low" && (
        <div className="mt-6">
          <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
            <h2 className="font-serif text-[1.375rem] font-semibold leading-snug text-ink">
              Low
            </h2>
            <span className="font-serif text-[1.125rem] font-bold text-muted">
              {lowResults.length}
            </span>
          </div>
          {lowResults.length > 0 ? (
            <div>
              {lowResults.map((r) => (
                <ResultRow key={r.id} result={r} showBar={false} />
              ))}
            </div>
          ) : (
            <p className="py-4 text-[1.0625rem] text-muted">No low results.</p>
          )}
        </div>
      )}

      {/* High Tab */}
      {activeTab === "high" && (
        <div className="mt-6">
          <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
            <h2 className="font-serif text-[1.375rem] font-semibold leading-snug text-ink">
              High
            </h2>
            <span className="font-serif text-[1.125rem] font-bold text-muted">
              {highResults.length}
            </span>
          </div>
          {highResults.length > 0 ? (
            <div>
              {highResults.map((r) => (
                <ResultRow key={r.id} result={r} showBar={false} />
              ))}
            </div>
          ) : (
            <p className="py-4 text-[1.0625rem] text-muted">No high results.</p>
          )}
        </div>
      )}

      {/* Normal Tab */}
      {activeTab === "normal" && (
        <div className="mt-6">
          <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
            <h2 className="font-serif text-[1.375rem] font-semibold leading-snug text-ink">
              Normal
            </h2>
            <span className="font-serif text-[1.125rem] font-bold text-muted">
              {normalResults.length}
            </span>
          </div>
          {normalResults.length > 0 ? (
            <div>
              {normalResults.map((r) => (
                <ResultRow key={r.id} result={r} showBar={false} />
              ))}
            </div>
          ) : (
            <p className="py-4 text-[1.0625rem] text-muted">No normal results.</p>
          )}
        </div>
      )}

      {missingValueNames.length > 0 && (
        <p className="mt-6 text-[0.875rem] leading-relaxed text-muted">
          No value was printed on your report for {missingValueNames.join(", ")}.
        </p>
      )}

      <div className="mt-7 pb-2">
        <PrimaryButton href={`/reports/${reportId}`}>Back to summary</PrimaryButton>
      </div>
    </Screen>
  );
}
