"use client";

import type { ForecastPoint } from "@/lib/analytics";

const PRESETS = [-15, 0, 15, 30] as const;
const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700";

export interface WhatIfSimulatorProps {
  baselineForecast: readonly ForecastPoint[];
  simulatedForecast: readonly ForecastPoint[];
  improvementPercent: number;
  onImprovementChange: (percent: number) => void;
  unit?: string;
}

function formatMetric(value: number, unit?: string): string {
  const formatted = Number.isInteger(value)
    ? value.toLocaleString("en-US")
    : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (!unit) return formatted;
  if (unit === "USD") return `$${formatted}`;
  if (unit === "%") return `${formatted}%`;
  return `${formatted} ${unit}`;
}

export function WhatIfSimulator({
  baselineForecast,
  simulatedForecast,
  improvementPercent,
  onImprovementChange,
  unit,
}: WhatIfSimulatorProps) {
  const baselineEnd = baselineForecast[baselineForecast.length - 1];
  const simulatedEnd = simulatedForecast[simulatedForecast.length - 1];

  const baselineAvg =
    baselineForecast.length > 0
      ? baselineForecast.reduce((sum, p) => sum + p.predicted, 0) /
        baselineForecast.length
      : 0;
  const simulatedAvg =
    simulatedForecast.length > 0
      ? simulatedForecast.reduce((sum, p) => sum + p.predicted, 0) /
        simulatedForecast.length
      : 0;

  const endDelta =
    baselineEnd && simulatedEnd
      ? simulatedEnd.predicted - baselineEnd.predicted
      : 0;
  const avgDelta = simulatedAvg - baselineAvg;

  const signedPercent =
    improvementPercent > 0 ? `+${improvementPercent}%` : `${improvementPercent}%`;

  return (
    <section
      aria-labelledby="what-if-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="what-if-heading" className="text-lg font-semibold text-slate-900">
            What-If Intervention Simulator
          </h2>
          <p className="text-sm text-slate-700">
            Adjust projected trajectory client-side without extra API calls.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onImprovementChange(0)}
          disabled={improvementPercent === 0}
          className={`cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`}
        >
          Reset (0%)
        </button>
      </div>

      <div className="space-y-4">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label
              htmlFor="what-if-slider"
              className="text-sm font-medium text-slate-900"
            >
              Intervention Impact Adjustment
            </label>
            <span className="rounded-md bg-indigo-50 px-2.5 py-1 font-mono text-sm font-semibold text-indigo-800">
              {signedPercent}
            </span>
          </div>
          <input
            id="what-if-slider"
            type="range"
            min={-30}
            max={40}
            step={1}
            value={improvementPercent}
            onChange={(e) => onImprovementChange(Number(e.target.value))}
            aria-valuemin={-30}
            aria-valuemax={40}
            aria-valuenow={improvementPercent}
            aria-valuetext={`${signedPercent} forecast adjustment`}
            className={`h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-indigo-700 ${FOCUS_RING}`}
          />
          <div className="mt-1 flex justify-between text-xs text-slate-700">
            <span>-30%</span>
            <span>0% (Baseline)</span>
            <span>+40%</span>
          </div>
        </div>

        <div
          role="group"
          aria-label="What-If preset percentages"
          className="flex flex-wrap gap-2"
        >
          {PRESETS.map((preset) => {
            const active = improvementPercent === preset;
            const label = preset > 0 ? `+${preset}%` : `${preset}%`;
            return (
              <button
                key={preset}
                type="button"
                aria-pressed={active}
                onClick={() => onImprovementChange(preset)}
                className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${FOCUS_RING} ${
                  active
                    ? "border-indigo-700 bg-indigo-700 text-white"
                    : "border-slate-300 bg-white text-slate-900 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div
          aria-live="polite"
          className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3"
        >
          <div>
            <p className="text-xs font-medium text-slate-700">
              Horizon End ({simulatedEnd?.date ?? "N/A"})
            </p>
            <p className="mt-1 font-mono text-base font-bold text-slate-900">
              {simulatedEnd ? formatMetric(simulatedEnd.predicted, unit) : "—"}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-700">
              Projected End Delta
            </p>
            <p
              className={`mt-1 font-mono text-base font-bold ${
                endDelta > 0
                  ? "text-emerald-800"
                  : endDelta < 0
                    ? "text-rose-700"
                    : "text-slate-900"
              }`}
            >
              {endDelta > 0 ? "+" : ""}
              {formatMetric(endDelta, unit)} ({signedPercent})
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-700">
              Mean Daily Shift
            </p>
            <p className="mt-1 font-mono text-base font-bold text-slate-900">
              {avgDelta > 0 ? "+" : ""}
              {formatMetric(avgDelta, unit)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
