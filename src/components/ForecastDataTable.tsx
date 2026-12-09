"use client";

import type { AnalyticsResult, ForecastPoint } from "@/lib/analytics";
import { formatMetricValue } from "@/lib/format";

export interface ForecastDataTableProps {
  analytics: AnalyticsResult;
  simulatedForecast: readonly ForecastPoint[];
  hasWhatIf: boolean;
  forecastCount: number;
  unit?: string;
}

/**
 * Accessible semantic HTML table alternative to the SVG forecast chart.
 */
export function ForecastDataTable({
  analytics,
  simulatedForecast,
  hasWhatIf,
  forecastCount,
  unit,
}: ForecastDataTableProps): React.JSX.Element {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
        <caption className="bg-slate-50 px-4 py-2.5 text-left text-xs font-semibold text-slate-900">
          Historical Time-Series, {forecastCount}-Day Forecast, and What-If Values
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
              <tr
                key={`row-f-${pt.date}-${pt.step}`}
                className="bg-emerald-50/30 hover:bg-emerald-50/60"
              >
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
  );
}
