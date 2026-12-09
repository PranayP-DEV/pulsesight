"use client";

import type {
  IntelligenceMode,
  IntelligenceOutput,
  RecommendedAction,
} from "@/lib/schemas";

export interface ActionPlanPanelProps {
  intelligence: IntelligenceOutput;
  mode: IntelligenceMode;
  cached: boolean;
}

function getActionConfidence(
  priority: RecommendedAction["priority"],
  mode: IntelligenceMode
): number {
  const base = priority === "P0" ? 92 : priority === "P1" ? 84 : 76;
  return mode === "gemini" ? base : Math.max(65, base - 6);
}

export function ActionPlanPanel({
  intelligence,
  mode,
  cached,
}: ActionPlanPanelProps) {
  const { executiveSummary, riskForecast, recommendedActions } = intelligence;

  const riskBadgeClass =
    riskForecast.riskLevel === "critical"
      ? "border-rose-200 bg-rose-50 text-rose-700"
      : riskForecast.riskLevel === "high" || riskForecast.riskLevel === "moderate"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-emerald-200 bg-emerald-50 text-emerald-800";

  return (
    <section
      aria-labelledby="action-plan-heading"
      className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="action-plan-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Executive Intelligence &amp; Action Plan
          </h2>
          <p className="text-sm text-slate-700">
            Cross-source synthesis, risk posture, and prioritized operational interventions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span
            className={`rounded-md border px-2.5 py-1 ${
              mode === "gemini"
                ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                : "border-slate-300 bg-slate-100 text-slate-900"
            }`}
          >
            {mode === "gemini" ? "Gemini AI" : "Deterministic Fallback"}
          </span>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-900">
            Cache: {cached ? "HIT" : "MISS"}
          </span>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 lg:col-span-2">
          <h3 className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
            Executive Summary &amp; Data-Fusion Narrative
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-900">
            {executiveSummary}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
              Risk Forecast
            </h3>
            <span
              className={`rounded border px-2 py-0.5 text-xs font-semibold uppercase ${riskBadgeClass}`}
            >
              {riskForecast.riskLevel}
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
            {riskForecast.overallRiskScore}
            <span className="text-sm font-normal text-slate-700"> / 100</span>
          </p>
          <p className="mt-1 text-xs font-medium text-slate-900">
            Trend: <span className="capitalize">{riskForecast.trendDirection}</span>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-700">
            {riskForecast.rationale}
          </p>
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-slate-900">
          Prioritized Action Plan
        </h3>
        <ol className="space-y-3">
          {recommendedActions.map((item, idx) => {
            const confidence = getActionConfidence(item.priority, mode);
            const priorityClass =
              item.priority === "P0"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : item.priority === "P1"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800";

            return (
              <li
                key={`${item.priority}-${idx}`}
                className="rounded-lg border border-slate-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 text-xs font-bold ${priorityClass}`}
                    >
                      Priority {idx + 1} ({item.priority})
                    </span>
                    <h4 className="text-sm font-semibold text-slate-900">
                      {item.title}
                    </h4>
                  </div>
                  <span className="rounded bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-900">
                    Timeframe: {item.timeframe}
                  </span>
                </div>

                <p className="mt-2 text-sm text-slate-900">{item.action}</p>
                <p className="mt-1 text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Expected Impact: </span>
                  {item.expectedImpact}
                </p>

                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      Action Confidence
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {confidence}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${item.title} confidence`}
                    aria-valuenow={confidence}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
                  >
                    <div
                      className="h-full rounded-full bg-indigo-700"
                      style={{ width: `${confidence}%` }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
