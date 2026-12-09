"use client";

import { ActionPlanPanel } from "@/components/ActionPlanPanel";
import { AnomalyFeed } from "@/components/AnomalyFeed";
import { ForecastChart } from "@/components/ForecastChart";
import { WhatIfSimulator } from "@/components/WhatIfSimulator";
import type { ForecastPoint } from "@/lib/analytics";
import type { AnalyzeApiResponse } from "@/lib/api-client";

export interface ResultsDashboardProps {
  result: AnalyzeApiResponse;
  simulatedForecast: readonly ForecastPoint[];
  improvementPercent: number;
  isLoading: boolean;
  unit?: string;
  onImprovementChange: (percent: number) => void;
}

/**
 * Displays KPI summary metrics, forecast chart, What-If simulator, anomaly feed,
 * and executive action plan for an active analysis result.
 */
export function ResultsDashboard({
  result,
  simulatedForecast,
  improvementPercent,
  isLoading,
  unit,
  onImprovementChange,
}: ResultsDashboardProps): React.JSX.Element {
  return (
    <div aria-busy={isLoading} className="space-y-6">
      <section aria-labelledby="kpi-summary-heading" className="scroll-mt-20">
        <h2 id="kpi-summary-heading" className="sr-only">
          Statistical Summary Metrics
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-700">
              Baseline Mean ({result.analytics.rowCount} pts)
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900">
              {result.analytics.mean.toLocaleString("en-US", {
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-700">
              Standard Deviation
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900">
              {result.analytics.stdDev.toLocaleString("en-US", {
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-700">
              Detected Anomalies
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900">
              {result.analytics.anomalies.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-700">
              Trend Slope / R&sup2;
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-slate-900">
              {result.analytics.regression.slope > 0 ? "+" : ""}
              {result.analytics.regression.slope.toLocaleString("en-US", {
                maximumFractionDigits: 2,
              })}{" "}
              <span className="text-xs font-normal text-slate-700">
                (R&sup2;={result.analytics.regression.rSquared})
              </span>
            </p>
          </div>
        </div>
      </section>

      <ForecastChart
        analytics={result.analytics}
        simulatedForecast={simulatedForecast}
        improvementPercent={improvementPercent}
        unit={unit}
      />

      <WhatIfSimulator
        baselineForecast={result.analytics.forecast}
        simulatedForecast={simulatedForecast}
        improvementPercent={improvementPercent}
        onImprovementChange={onImprovementChange}
        unit={unit}
      />

      <div aria-live="polite" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AnomalyFeed
          anomalies={result.analytics.anomalies}
          correlations={result.intelligence.crossSourceCorrelations}
          unit={unit}
        />
        <ActionPlanPanel
          intelligence={result.intelligence}
          mode={result.meta.mode}
          cached={result.meta.cached}
        />
      </div>
    </div>
  );
}
