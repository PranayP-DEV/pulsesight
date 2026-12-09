"use client";

import { useState } from "react";
import type { AnalyticsResult, ForecastPoint } from "@/lib/analytics";
import {
  buildChartGeometry,
  CHART_PAD,
  CHART_SVG_HEIGHT,
  CHART_SVG_WIDTH,
} from "@/lib/chart-geometry";
import { FOCUS_RING_CLASS, formatMetricValue } from "@/lib/format";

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

const PLOT_HEIGHT = CHART_SVG_HEIGHT - CHART_PAD.top - CHART_PAD.bottom;

export function ForecastChart({
  analytics,
  simulatedForecast,
  improvementPercent,
  unit,
}: ForecastChartProps) {
  const [viewMode, setViewMode] = useState<"chart" | "table">("chart");
  const [inspected, setInspected] = useState<InspectedPoint | null>(null);

  const hasWhatIf = improvementPercent !== 0;
  const geo = buildChartGeometry(analytics, simulatedForecast, hasWhatIf);

  const chartAriaLabel = `Time-series and ${geo.forecastCount}-day forecast chart showing ${geo.histCount} historical points, ${analytics.anomalies.length} detected anomalies, and 95% confidence interval${
    hasWhatIf
      ? ` with ${improvementPercent > 0 ? "+" : ""}${improvementPercent}% What-If overlay`
      : ""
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
            Historical baseline, 7-point moving average, z-score anomalies, and {geo.forecastCount}-day 95% CI projection.
          </p>
        </div>

        <button
          type="button"
          aria-pressed={viewMode === "table"}
          onClick={() =>
            setViewMode((prev) => (prev === "chart" ? "table" : "chart"))
          }
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 ${FOCUS_RING_CLASS}`}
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
                <line x1="0" y1="4" x2="20" y2="4" stroke="#475569" strokeWidth="2" strokeDasharray="4 3" />
              </svg>
              7-Pt Moving Avg
            </span>
            <span className="inline-flex items-center gap-2">
              <svg aria-hidden="true" width="20" height="8" viewBox="0 0 20 8">
                <line x1="0" y1="4" x2="20" y2="4" stroke="#047857" strokeWidth="2.5" strokeDasharray="5 3" />
              </svg>
              Linear Forecast (95% CI)
            </span>
            {hasWhatIf ? (
              <span className="inline-flex items-center gap-2">
                <svg aria-hidden="true" width="20" height="8" viewBox="0 0 20 8">
                  <line x1="0" y1="4" x2="20" y2="4" stroke="#6d28d9" strokeWidth="2.5" strokeDasharray="2 3" />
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
              viewBox={`0 0 ${CHART_SVG_WIDTH} ${CHART_SVG_HEIGHT}`}
              className="h-auto w-full min-w-[540px]"
            >
              <title>PulseSight Forecast and Anomaly Chart</title>
              <desc>{chartAriaLabel}</desc>

              {geo.yTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={CHART_PAD.left}
                    y1={tick.y}
                    x2={CHART_SVG_WIDTH - CHART_PAD.right}
                    y2={tick.y}
                    stroke="#e2e8f0"
                    strokeWidth="1"
                  />
                  <text
                    x={CHART_PAD.left - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="#334155"
                  >
                    {formatMetricValue(Math.round(tick.val * 100) / 100)}
                  </text>
                </g>
              ))}

              {geo.histCount > 0 ? (
                <line
                  x1={geo.lastHistX}
                  y1={CHART_PAD.top}
                  x2={geo.lastHistX}
                  y2={CHART_PAD.top + PLOT_HEIGHT}
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              ) : null}

              {geo.ciPolygonPoints ? (
                <polygon points={geo.ciPolygonPoints} fill="#059669" fillOpacity="0.14" />
              ) : null}
              {geo.movingAvgPath ? (
                <path d={geo.movingAvgPath} fill="none" stroke="#475569" strokeWidth="1.75" strokeDasharray="6 4" />
              ) : null}
              {geo.historicalPath ? (
                <path d={geo.historicalPath} fill="none" stroke="#4338ca" strokeWidth="2.5" />
              ) : null}
              {geo.forecastPath ? (
                <path d={geo.forecastPath} fill="none" stroke="#047857" strokeWidth="2.5" strokeDasharray="5 4" />
              ) : null}
              {geo.whatIfPath ? (
                <path d={geo.whatIfPath} fill="none" stroke="#6d28d9" strokeWidth="2.5" strokeDasharray="2 3" />
              ) : null}

              {analytics.series.map((pt, idx) => {
                const cx = geo.xAt(idx);
                const cy = geo.yAt(pt.value);
                const label = `${pt.date}: ${formatMetricValue(pt.value, unit)}, z=${pt.zScore}`;
                const onInspect = () =>
                  setInspected({
                    date: pt.date,
                    kind:
                      pt.anomalySeverity === "none"
                        ? "Historical"
                        : `${pt.anomalySeverity.toUpperCase()} Anomaly`,
                    valueText: formatMetricValue(pt.value, unit),
                    detailText: `7-pt MA: ${formatMetricValue(pt.movingAverage7, unit)} • z-score: ${pt.zScore}`,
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

              {analytics.forecast.map((pt, idx) => {
                const simPt = simulatedForecast[idx];
                const cx = geo.xAt(geo.histCount + idx);
                const cy = geo.yAt(pt.predicted);
                const onInspect = () =>
                  setInspected({
                    date: pt.date,
                    kind: "Forecast",
                    valueText: formatMetricValue(pt.predicted, unit),
                    detailText: `95% CI: [${formatMetricValue(pt.lower95, unit)}, ${formatMetricValue(pt.upper95, unit)}]${
                      hasWhatIf && simPt
                        ? ` • What-If: ${formatMetricValue(simPt.predicted, unit)}`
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
                    aria-label={`Forecast ${pt.date}: ${formatMetricValue(pt.predicted, unit)}`}
                    onMouseEnter={onInspect}
                    onFocus={onInspect}
                    className="cursor-pointer opacity-80 hover:opacity-100 focus:opacity-100 outline-none"
                  />
                );
              })}

              {geo.xLabels.map((item) => (
                <text
                  key={`x-${item.index}`}
                  x={item.x}
                  y={CHART_SVG_HEIGHT - 14}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#334155"
                >
                  {item.label}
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
              Historical Time-Series, {geo.forecastCount}-Day Forecast, and What-If Values
            </caption>
            <thead className="bg-slate-100 text-slate-900">
              <tr>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Date</th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Type</th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Value</th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Moving Avg / 95% CI</th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Anomaly Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white text-slate-900">
              {analytics.series.map((pt) => (
                <tr key={`row-h-${pt.date}-${pt.index}`} className="hover:bg-slate-50">
                  <td className="px-3.5 py-2 font-mono">{pt.date}</td>
                  <td className="px-3.5 py-2">Historical</td>
                  <td className="px-3.5 py-2 font-mono font-medium">
                    {formatMetricValue(pt.value, unit)}
                  </td>
                  <td className="px-3.5 py-2 font-mono text-slate-700">
                    MA7: {formatMetricValue(pt.movingAverage7, unit)}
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
                      {formatMetricValue(pt.predicted, unit)}
                      {hasWhatIf && simPt ? (
                        <span className="ml-2 text-indigo-700">
                          (What-If: {formatMetricValue(simPt.predicted, unit)})
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3.5 py-2 font-mono text-slate-700">
                      95% CI: {formatMetricValue(pt.lower95, unit)} to{" "}
                      {formatMetricValue(pt.upper95, unit)}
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
