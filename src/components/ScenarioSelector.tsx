"use client";

import { DEMO_DATASETS, type DemoDataset } from "@/lib/demo-datasets";
import { FOCUS_RING_CLASS } from "@/lib/format";

export interface ScenarioSelectorProps {
  selectedScenarioId: string | null;
  isLoading: boolean;
  onSelect: (scenario: DemoDataset) => void;
}

/**
 * Renders 1-click built-in demonstration scenario selector buttons.
 */
export function ScenarioSelector({
  selectedScenarioId,
  isLoading,
  onSelect,
}: ScenarioSelectorProps): React.JSX.Element {
  return (
    <div className="mb-6">
      <p className="mb-2 text-xs font-semibold tracking-wide text-slate-700 uppercase">
        Quick-Load Scenarios
      </p>
      <div
        role="group"
        aria-label="Built-in demonstration scenarios"
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
      >
        {DEMO_DATASETS.map((scenario) => {
          const isSelected = selectedScenarioId === scenario.id;
          return (
            <button
              key={scenario.id}
              type="button"
              aria-pressed={isSelected}
              disabled={isLoading}
              onClick={() => onSelect(scenario)}
              className={`min-h-9 cursor-pointer rounded-lg border px-3.5 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING_CLASS} ${
                isSelected
                  ? "border-indigo-700 bg-indigo-50 text-slate-900"
                  : "border-slate-200 bg-slate-50 text-slate-900 hover:border-indigo-400 hover:bg-white"
              }`}
            >
              <span className="block text-sm font-semibold">{scenario.name}</span>
              <span className="mt-0.5 block text-xs text-slate-700">
                {scenario.metricLabel}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
