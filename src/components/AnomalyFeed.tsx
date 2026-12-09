"use client";

import type { AnomalyPoint } from "@/lib/analytics";
import type { CrossSourceCorrelation } from "@/lib/schemas";

export interface AnomalyFeedProps {
  anomalies: readonly AnomalyPoint[];
  correlations: readonly CrossSourceCorrelation[];
  unit?: string;
}

function formatValue(value: number, unit?: string): string {
  const formatted = Number.isInteger(value)
    ? value.toLocaleString("en-US")
    : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (!unit) return formatted;
  if (unit === "USD") return `$${formatted}`;
  if (unit === "%") return `${formatted}%`;
  return `${formatted} ${unit}`;
}

export function AnomalyFeed({
  anomalies,
  correlations,
  unit,
}: AnomalyFeedProps) {
  return (
    <section
      aria-labelledby="anomaly-feed-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="anomaly-feed-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Statistical Anomalies &amp; Root-Cause Links
          </h2>
          <p className="text-sm text-slate-700">
            Z-score outliers (|z| &ge; 2.0) fused with matching unstructured log evidence.
          </p>
        </div>
        <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-900">
          {anomalies.length} {anomalies.length === 1 ? "Anomaly" : "Anomalies"}
        </span>
      </div>

      {anomalies.length === 0 ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <p className="font-semibold">No statistical anomalies detected</p>
          <p className="mt-1">
            All observed values remain within &plusmn;2.0 standard deviations of the baseline mean.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {anomalies.map((anomaly) => {
            const linked = correlations.find(
              (c) => c.metricDate === anomaly.date
            );
            const isCritical = anomaly.severity === "critical";

            return (
              <li
                key={`${anomaly.date}-${anomaly.index}`}
                className="rounded-lg border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {anomaly.date}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${
                        isCritical
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                      }`}
                    >
                      <svg
                        aria-hidden="true"
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        {isCritical ? (
                          <>
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                          </>
                        ) : (
                          <>
                            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                            <line x1="12" y1="9" x2="12" y2="13" />
                            <line x1="12" y1="17" x2="12.01" y2="17" />
                          </>
                        )}
                      </svg>
                      {isCritical ? "CRITICAL" : "WARNING"} ({anomaly.direction})
                    </span>
                  </div>

                  <div className="font-mono text-xs font-semibold text-slate-900">
                    Value: {formatValue(anomaly.value, unit)} &bull; z={anomaly.zScore}
                  </div>
                </div>

                {linked ? (
                  <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-2.5 text-xs">
                    <p className="font-medium text-slate-900">
                      Log Clue:{" "}
                      <span className="font-normal text-slate-700">
                        {linked.qualitativeEvidence}
                      </span>
                    </p>
                    <p className="text-slate-700">
                      <span className="font-medium text-slate-900">
                        Correlation ({linked.confidence} confidence):{" "}
                      </span>
                      {linked.explanation}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-700">
                    No timestamp-matched operational log entry was found for {anomaly.date}.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
