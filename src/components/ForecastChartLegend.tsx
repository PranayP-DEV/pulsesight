"use client";

export interface ForecastChartLegendProps {
  hasWhatIf: boolean;
  improvementPercent: number;
}

/**
 * Accessible visual legend pairing line styles/shapes with text labels.
 */
export function ForecastChartLegend({
  hasWhatIf,
  improvementPercent,
}: ForecastChartLegendProps): React.JSX.Element {
  return (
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
  );
}
