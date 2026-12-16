// app/trends/TrendsChart.tsx
"use client";

import { useSyncExternalStore } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  ReferenceArea,
  CartesianGrid,
  Label,
} from "recharts";
import { formatMonthShort } from "@/lib/dates";
import { formatValue } from "@/lib/format";
import type { TrendPoint } from "@/lib/types";

interface CustomizedLabelProps {
  x?: number;
  y?: number;
  value?: number;
}

function CustomizedLabel({ x = 0, y = 0, value }: CustomizedLabelProps) {
  if (value === undefined) return null;
  return (
    <text
      x={x}
      y={y + 24}
      textAnchor="middle"
      className="font-serif text-[1.0625rem] font-bold text-ink"
      fill="var(--color-ink)"
    >
      {formatValue(value)}
    </text>
  );
}

const emptySubscribe = () => () => {};

export default function TrendsChart({ points }: { points: TrendPoint[] }) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isClient) {
    return (
      <div className="flex h-[16.25rem] w-full animate-pulse items-center justify-center rounded bg-tint text-muted">
        Loading chart...
      </div>
    );
  }

  // Use the latest normal levels available in the series.
  const latestWithRange = [...points]
    .reverse()
    .find((p) => p.normalLow !== null && p.normalHigh !== null);
  const normalLow = latestWithRange?.normalLow ?? null;
  const normalHigh = latestWithRange?.normalHigh ?? null;

  const numericBounds = points.map((p) => p.value);
  if (normalLow !== null) numericBounds.push(normalLow);
  if (normalHigh !== null) numericBounds.push(normalHigh);

  const rawMin = Math.min(...numericBounds);
  const rawMax = Math.max(...numericBounds);
  const span = rawMax - rawMin || Math.max(Math.abs(rawMax) * 0.2, 1);
  const yMin = Math.max(0, Math.floor((rawMin - span * 0.25) * 10) / 10);
  const yMax = Math.ceil((rawMax + span * 0.2) * 10) / 10;

  const chartData = points.map((item) => ({
    label: formatMonthShort(item.date),
    value: item.value,
  }));

  return (
    <div className="relative mt-4 h-[16.25rem] w-full select-none">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={chartData}
          margin={{ top: 16, right: 28, left: -12, bottom: 20 }}
        >
          {normalLow !== null && normalHigh !== null && (
            <ReferenceArea
              y1={normalLow}
              y2={normalHigh}
              fill="var(--color-zone)"
              fillOpacity={0.7}
            >
              <Label
                value={`Normal ${formatValue(normalLow)} – ${formatValue(normalHigh)}`}
                position="insideRight"
                fill="var(--color-ok)"
                className="text-[0.875rem] font-bold"
                style={{ fontWeight: 700 }}
                offset={10}
              />
            </ReferenceArea>
          )}

          <CartesianGrid
            vertical={false}
            stroke="var(--color-rule)"
            strokeDasharray="0"
          />

          <YAxis
            domain={[yMin, yMax]}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => formatValue(v)}
            tick={{ fill: "var(--color-muted)", fontSize: 13 }}
          />

          <XAxis
            dataKey="label"
            axisLine={{ stroke: "var(--color-ink)", strokeWidth: 1.5 }}
            tickLine={false}
            tick={{ fill: "var(--color-muted)", fontSize: 14 }}
            dy={8}
          />

          <Line
            type="linear"
            dataKey="value"
            stroke="var(--color-brand)"
            strokeWidth={3}
            dot={{
              r: 5,
              fill: "var(--color-brand)",
              stroke: "var(--color-brand)",
            }}
            label={<CustomizedLabel />}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
