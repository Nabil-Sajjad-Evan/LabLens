// app/reports/_components/ReportSummaryView.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Screen from "@/components/Screen";
import StatusBanner from "@/components/StatusBanner";
import ResultRow from "@/components/ResultRow";
import Note from "@/components/Note";
import PrimaryButton from "@/components/PrimaryButton";
import SecondaryButton from "@/components/SecondaryButton";
import TextLink from "@/components/TextLink";
import { PageTitle, Meta } from "@/components/Headings";
import { getReport } from "@/lib/reports-db";
import { formatReportDate } from "@/lib/dates";
import { disclaimer, getStatus, type LabResult, type Status } from "@/lib/sample-data";
import { toLabResult, type SavedReport } from "@/lib/types";

type ClassifiedItem = {
  id: string;
  labResult: LabResult;
  status: Status | null;
};

export default function ReportSummaryView({ reportId }: { reportId: string }) {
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
      href="/reports"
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
      All reports
    </Link>
  );

  if (loading) {
    return (
      <Screen active="Reports" showAccount>
        {backLink}
        <PageTitle>Report summary</PageTitle>
        <p className="mt-6 text-[1.0625rem] text-muted">Loading your report...</p>
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen active="Reports" showAccount>
        {backLink}
        <PageTitle>Report summary</PageTitle>
        <div className="mt-5 rounded-md bg-warn-bg p-4 text-[1.0625rem] text-warn">
          <p className="font-bold">Could not load this report.</p>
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
        <PageTitle>Report summary</PageTitle>
        <p className="mt-5 text-[1.0625rem] text-muted">
          {reportId === "latest"
            ? "No reports yet. Upload your first lab report to see a summary."
            : "We could not find this report."}
        </p>
        <div className="mt-8">
          <PrimaryButton href="/upload">Add a new report</PrimaryButton>
        </div>
      </Screen>
    );
  }

  const classified: ClassifiedItem[] = report.results
    .map((r) => {
      const labResult = toLabResult(r);
      if (!labResult) return null;
      return {
        id: r.id,
        labResult,
        status: getStatus(labResult),
      };
    })
    .filter((item): item is ClassifiedItem => item !== null);

  const urgentItems = classified.filter((c) => c.status === "urgent");
  const lowItems = classified.filter((c) => c.status === "low");
  const highItems = classified.filter((c) => c.status === "high");
  const normalItems = classified.filter((c) => c.status === "normal");

  const outsideItems = [...urgentItems, ...lowItems, ...highItems];
  const outsideCount = outsideItems.length;
  const countedTotal = outsideCount + normalItems.length;

  let tone: "info" | "urgent" | "ok" = "info";
  let bannerTitle = `${outsideCount} ${outsideCount === 1 ? "result is" : "results are"} outside normal levels`;
  let bannerText = "Please talk to your doctor about them.";

  if (urgentItems.length > 0) {
    tone = "urgent";
    bannerTitle = "Please see a doctor as soon as you can";
    bannerText =
      outsideCount === 1
        ? "1 result is beyond a critical limit."
        : `${outsideCount} results are outside normal levels, including ${urgentItems.length} urgent.`;
  } else if (outsideCount === 0) {
    tone = "ok";
    bannerTitle = "All your results are within normal levels";
    bannerText =
      normalItems.length > 0
        ? "Every result with normal levels is in the normal range."
        : "No results with normal levels were found on this report.";
  }

  const highlighted =
    outsideItems.length > 0 ? outsideItems.slice(0, 4) : normalItems.slice(0, 2);

  const metaParts = [
    report.panel ?? "Lab report",
    report.labName ? `from ${report.labName}` : null,
  ].filter(Boolean);

  return (
    <Screen active="Reports" showAccount>
      {backLink}

      <PageTitle>Report summary</PageTitle>
      <Meta>
        {metaParts.join(" ")}, {formatReportDate(report.reportDate)}
      </Meta>

      <StatusBanner
        tone={tone}
        title={bannerTitle}
        text={bannerText}
        counts={
          countedTotal > 0
            ? {
                low: lowItems.length,
                high: highItems.length,
                normal: normalItems.length,
              }
            : undefined
        }
      />

      {highlighted.length > 0 && (
        <>
          <div className="mt-8 flex items-baseline justify-between border-b-2 border-ink pb-2">
            <h2 className="font-serif text-[1.375rem] font-semibold leading-snug text-ink">
              {outsideItems.length > 0 ? "Outside normal levels" : "Normal results"}
            </h2>
            <span className="font-serif text-[0.9375rem] text-muted">
              {outsideItems.length > 0
                ? `${highlighted.length} of ${outsideItems.length}`
                : `${highlighted.length} of ${normalItems.length}`}
            </span>
          </div>

          <div className="divide-y divide-rule">
            {highlighted.map((item) => (
              <ResultRow key={item.id} result={item.labResult} />
            ))}
          </div>
        </>
      )}

      <TextLink href={`/reports/${reportId}/all`} className="mt-1">
        See all {report.results.length}{" "}
        {report.results.length === 1 ? "result" : "results"}
      </TextLink>

      <Note className="mt-6">{disclaimer}</Note>

      <div className="mt-7 pb-2">
        <PrimaryButton href="/trends">See how your results changed</PrimaryButton>
      </div>
    </Screen>
  );
}
