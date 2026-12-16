// app/trends/page.tsx
// Screen C8: Trends (route: /trends)
"use client";

import { useEffect, useState } from "react";
import Screen from "@/components/Screen";
import { PageTitle, Meta } from "@/components/Headings";
import PrimaryButton from "@/components/PrimaryButton";
import SecondaryButton from "@/components/SecondaryButton";
import TextLink from "@/components/TextLink";
import TrendsChart from "./TrendsChart";
import { getTrend } from "@/lib/reports-db";
import { formatMonthYear, formatReportDate } from "@/lib/dates";
import { formatValue } from "@/lib/format";
import { MATCH_KEYS, type MatchKey, type TrendPoint } from "@/lib/types";

const MATCH_KEY_LABELS: Record<MatchKey, string> = {
  haemoglobin: "Haemoglobin",
  rbc: "Total RBC",
  wbc: "Total WBC",
  platelets: "Platelets",
  pcv: "PCV",
  mcv: "MCV",
  mch: "MCH",
  mchc: "MCHC",
  rdw: "RDW",
  neutrophils: "Neutrophils",
  lymphocytes: "Lymphocytes",
  monocytes: "Monocytes",
  eosinophils: "Eosinophils",
  basophils: "Basophils",
  esr: "ESR",
  mpv: "MPV",
  pdw: "PDW",
};

type SeriesItem = {
  key: MatchKey;
  label: string;
  points: TrendPoint[];
};

function getDirectionSummary(label: string, points: TrendPoint[]): {
  headline: string;
  detail: string;
} {
  const latest = points[points.length - 1];
  const prev = points[points.length - 2];

  let direction = "steady";
  let diffWord = "unchanged";
  if (latest.value > prev.value) {
    direction = "going up";
    diffWord = "up";
  } else if (latest.value < prev.value) {
    direction = "going down";
    diffWord = "down";
  }

  let normalNote = "";
  if (latest.normalLow !== null && latest.normalHigh !== null) {
    if (latest.value < latest.normalLow) {
      normalNote = " Lower than normal levels.";
    } else if (latest.value > latest.normalHigh) {
      normalNote = " Higher than normal levels.";
    } else {
      normalNote = " Within normal levels.";
    }
  }

  const headline =
    direction === "steady"
      ? `Your ${label.toLowerCase()} is steady.`
      : `Your ${label.toLowerCase()} is ${direction}.`;

  const detail =
    diffWord === "unchanged"
      ? `Latest: ${formatValue(latest.value)}, same as in ${formatMonthYear(prev.date)}.${normalNote}`
      : `Latest: ${formatValue(latest.value)}, ${diffWord} from ${formatValue(prev.value)} in ${formatMonthYear(prev.date)}.${normalNote}`;

  return { headline, detail };
}

export default function TrendsPage() {
  const [seriesList, setSeriesList] = useState<SeriesItem[]>([]);
  const [activeKey, setActiveKey] = useState<MatchKey | null>(null);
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
    Promise.all(
      MATCH_KEYS.map(async (key) => ({
        key,
        label: MATCH_KEY_LABELS[key],
        points: await getTrend(key),
      }))
    )
      .then((results) => {
        if (cancelled) return;
        const nonEmpty = results.filter((item) => item.points.length > 0);
        setSeriesList(nonEmpty);
        const firstTrendable = nonEmpty.find((item) => item.points.length >= 2);
        setActiveKey(firstTrendable?.key ?? nonEmpty[0]?.key ?? null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load your trends.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  if (loading) {
    return (
      <Screen active="Trends">
        <PageTitle>Trends</PageTitle>
        <p className="mt-6 text-[1.0625rem] text-muted">Loading your trends...</p>
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen active="Trends">
        <PageTitle>Trends</PageTitle>
        <div className="mt-5 rounded-md bg-warn-bg p-4 text-[1.0625rem] text-warn">
          <p className="font-bold">Could not load your trends.</p>
          <p className="mt-1">{error}</p>
        </div>
        <div className="mt-6">
          <SecondaryButton onClick={load}>Try again</SecondaryButton>
        </div>
      </Screen>
    );
  }

  if (seriesList.length === 0 || !activeKey) {
    return (
      <Screen active="Trends">
        <PageTitle>Trends</PageTitle>
        <p className="mt-5 text-[1.0625rem] text-muted">
          No reports yet. Add at least two saved reports to see how your test values
          change over time.
        </p>
        <div className="mt-8">
          <PrimaryButton href="/upload">Add a new report</PrimaryButton>
        </div>
      </Screen>
    );
  }

  const activeSeries =
    seriesList.find((item) => item.key === activeKey) ?? seriesList[0];
  const points = activeSeries.points;
  const readings = [...points].reverse();
  const unit = points[points.length - 1]?.unit ?? "";
  const canTrend = points.length >= 2;
  const direction = canTrend ? getDirectionSummary(activeSeries.label, points) : null;

  const dateSpan =
    points.length >= 2
      ? `, ${formatMonthYear(points[0].date)} to ${formatMonthYear(points[points.length - 1].date)}`
      : "";

  return (
    <Screen active="Trends">
      <PageTitle>Trends</PageTitle>
      <Meta>
        {points.length} {points.length === 1 ? "report" : "reports"}
        {dateSpan}
      </Meta>

      {/* Test selection tabs */}
      <div className="mt-5 flex gap-4 overflow-x-auto border-b border-rule">
        {seriesList.map((tab) => {
          const on = tab.key === activeSeries.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveKey(tab.key)}
              className={`-mb-px whitespace-nowrap pb-2.5 text-base transition-colors ${
                on
                  ? "border-b-[3px] border-brand font-bold text-ink"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {canTrend ? (
        <>
          <TrendsChart points={points} />

          {unit && (
            <p className="mt-3 text-[0.9375rem] text-muted">Values in {unit}.</p>
          )}

          {direction && (
            <section className="mt-5">
              <h2 className="font-serif text-[1.375rem] font-bold text-ink">
                {direction.headline}
              </h2>
              <p className="mt-1 text-[1.0625rem] leading-relaxed text-ink">
                {direction.detail}
              </p>
            </section>
          )}
        </>
      ) : (
        <div className="mt-6 rounded-md bg-tint p-4">
          <p className="text-[1.0625rem] font-bold text-ink">
            Add another report to see a trend for {activeSeries.label}.
          </p>
          <p className="mt-1 text-[0.9375rem] text-muted">
            Trends need at least two reports with this test.
          </p>
          <TextLink href="/upload" className="mt-2">
            Add a new report
          </TextLink>
        </div>
      )}

      {/* All readings table */}
      <section className="mt-7">
        <div className="border-b-2 border-ink pb-2">
          <h2 className="font-serif text-[1.375rem] font-bold text-ink">
            All readings
          </h2>
        </div>

        <div className="flex items-center justify-between border-b border-rule py-3 text-[0.9375rem] font-bold text-ink">
          <span className="w-1/3">Date</span>
          <span className="w-1/2">Name on report</span>
          <span className="w-1/6 text-right">Value</span>
        </div>

        <div className="divide-y divide-rule border-b border-rule">
          {readings.map((r) => (
            <div
              key={`${r.reportId}-${r.date}`}
              className="flex items-center justify-between py-3.5 text-[1.0625rem]"
            >
              <span className="w-1/3 text-ink">{formatReportDate(r.date)}</span>
              <span className="w-1/2 text-muted">{r.printedAs}</span>
              <span className="w-1/6 text-right font-serif font-bold text-ink">
                {formatValue(r.value)}
              </span>
            </div>
          ))}
        </div>

        <p className="mt-4 text-[1.0625rem] leading-relaxed text-muted">
          Different labs call the same test by different names. LabLens matches
          them for you, so one line covers every report.
        </p>
      </section>

      <div className="mt-8">
        <PrimaryButton href="/plan">See my plan</PrimaryButton>
      </div>
    </Screen>
  );
}
