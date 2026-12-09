"use client";

import { useState } from "react";
import { ForecastChartLegend } from "@/components/ForecastChartLegend";
import { ForecastDataTable } from "@/components/ForecastDataTable";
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

/**
 * Pure responsive SVG forecast & anomaly chart with a 1-click semantic HTML table toggle.
 */
export function ForecastChart({
  analytics,
  simulatedForecast,
  improvementPercent,
  unit,
}: ForecastChartProps): React.JSX.Element {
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
      className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="forecast-chart-heading" className="text-lg font-semibold text-slate-900">
            Forecast Trajectory &amp; Anomaly Timeline
          </h2>
          <p className="text-sm text-slate-700">
            Historical baseline, 7-point moving average, z-score anomalies, and {geo.forecastCount}-day 95% CI projection.
          </p>
        </div>

        <button
          type="button"
          aria-pressed={viewMode === "table"}
          onClick={() => setViewMode((prev) => (prev === "chart" ? "table" : "chart"))}
          className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 ${FOCUS_RING_CLASS}`}
        >
          {viewMode === "chart" ? "Data Table View" : "Chart View"}
        </button>
      </div>

      {viewMode === "chart" ? (
        <div className="space-y-3">
          <ForecastChartLegend hasWhatIf={hasWhatIf} improvementPercent={improvementPercent} />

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
                    kind: pt.anomalySeverity === "none" ? "Historical" : `${pt.anomalySeverity.toUpperCase()} Anomaly`,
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
                const onInspect = () =>
                  setInspected({
                    date: pt.date,
                    kind: "Forecast",
                    valueText: formatMetricValue(pt.predicted, unit),
                    detailText: `95% CI: [${formatMetricValue(pt.lower95, unit)}, ${formatMetricValue(pt.upper95, unit)}]${
                      hasWhatIf && simPt ? ` • What-If: ${formatMetricValue(simPt.predicted, unit)}` : ""
                    }`,
                  });

                return (
                  <circle
                    key={`f-${pt.date}-${idx}`}
                    cx={geo.xAt(geo.histCount + idx)}
                    cy={geo.yAt(pt.predicted)}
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
                <text key={`x-${item.index}`} x={item.x} y={CHART_SVG_HEIGHT - 14} textAnchor="middle" fontSize="11" fill="#334155">
                  {item.label}
                </text>
              ))}
            </svg>
          </div>

          <div aria-live="polite" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900">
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
        <ForecastDataTable
          analytics={analytics}
          simulatedForecast={simulatedForecast}
          hasWhatIf={hasWhatIf}
          forecastCount={geo.forecastCount}
          unit={unit}
        />
      )}
    </section>
  );
}
