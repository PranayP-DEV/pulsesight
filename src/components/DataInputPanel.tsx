"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { DEMO_DATASETS, type DemoDataset } from "@/lib/demo-datasets";

const MAX_CSV_BYTES = 200_000;
const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700";

export interface DataInputPanelProps {
  selectedScenarioId: string | null;
  datasetName: string;
  csvText: string;
  unstructuredNotes: string;
  horizonDays: number;
  isLoading: boolean;
  serverError: string | null;
  onSelectScenario: (scenario: DemoDataset) => void;
  onDatasetNameChange: (value: string) => void;
  onCsvTextChange: (value: string) => void;
  onNotesChange: (value: string) => void;
  onHorizonChange: (days: number) => void;
  onSubmit: () => void;
}

export function DataInputPanel({
  selectedScenarioId,
  datasetName,
  csvText,
  unstructuredNotes,
  horizonDays,
  isLoading,
  serverError,
  onSelectScenario,
  onDatasetNameChange,
  onCsvTextChange,
  onNotesChange,
  onHorizonChange,
  onSubmit,
}: DataInputPanelProps) {
  const [fileError, setFileError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const activeError = fileError ?? formError ?? serverError;

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setFormError(null);
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (file.size > MAX_CSV_BYTES) {
      setFileError(
        `CSV file exceeds the 200 KB limit (${Math.ceil(file.size / 1024)} KB selected).`
      );
      event.target.value = "";
      return;
    }

    try {
      const text = await file.text();
      if (text.length > MAX_CSV_BYTES) {
        setFileError("CSV content exceeds 200,000 characters.");
        return;
      }
      onCsvTextChange(text);
      if (!datasetName.trim()) {
        onDatasetNameChange(file.name.replace(/\.csv$/i, "") || "Uploaded Dataset");
      }
    } catch {
      setFileError("Unable to read the selected CSV file.");
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFileError(null);

    if (!datasetName.trim()) {
      setFormError("Dataset name is required.");
      return;
    }
    if (!csvText.trim()) {
      setFormError("Quantitative CSV time-series data is required.");
      return;
    }
    if (csvText.length > MAX_CSV_BYTES) {
      setFormError("CSV data must be 200,000 characters or fewer.");
      return;
    }

    setFormError(null);
    onSubmit();
  };

  return (
    <section
      aria-labelledby="data-input-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="data-input-heading"
            className="text-lg font-semibold text-slate-900"
          >
            1. Data Sources &amp; Scenario Input
          </h2>
          <p className="text-sm text-slate-700">
            Load a 1-click operational scenario or paste custom time-series CSV and incident logs.
          </p>
        </div>
      </div>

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
                onClick={() => {
                  setFileError(null);
                  setFormError(null);
                  onSelectScenario(scenario);
                }}
                className={`cursor-pointer rounded-lg border px-3.5 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING} ${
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

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="dataset-name"
              className="block text-sm font-medium text-slate-900"
            >
              Dataset Name
            </label>
            <input
              id="dataset-name"
              type="text"
              value={datasetName}
              onChange={(e) => onDatasetNameChange(e.target.value)}
              aria-describedby="dataset-name-hint"
              aria-invalid={Boolean(formError && !datasetName.trim())}
              maxLength={120}
              className={`mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 ${FOCUS_RING}`}
            />
            <p id="dataset-name-hint" className="mt-1 text-xs text-slate-700">
              Label shown in executive summary and forecast exports.
            </p>
          </div>

          <div>
            <label
              htmlFor="horizon-days"
              className="block text-sm font-medium text-slate-900"
            >
              Forecast Horizon
            </label>
            <select
              id="horizon-days"
              value={horizonDays}
              onChange={(e) => onHorizonChange(Number(e.target.value))}
              aria-describedby="horizon-days-hint"
              className={`mt-1 block w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 ${FOCUS_RING}`}
            >
              <option value={7}>7 days</option>
              <option value={14}>14 days</option>
              <option value={30}>30 days</option>
            </select>
            <p id="horizon-days-hint" className="mt-1 text-xs text-slate-700">
              Linear projection window with 95% CI.
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="csv-file-upload"
            className="block text-sm font-medium text-slate-900"
          >
            Upload CSV File (optional, max 200 KB)
          </label>
          <input
            id="csv-file-upload"
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            aria-describedby="csv-file-hint"
            aria-invalid={Boolean(fileError)}
            className={`mt-1 block w-full cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-indigo-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-800 ${FOCUS_RING}`}
          />
          <p id="csv-file-hint" className="mt-1 text-xs text-slate-700">
            Requires <code>date,value,category?</code> columns. Formula triggers are sanitized.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <label
              htmlFor="csv-input"
              className="block text-sm font-medium text-slate-900"
            >
              Quantitative Time-Series CSV
            </label>
            <textarea
              id="csv-input"
              rows={7}
              value={csvText}
              onChange={(e) => onCsvTextChange(e.target.value)}
              aria-describedby="csv-input-hint"
              aria-invalid={Boolean(activeError)}
              className={`mt-1 block w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 ${FOCUS_RING}`}
            />
            <p id="csv-input-hint" className="mt-1 text-xs text-slate-700">
              Minimum 3 numeric rows. Used locally for z-scores and regression.
            </p>
          </div>

          <div>
            <label
              htmlFor="notes-input"
              className="block text-sm font-medium text-slate-900"
            >
              Unstructured Operational Logs &amp; Notes
            </label>
            <textarea
              id="notes-input"
              rows={7}
              value={unstructuredNotes}
              onChange={(e) => onNotesChange(e.target.value)}
              aria-describedby="notes-input-hint"
              className={`mt-1 block w-full rounded-lg border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-900 ${FOCUS_RING}`}
            />
            <p id="notes-input-hint" className="mt-1 text-xs text-slate-700">
              Incident reports, release notes, or carrier dispatches correlated with anomalies.
            </p>
          </div>
        </div>

        {activeError ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {activeError}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-700">
            Payload limit: 250 KB &bull; Cached by SHA-256 digest
          </p>
          <button
            type="submit"
            disabled={isLoading}
            aria-busy={isLoading}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`}
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            {isLoading ? "Analyzing Data..." : "Run Intelligence Engine"}
          </button>
        </div>
      </form>
    </section>
  );
}
