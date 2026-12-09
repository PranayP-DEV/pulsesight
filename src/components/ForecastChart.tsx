"use client";

import { useState } from "react";
import type { AnalyticsResult, ForecastPoint } from "@/lib/analytics";

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700";

const SVG_WIDTH = 820;
const SVG_HEIGHT = 340;
const PAD = { top: 24, right: 24, bottom: 48, left: 68 } as const;
const PLOT_W = SVG_WIDTH - PAD.left - PAD.right;
const PLOT_H = SVG_HEIGHT - PAD.top - PAD.bottom;

export interface ForecastChartProps {
  analytics: AnalyticsResult;
  simulatedForecast: readonly ForecastPoint[];
  improvementPercent: number;
  unit?: string;
}

interface InspectedPoint {
  date: string;
  kind: string;
  valueText: string;
  detailText: string;
}

function formatNumber(value: number, unit?: string): string {
  const formatted = Number.isInteger(value)
    ? value.toLocaleString("en-US")
    : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (!unit) return formatted;
  if (unit === "USD") return `$${formatted}`;
  if (unit === "%") return `${formatted}%`;
  return `${formatted} ${unit}`;
}

export function ForecastChart({
  analytics,
  simulatedForecast,
  improvementPercent,
  unit,
}: ForecastChartProps) {
  const [viewMode, setViewMode] = useState<"chart" | "table">("chart");
  const [inspected, setInspected] = useState<InspectedPoint | null>(null);

  const hasWhatIf = improvementPercent !== 0;
  const histCount = analytics.series.length;
  const forecastCount = analytics.forecast.length;
  const totalCount = Math.max(1, histCount + forecastCount);

  const allYValues: number[] = [];
  for (const pt of analytics.series) {
    allYValues.push(pt.value, pt.movingAverage7);
  }
  for (const f of analytics.forecast) {
    allYValues.push(f.predicted, f.lower95, f.upper95);
  }
  if (hasWhatIf) {
    for (const s of simulatedForecast) {
      allYValues.push(s.predicted);
    }
  }

  const rawMin = allYValues.length > 0 ? Math.min(...allYValues) : 0;
  const rawMax = allYValues.length > 0 ? Math.max(...allYValues) : 100;
  const span = rawMax - rawMin || Math.abs(rawMax) * 0.1 || 10;
  const yMin = rawMin - span * 0.08;
  const yMax = rawMax + span * 0.08;
  const ySpan = yMax - yMin || 1;

  const xAt = (idx: number): number => {
    if (totalCount <= 1) return PAD.left + PLOT_W / 2;
    return PAD.left + (idx / (totalCount - 1)) * PLOT_W;
  };

  const yAt = (val: number): number =>
    PAD.top + PLOT_H - ((val - yMin) / ySpan) * PLOT_H;

  const historicalPath = analytics.series
    .map((pt, idx) => `${idx === 0 ? "M" : "L"}${xAt(idx).toFixed(1)},${yAt(pt.value).toFixed(1)}`)
    .join(" ");

  const movingAvgPath = analytics.series
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"}${xAt(idx).toFixed(1)},${yAt(pt.movingAverage7).toFixed(1)}`
    )
    .join(" ");

  const lastHist = analytics.series[histCount - 1];
  const lastHistX = xAt(Math.max(0, histCount - 1));
  const lastHistY = yAt(lastHist?.value ?? 0);

  const forecastPath =
    analytics.forecast.length > 0
      ? [
          `M${lastHistX.toFixed(1)},${lastHistY.toFixed(1)}`,
          ...analytics.forecast.map(
            (pt, idx) =>
              `L${xAt(histCount + idx).toFixed(1)},${yAt(pt.predicted).toFixed(1)}`
          ),
        ].join(" ")
      : "";

  const whatIfPath =
    hasWhatIf && simulatedForecast.length > 0
      ? [
          `M${lastHistX.toFixed(1)},${lastHistY.toFixed(1)}`,
          ...simulatedForecast.map(
            (pt, idx) =>
              `L${xAt(histCount + idx).toFixed(1)},${yAt(pt.predicted).toFixed(1)}`
          ),
        ].join(" ")
      : "";

  const ciPolygonPoints = (() => {
    if (analytics.forecast.length === 0) return "";
    const upperPts = analytics.forecast.map(
      (pt, idx) => `${xAt(histCount + idx).toFixed(1)},${yAt(pt.upper95).toFixed(1)}`
    );
    const lowerPts = [...analytics.forecast]
      .reverse()
      .map((pt, revIdx) => {
        const idx = analytics.forecast.length - 1 - revIdx;
        return `${xAt(histCount + idx).toFixed(1)},${yAt(pt.lower95).toFixed(1)}`;
      });
    return [...upperPts, ...lowerPts].join(" ");
  })();

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const val = yMin + t * ySpan;
    return { val, y: yAt(val) };
  });

  const xLabelIndices = Array.from(
    new Set([
      0,
      Math.floor((histCount - 1) / 2),
      Math.max(0, histCount - 1),
      totalCount - 1,
    ])
  ).filter((idx) => idx >= 0 && idx < totalCount);

  const getDateLabel = (idx: number): string => {
    if (idx < histCount) {
      return analytics.series[idx]?.date ?? "";
    }
    return analytics.forecast[idx - histCount]?.date ?? "";
  };

  const chartAriaLabel = `Time-series and ${forecastCount}-day forecast chart showing ${histCount} historical points, ${analytics.anomalies.length} detected anomalies, and 95% confidence interval${
    hasWhatIf ? ` with ${improvementPercent > 0 ? "+" : ""}${improvementPercent}% What-If overlay` : ""
  }.`;

  return (
    <section
      aria-labelledby="forecast-chart-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="forecast-chart-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Forecast Trajectory &amp; Anomaly Timeline
          </h2>
          <p className="text-sm text-slate-700">
            Historical baseline, 7-point moving average, z-score anomalies, and {forecastCount}-day 95% CI projection.
          </p>
        </div>

        <button
          type="button"
          aria-pressed={viewMode === "table"}
          onClick={() =>
            setViewMode((prev) => (prev === "chart" ? "table" : "chart"))
          }
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 ${FOCUS_RING}`}
        >
          {viewMode === "chart" ? "Data Table View" : "Chart View"}
        </button>
      </div>

      {viewMode === "chart" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900">
            <span className="inline-flex items-center gap-2">
              <svg aria-hidden="true" width="20" height="8" viewBox="0 0 20 8">
                <line x1="0" y1="4" x2="20" y2="4" stroke="#4338ca" strokeWidth="2.5" />
              </svg>
              Historical
            </span>
            <span className="inline-flex items-center gap-2">
              <svg aria-hidden="true" width="20" height="8" viewBox="0 0 20 8">
                <line
                  x1="0"
                  y1="4"
                  x2="20"
                  y2="4"
                  stroke="#475569"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                />
              </svg>
              7-Pt Moving Avg
            </span>
            <span className="inline-flex items-center gap-2">
              <svg aria-hidden="true" width="20" height="8" viewBox="0 0 20 8">
                <line
                  x1="0"
                  y1="4"
                  x2="20"
                  y2="4"
                  stroke="#047857"
                  strokeWidth="2.5"
                  strokeDasharray="5 3"
                />
              </svg>
              Linear Forecast (95% CI)
            </span>
            {hasWhatIf ? (
              <span className="inline-flex items-center gap-2">
                <svg aria-hidden="true" width="20" height="8" viewBox="0 0 20 8">
                  <line
                    x1="0"
                    y1="4"
                    x2="20"
                    y2="4"
                    stroke="#6d28d9"
                    strokeWidth="2.5"
                    strokeDasharray="2 3"
                  />
                </svg>
                What-If ({improvementPercent > 0 ? "+" : ""}
                {improvementPercent}%)
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
                <polygon points="6,1 11,6 6,11 1,6" fill="#b45309" />
              </svg>
              Warning (|z| &ge; 2.0)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
                <circle cx="6" cy="6" r="4.5" fill="#be123c" stroke="#fff" strokeWidth="1.5" />
              </svg>
              Critical (|z| &ge; 2.8)
            </span>
          </div>

          <div className="overflow-x-auto">
            <svg
              role="img"
              aria-label={chartAriaLabel}
              viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
              className="h-auto w-full min-w-[540px]"
            >
              <title>PulseSight Forecast and Anomaly Chart</title>
              <desc>{chartAriaLabel}</desc>

              {/* Horizontal grid lines & Y axis labels */}
              {yTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={PAD.left}
                    y1={tick.y}
                    x2={SVG_WIDTH - PAD.right}
                    y2={tick.y}
                    stroke="#e2e8f0"
                    strokeWidth="1"
                  />
                  <text
                    x={PAD.left - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="#334155"
                  >
                    {formatNumber(Math.round(tick.val * 100) / 100)}
                  </text>
                </g>
              ))}

              {/* Historical -> Forecast divider */}
              {histCount > 0 ? (
                <line
                  x1={lastHistX}
                  y1={PAD.top}
                  x2={lastHistX}
                  y2={PAD.top + PLOT_H}
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              ) : null}

              {/* 95% confidence band */}
              {ciPolygonPoints ? (
                <polygon
                  points={ciPolygonPoints}
                  fill="#059669"
                  fillOpacity="0.14"
                />
              ) : null}

              {/* 7-point moving average */}
              {movingAvgPath ? (
                <path
                  d={movingAvgPath}
                  fill="none"
                  stroke="#475569"
                  strokeWidth="1.75"
                  strokeDasharray="6 4"
                />
              ) : null}

              {/* Historical line */}
              {historicalPath ? (
                <path
                  d={historicalPath}
                  fill="none"
                  stroke="#4338ca"
                  strokeWidth="2.5"
                />
              ) : null}

              {/* Baseline linear forecast */}
              {forecastPath ? (
                <path
                  d={forecastPath}
                  fill="none"
                  stroke="#047857"
                  strokeWidth="2.5"
                  strokeDasharray="5 4"
                />
              ) : null}

              {/* Simulated What-If overlay */}
              {whatIfPath ? (
                <path
                  d={whatIfPath}
                  fill="none"
                  stroke="#6d28d9"
                  strokeWidth="2.5"
                  strokeDasharray="2 3"
                />
              ) : null}

              {/* Interactive historical points + anomaly markers */}
              {analytics.series.map((pt, idx) => {
                const cx = xAt(idx);
                const cy = yAt(pt.value);
                const label = `${pt.date}: ${formatNumber(pt.value, unit)}, z=${pt.zScore}`;
                const onInspect = () =>
                  setInspected({
                    date: pt.date,
                    kind:
                      pt.anomalySeverity === "none"
                        ? "Historical"
                        : `${pt.anomalySeverity.toUpperCase()} Anomaly`,
                    valueText: formatNumber(pt.value, unit),
                    detailText: `7-pt MA: ${formatNumber(pt.movingAverage7, unit)} • z-score: ${pt.zScore}`,
                  });

                if (pt.anomalySeverity === "critical") {
                  return (
                    <circle
                      key={`h-${pt.date}-${idx}`}
                      cx={cx}
                      cy={cy}
                      r={6}
                      fill="#be123c"
                      stroke="#ffffff"
                      strokeWidth="2"
                      tabIndex={0}
                      aria-label={label}
                      onMouseEnter={onInspect}
                      onFocus={onInspect}
                      className="cursor-pointer outline-none focus:stroke-indigo-700"
                    />
                  );
                }

                if (pt.anomalySeverity === "warning") {
                  return (
                    <polygon
                      key={`h-${pt.date}-${idx}`}
                      points={`${cx},${cy - 6.5} ${cx + 6.5},${cy} ${cx},${cy + 6.5} ${cx - 6.5},${cy}`}
                      fill="#b45309"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      tabIndex={0}
                      aria-label={label}
                      onMouseEnter={onInspect}
                      onFocus={onInspect}
                      className="cursor-pointer outline-none"
                    />
                  );
                }

                return (
                  <circle
                    key={`h-${pt.date}-${idx}`}
                    cx={cx}
                    cy={cy}
                    r={3.5}
                    fill="#4338ca"
                    tabIndex={0}
                    aria-label={label}
                    onMouseEnter={onInspect}
                    onFocus={onInspect}
                    className="cursor-pointer opacity-75 hover:opacity-100 focus:opacity-100 outline-none"
                  />
                );
              })}

              {/* Interactive forecast points */}
              {analytics.forecast.map((pt, idx) => {
                const simPt = simulatedForecast[idx];
                const cx = xAt(histCount + idx);
                const cy = yAt(pt.predicted);
                const onInspect = () =>
                  setInspected({
                    date: pt.date,
                    kind: "Forecast",
                    valueText: formatNumber(pt.predicted, unit),
                    detailText: `95% CI: [${formatNumber(pt.lower95, unit)}, ${formatNumber(pt.upper95, unit)}]${
                      hasWhatIf && simPt
                        ? ` • What-If: ${formatNumber(simPt.predicted, unit)}`
                        : ""
                    }`,
                  });

                return (
                  <circle
                    key={`f-${pt.date}-${idx}`}
                    cx={cx}
                    cy={cy}
                    r={3.5}
                    fill="#047857"
                    tabIndex={0}
                    aria-label={`Forecast ${pt.date}: ${formatNumber(pt.predicted, unit)}`}
                    onMouseEnter={onInspect}
                    onFocus={onInspect}
                    className="cursor-pointer opacity-80 hover:opacity-100 focus:opacity-100 outline-none"
                  />
                );
              })}

              {/* X-axis labels */}
              {xLabelIndices.map((idx) => (
                <text
                  key={`x-${idx}`}
                  x={xAt(idx)}
                  y={SVG_HEIGHT - 14}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#334155"
                >
                  {getDateLabel(idx)}
                </text>
              ))}
            </svg>
          </div>

          <div
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900"
          >
            {inspected ? (
              <>
                <span className="font-semibold">
                  {inspected.date} ({inspected.kind}):{" "}
                  <span className="font-mono">{inspected.valueText}</span>
                </span>
                <span className="text-slate-700">{inspected.detailText}</span>
              </>
            ) : (
              <span className="text-slate-700">
                Hover or Tab-focus any chart point to inspect exact values, z-scores, and 95% confidence bounds.
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <caption className="bg-slate-50 px-4 py-2.5 text-left text-xs font-semibold text-slate-900">
              Historical Time-Series, {forecastCount}-Day Forecast, and What-If Values
            </caption>
            <thead className="bg-slate-100 text-slate-900">
              <tr>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">
                  Date
                </th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">
                  Type
                </th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">
                  Value
                </th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">
                  Moving Avg / 95% CI
                </th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">
                  Anomaly Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white text-slate-900">
              {analytics.series.map((pt) => (
                <tr key={`row-h-${pt.date}-${pt.index}`} className="hover:bg-slate-50">
                  <td className="px-3.5 py-2 font-mono">{pt.date}</td>
                  <td className="px-3.5 py-2">Historical</td>
                  <td className="px-3.5 py-2 font-mono font-medium">
                    {formatNumber(pt.value, unit)}
                  </td>
                  <td className="px-3.5 py-2 font-mono text-slate-700">
                    MA7: {formatNumber(pt.movingAverage7, unit)}
                  </td>
                  <td className="px-3.5 py-2">
                    {pt.anomalySeverity === "critical" ? (
                      <span className="inline-block rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                        Critical (z={pt.zScore})
                      </span>
                    ) : pt.anomalySeverity === "warning" ? (
                      <span className="inline-block rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                        Warning (z={pt.zScore})
                      </span>
                    ) : (
                      <span className="text-slate-700">Normal (z={pt.zScore})</span>
                    )}
                  </td>
                </tr>
              ))}
              {analytics.forecast.map((pt, idx) => {
                const simPt = simulatedForecast[idx];
                return (
                  <tr key={`row-f-${pt.date}-${pt.step}`} className="bg-emerald-50/30 hover:bg-emerald-50/60">
                    <td className="px-3.5 py-2 font-mono">{pt.date}</td>
                    <td className="px-3.5 py-2 font-medium text-emerald-800">
                      {hasWhatIf ? "Forecast / What-If" : "Forecast"}
                    </td>
                    <td className="px-3.5 py-2 font-mono font-medium">
                      {formatNumber(pt.predicted, unit)}
                      {hasWhatIf && simPt ? (
                        <span className="ml-2 text-indigo-700">
                          (What-If: {formatNumber(simPt.predicted, unit)})
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3.5 py-2 font-mono text-slate-700">
                      95% CI: {formatNumber(pt.lower95, unit)} to{" "}
                      {formatNumber(pt.upper95, unit)}
                    </td>
                    <td className="px-3.5 py-2 text-slate-700">Projected</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
