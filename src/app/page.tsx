"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActionPlanPanel } from "@/components/ActionPlanPanel";
import { AnomalyFeed } from "@/components/AnomalyFeed";
import { DataInputPanel } from "@/components/DataInputPanel";
import { ForecastChart } from "@/components/ForecastChart";
import { WhatIfSimulator } from "@/components/WhatIfSimulator";
import { simulateWhatIf, type AnalyticsResult } from "@/lib/analytics";
import { DEMO_DATASETS, type DemoDataset } from "@/lib/demo-datasets";
import type { IntelligenceMode, IntelligenceOutput } from "@/lib/schemas";

interface AnalyzeApiResponse {
  analytics: AnalyticsResult;
  intelligence: IntelligenceOutput;
  meta: {
    datasetName: string;
    horizonDays: number;
    mode: IntelligenceMode;
    cached: boolean;
  };
}

interface ApiErrorPayload {
  error?: string;
  details?: Array<{ path: string; message: string }>;
}

const INITIAL_SCENARIO = DEMO_DATASETS[0];

async function postAnalyze(
  payload: {
    datasetName: string;
    csvText: string;
    unstructuredNotes: string;
    horizonDays: number;
  },
  signal: AbortSignal
): Promise<{ ok: true; data: AnalyzeApiResponse } | { ok: false; error: string }> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  const data = (await response.json()) as AnalyzeApiResponse | ApiErrorPayload;
  if (!response.ok || !("analytics" in data)) {
    const errPayload = data as ApiErrorPayload;
    const detailText = errPayload.details?.[0]?.message;
    return {
      ok: false,
      error:
        detailText ??
        errPayload.error ??
        `Analysis request failed (HTTP ${response.status}).`,
    };
  }

  return { ok: true, data };
}

export default function DashboardPage() {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | null>(
    INITIAL_SCENARIO?.id ?? null
  );
  const [datasetName, setDatasetName] = useState<string>(
    INITIAL_SCENARIO?.name ?? ""
  );
  const [csvText, setCsvText] = useState<string>(
    INITIAL_SCENARIO?.csvText ?? ""
  );
  const [unstructuredNotes, setUnstructuredNotes] = useState<string>(
    INITIAL_SCENARIO?.unstructuredNotes ?? ""
  );
  const [horizonDays, setHorizonDays] = useState<number>(
    INITIAL_SCENARIO?.horizonDays ?? 14
  );
  const [activeUnit, setActiveUnit] = useState<string | undefined>(
    INITIAL_SCENARIO?.unit
  );

  const [improvementPercent, setImprovementPercent] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(
    Boolean(INITIAL_SCENARIO)
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    "Loading initial operational scenario..."
  );
  const [result, setResult] = useState<AnalyzeApiResponse | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const runAnalysis = useCallback(
    async (payload: {
      datasetName: string;
      csvText: string;
      unstructuredNotes: string;
      horizonDays: number;
      unit?: string;
    }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setErrorMessage(null);
      setStatusMessage(`Analyzing ${payload.datasetName}...`);

      try {
        const outcome = await postAnalyze(
          {
            datasetName: payload.datasetName,
            csvText: payload.csvText,
            unstructuredNotes: payload.unstructuredNotes,
            horizonDays: payload.horizonDays,
          },
          controller.signal
        );

        if (!outcome.ok) {
          setErrorMessage(outcome.error);
          setStatusMessage(`Analysis failed: ${outcome.error}`);
          return;
        }

        setResult(outcome.data);
        setActiveUnit(payload.unit);
        setStatusMessage(
          `Analysis complete for ${outcome.data.meta.datasetName}. ${outcome.data.analytics.anomalies.length} anomalies detected.`
        );
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        const msg = "Unable to reach the analysis endpoint. Please try again.";
        setErrorMessage(msg);
        setStatusMessage(msg);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!INITIAL_SCENARIO) {
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;

    void postAnalyze(
      {
        datasetName: INITIAL_SCENARIO.name,
        csvText: INITIAL_SCENARIO.csvText,
        unstructuredNotes: INITIAL_SCENARIO.unstructuredNotes,
        horizonDays: INITIAL_SCENARIO.horizonDays,
      },
      controller.signal
    )
      .then((outcome) => {
        if (!outcome.ok) {
          setErrorMessage(outcome.error);
          setStatusMessage(`Analysis failed: ${outcome.error}`);
          return;
        }
        setResult(outcome.data);
        setActiveUnit(INITIAL_SCENARIO.unit);
        setStatusMessage(
          `Analysis complete for ${outcome.data.meta.datasetName}. ${outcome.data.analytics.anomalies.length} anomalies detected.`
        );
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        const msg = "Unable to reach the analysis endpoint. Please try again.";
        setErrorMessage(msg);
        setStatusMessage(msg);
      })
      .finally(() => {
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, []);

  const handleSelectScenario = (scenario: DemoDataset) => {
    setSelectedScenarioId(scenario.id);
    setDatasetName(scenario.name);
    setCsvText(scenario.csvText);
    setUnstructuredNotes(scenario.unstructuredNotes);
    setHorizonDays(scenario.horizonDays);
    setImprovementPercent(0);
    setStatusMessage(`Loaded scenario: ${scenario.name}. Running analysis...`);
    void runAnalysis({
      datasetName: scenario.name,
      csvText: scenario.csvText,
      unstructuredNotes: scenario.unstructuredNotes,
      horizonDays: scenario.horizonDays,
      unit: scenario.unit,
    });
  };

  const handleManualSubmit = () => {
    setImprovementPercent(0);
    void runAnalysis({
      datasetName,
      csvText,
      unstructuredNotes,
      horizonDays,
      unit: selectedScenarioId ? activeUnit : undefined,
    });
  };

  const simulatedForecast = useMemo(() => {
    if (!result) return [];
    return simulateWhatIf(result.analytics.forecast, improvementPercent);
  }, [result, improvementPercent]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Operational Intelligence &amp; Forecast Workbench
          </h1>
          <p className="mt-1 text-sm text-slate-700">
            Fuse quantitative CSV time-series with qualitative incident logs to explain anomalies and simulate interventions.
          </p>
        </div>
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
        >
          {statusMessage}
        </div>
      </div>

      <DataInputPanel
        selectedScenarioId={selectedScenarioId}
        datasetName={datasetName}
        csvText={csvText}
        unstructuredNotes={unstructuredNotes}
        horizonDays={horizonDays}
        isLoading={isLoading}
        serverError={errorMessage}
        onSelectScenario={handleSelectScenario}
        onDatasetNameChange={(val) => {
          setSelectedScenarioId(null);
          setDatasetName(val);
        }}
        onCsvTextChange={(val) => {
          setSelectedScenarioId(null);
          setCsvText(val);
        }}
        onNotesChange={(val) => {
          setSelectedScenarioId(null);
          setUnstructuredNotes(val);
        }}
        onHorizonChange={setHorizonDays}
        onSubmit={handleManualSubmit}
      />

      {isLoading && !result ? (
        <section
          aria-label="Loading intelligence results"
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="h-3 w-20 rounded bg-slate-200" />
                <div className="mt-3 h-6 w-28 rounded bg-slate-200" />
              </div>
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white p-6" />
        </section>
      ) : null}

      {result ? (
        <div className="space-y-6">
          <section aria-labelledby="kpi-summary-heading">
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
            unit={activeUnit}
          />

          <WhatIfSimulator
            baselineForecast={result.analytics.forecast}
            simulatedForecast={simulatedForecast}
            improvementPercent={improvementPercent}
            onImprovementChange={setImprovementPercent}
            unit={activeUnit}
          />

          <div
            aria-live="polite"
            className="grid grid-cols-1 gap-6 lg:grid-cols-2"
          >
            <AnomalyFeed
              anomalies={result.analytics.anomalies}
              correlations={result.intelligence.crossSourceCorrelations}
              unit={activeUnit}
            />
            <ActionPlanPanel
              intelligence={result.intelligence}
              mode={result.meta.mode}
              cached={result.meta.cached}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
