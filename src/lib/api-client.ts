import type { AnalyticsResult } from "./analytics";
import type { IntelligenceMode, IntelligenceOutput } from "./schemas";

export interface AnalyzeApiResponse {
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

export type AnalyzeOutcome =
  | { ok: true; data: AnalyzeApiResponse }
  | { ok: false; error: string };

function isAnalyzeApiResponse(value: unknown): value is AnalyzeApiResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "analytics" in value &&
    "intelligence" in value &&
    "meta" in value
  );
}

function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  return typeof value === "object" && value !== null;
}

/**
 * Posts quantitative CSV and qualitative notes to `/api/analyze` and returns a
 * discriminated success/error result without leaking raw stack traces.
 */
export async function postAnalyze(
  payload: {
    datasetName: string;
    csvText: string;
    unstructuredNotes: string;
    horizonDays: number;
  },
  signal: AbortSignal
): Promise<AnalyzeOutcome> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  const raw: unknown = await response.json();
  if (!response.ok || !isAnalyzeApiResponse(raw)) {
    const errPayload = isApiErrorPayload(raw) ? raw : {};
    const detailText = errPayload.details?.[0]?.message;
    return {
      ok: false,
      error:
        detailText ??
        errPayload.error ??
        `Analysis request failed (HTTP ${response.status}).`,
    };
  }

  return { ok: true, data: raw };
}
