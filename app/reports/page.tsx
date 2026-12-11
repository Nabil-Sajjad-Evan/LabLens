// app/reports/page.tsx
// Screen C12: Your reports (route: /reports)
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Screen from "@/components/Screen";
import { PageTitle, Meta } from "@/components/Headings";
import PrimaryButton from "@/components/PrimaryButton";
import SecondaryButton from "@/components/SecondaryButton";
import { listReports } from "@/lib/reports-db";
import { formatReportDate } from "@/lib/dates";
import type { ReportSummary } from "@/lib/types";

export default function ReportsPage() {
  const [reports, setReports] = useState<ReportSummary[]>([]);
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
    listReports()
      .then((data) => {
        if (!cancelled) {
          setReports(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load your reports.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  return (
    <Screen active="Reports">
      <PageTitle>Your reports</PageTitle>
      {!loading && !error && (
        <Meta>
          {reports.length} {reports.length === 1 ? "report" : "reports"}
        </Meta>
      )}

      {loading && (
        <p className="mt-6 text-[1.0625rem] text-muted">Loading your reports...</p>
      )}

      {error && (
        <div className="mt-5">
          <div className="rounded-md bg-warn-bg p-4 text-[1.0625rem] text-warn">
            <p className="font-bold">Could not load your reports.</p>
            <p className="mt-1">{error}</p>
          </div>
          <div className="mt-4">
            <SecondaryButton onClick={load}>Try again</SecondaryButton>
          </div>
        </div>
      )}

      {!loading && !error && reports.length === 0 && (
        <div className="mt-6">
          <p className="text-[1.0625rem] text-muted">
            No reports yet. Upload a photo or PDF of your lab report to get started.
          </p>
        </div>
      )}

      {!loading && !error && reports.length > 0 && (
        <>
          {/* Top divider */}
          <div className="mt-4 border-b-2 border-ink" />

          {/* Reports list */}
          <div className="divide-y divide-rule border-b border-rule">
            {reports.map((rep) => {
              const isOutside = rep.outsideCount > 0;
              const sub =
                [rep.panel ?? "Lab report", rep.labName ? `from ${rep.labName}` : null]
                  .filter(Boolean)
                  .join(" ");

              return (
                <Link
                  key={rep.id}
                  href={`/reports/${rep.id}`}
                  className="flex items-center justify-between py-4 transition-colors hover:bg-tint/40"
                >
                  <div>
                    <div className="font-serif text-[1.25rem] font-bold text-ink">
                      {formatReportDate(rep.reportDate)}
                    </div>
                    <div className="mt-0.5 text-[1.0625rem] text-muted">{sub}</div>
                    <div className="mt-2 flex items-center gap-2">
                      <span
                        className={`size-2.5 rounded-full ${
                          isOutside ? "bg-[#97480a]" : "bg-[#1f6b4f]"
                        }`}
                      />
                      <span
                        className={`text-[0.9375rem] font-bold ${
                          isOutside ? "text-[#97480a]" : "text-[#1f6b4f]"
                        }`}
                      >
                        {isOutside
                          ? `${rep.outsideCount} outside normal levels`
                          : "All within normal levels"}
                      </span>
                    </div>
                  </div>
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="flex-none text-muted"
                    aria-hidden="true"
                  >
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </Link>
              );
            })}
          </div>
        </>
      )}

      {/* Add a new report button */}
      <div className="mt-8">
        <PrimaryButton href="/upload">Add a new report</PrimaryButton>
      </div>
    </Screen>
  );
}
