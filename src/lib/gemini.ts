import { GoogleGenAI, Type, type Schema } from "@google/genai";
import type { AnalyticsResult } from "./analytics";
import {
  IntelligenceOutputSchema,
  type CrossSourceCorrelation,
  type IntelligenceOutput,
  type IntelligenceResult,
} from "./schemas";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const MAX_NOTES_CHARS = 12_000;
const GEMINI_TIMEOUT_MS = 25_000;

const geminiResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: {
      type: Type.STRING,
      description:
        "Concise 2-3 sentence operational summary combining quantitative trend, anomalies, and qualitative drivers.",
    },
    crossSourceCorrelations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          metricDate: { type: Type.STRING },
          metricSignal: { type: Type.STRING },
          qualitativeEvidence: { type: Type.STRING },
          confidence: {
            type: Type.STRING,
            enum: ["high", "medium", "low"],
          },
          explanation: { type: Type.STRING },
        },
        required: [
          "metricDate",
          "metricSignal",
          "qualitativeEvidence",
          "confidence",
          "explanation",
        ],
      },
    },
    riskForecast: {
      type: Type.OBJECT,
      properties: {
        overallRiskScore: {
          type: Type.INTEGER,
          description: "Risk score from 0 (lowest) to 100 (highest).",
        },
        riskLevel: {
          type: Type.STRING,
          enum: ["low", "moderate", "high", "critical"],
        },
        trendDirection: {
          type: Type.STRING,
          enum: ["improving", "stable", "deteriorating"],
        },
        rationale: { type: Type.STRING },
      },
      required: [
        "overallRiskScore",
        "riskLevel",
        "trendDirection",
        "rationale",
      ],
    },
    recommendedActions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          priority: {
            type: Type.STRING,
            enum: ["P0", "P1", "P2"],
          },
          title: { type: Type.STRING },
          action: { type: Type.STRING },
          expectedImpact: { type: Type.STRING },
          timeframe: { type: Type.STRING },
        },
        required: [
          "priority",
          "title",
          "action",
          "expectedImpact",
          "timeframe",
        ],
      },
    },
  },
  required: [
    "executiveSummary",
    "crossSourceCorrelations",
    "riskForecast",
    "recommendedActions",
  ],
};

function buildStatisticalDigest(
  datasetName: string,
  analytics: AnalyticsResult
): string {
  const firstForecast = analytics.forecast[0];
  const lastForecast = analytics.forecast[analytics.forecast.length - 1];

  return JSON.stringify({
    datasetName,
    rowCount: analytics.rowCount,
    dateRange: analytics.dateRange,
    stats: {
      mean: analytics.mean,
      stdDev: analytics.stdDev,
      min: analytics.min,
      max: analytics.max,
      latestValue: analytics.latestValue,
    },
    regression: analytics.regression,
    anomalies: analytics.anomalies,
    forecastSummary: {
      horizonDays: analytics.forecast.length,
      start: firstForecast ?? null,
      end: lastForecast ?? null,
    },
  });
}

function findMatchingNoteLine(date: string, notes: string): string {
  const lines = notes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const exactDateMatch = lines.find((line) => line.includes(date));
  if (exactDateMatch) {
    return exactDateMatch;
  }

  const monthDay = date.slice(5);
  if (monthDay.length >= 4) {
    const partialMatch = lines.find((line) => line.includes(monthDay));
    if (partialMatch) {
      return partialMatch;
    }
  }

  return (
    lines[0] ??
    "No matching qualitative log entry recorded for this anomaly timestamp."
  );
}

/**
 * Deterministic intelligence generator used when GEMINI_API_KEY is absent
 * or an upstream API/validation error occurs.
 */
export function buildDeterministicIntelligence(
  datasetName: string,
  analytics: AnalyticsResult,
  unstructuredNotes: string
): IntelligenceOutput {
  const anomalyCount = analytics.anomalies.length;
  const criticalCount = analytics.anomalies.filter(
    (a) => a.severity === "critical"
  ).length;

  const slopeRatio =
    analytics.mean === 0 ? 0 : analytics.regression.slope / Math.abs(analytics.mean);

  const trendDirection: "improving" | "stable" | "deteriorating" =
    Math.abs(slopeRatio) < 0.005
      ? "stable"
      : analytics.regression.slope > 0
        ? "improving"
        : "deteriorating";

  const rawRiskScore = Math.min(
    100,
    Math.max(
      12,
      Math.round(
        20 +
          anomalyCount * 14 +
          criticalCount * 16 +
          (trendDirection === "deteriorating" ? 15 : 0)
      )
    )
  );

  const riskLevel: "low" | "moderate" | "high" | "critical" =
    rawRiskScore >= 75
      ? "critical"
      : rawRiskScore >= 50
        ? "high"
        : rawRiskScore >= 30
          ? "moderate"
          : "low";

  const correlations: CrossSourceCorrelation[] = analytics.anomalies
    .slice(0, 5)
    .map((anomaly) => {
      const evidence = findMatchingNoteLine(anomaly.date, unstructuredNotes);
      const hasDateMatch = evidence.includes(anomaly.date);
      return {
        metricDate: anomaly.date,
        metricSignal: `${anomaly.severity.toUpperCase()} ${anomaly.direction} (value ${anomaly.value}, z=${anomaly.zScore})`,
        qualitativeEvidence: evidence,
        confidence: hasDateMatch ? "high" : "low",
        explanation: hasDateMatch
          ? `Log entry on ${anomaly.date} aligns directly with the observed ${anomaly.direction} (${anomaly.zScore} SD from mean ${analytics.mean}).`
          : `Statistical ${anomaly.direction} detected on ${anomaly.date}; qualitative logs show contextual background rather than a timestamped root cause.`,
      };
    });

  if (correlations.length === 0) {
    correlations.push({
      metricDate: analytics.dateRange.end,
      metricSignal: `Baseline variance within normal bounds (mean ${analytics.mean}, SD ${analytics.stdDev})`,
      qualitativeEvidence: findMatchingNoteLine(
        analytics.dateRange.end,
        unstructuredNotes
      ),
      confidence: "medium",
      explanation:
        "No statistical anomalies exceeded |z| >= 2.0; operational notes reflect steady-state activity.",
    });
  }

  const endForecast = analytics.forecast[analytics.forecast.length - 1];
  const forecastLine = endForecast
    ? `Projected value by ${endForecast.date} is ${endForecast.predicted} (95% CI: ${endForecast.lower95} to ${endForecast.upper95}).`
    : "Forecast horizon computed from historical linear trend.";

  return {
    executiveSummary: `${datasetName} analyzed across ${analytics.rowCount} records (${analytics.dateRange.start} to ${analytics.dateRange.end}) with mean ${analytics.mean} and ${anomalyCount} statistical anomalies (${criticalCount} critical). ${forecastLine}`,
    crossSourceCorrelations: correlations,
    riskForecast: {
      overallRiskScore: rawRiskScore,
      riskLevel,
      trendDirection,
      rationale: `Derived from ${anomalyCount} z-score anomalies (${criticalCount} critical) and a regression slope of ${analytics.regression.slope} per period (R^2=${analytics.regression.rSquared}).`,
    },
    recommendedActions: [
      {
        priority: criticalCount > 0 ? "P0" : "P1",
        title: "Audit top statistical anomaly drivers",
        action:
          analytics.anomalies[0] !== undefined
            ? `Investigate operational changes and incident logs around ${analytics.anomalies[0].date} (z=${analytics.anomalies[0].zScore}).`
            : "Review baseline variance drivers and validate telemetry completeness.",
        expectedImpact:
          "Reduces recurrence probability of extreme variance events by isolating root causes.",
        timeframe: "24-48 hours",
      },
      {
        priority: "P1",
        title: "Calibrate automated alerting thresholds",
        action: `Set rolling 7-point baseline monitors with warning alerts at |z| >= 2.0 (mean ${analytics.mean}, SD ${analytics.stdDev}).`,
        expectedImpact:
          "Shortens detection latency before multi-day forecast drift compounds.",
        timeframe: "3-5 days",
      },
      {
        priority: "P2",
        title: "Test intervention scenarios via What-If modeling",
        action:
          "Evaluate +10% to +20% recovery interventions against the 95% prediction interval to lock target KPIs.",
        expectedImpact:
          "Establishes measurable recovery milestones for the upcoming forecast horizon.",
        timeframe: "1-2 weeks",
      },
    ],
  };
}

/**
 * Generates cross-source intelligence using Google GenAI Structured Outputs,
 * falling back deterministically if unavailable or invalid.
 */
export async function generateIntelligence(params: {
  datasetName: string;
  analytics: AnalyticsResult;
  unstructuredNotes: string;
}): Promise<IntelligenceResult> {
  const { datasetName, analytics, unstructuredNotes } = params;
  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");

  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    console.warn(
      "[PulseSight] GEMINI_API_KEY missing in runtime env; using deterministic-fallback."
    );
    return {
      intelligence: buildDeterministicIntelligence(
        datasetName,
        analytics,
        unstructuredNotes
      ),
      mode: "deterministic-fallback",
    };
  }

  const digest = buildStatisticalDigest(datasetName, analytics);
  const clippedNotes = unstructuredNotes.trim().slice(0, MAX_NOTES_CHARS);

  const prompt = [
    "You are PulseSight, an operational intelligence and forecasting analyst.",
    "Correlate the quantitative statistical digest with the unstructured qualitative notes.",
    "Ground every date, value, z-score, and note reference strictly in the provided inputs.",
    "",
    "STATISTICAL DIGEST (JSON):",
    digest,
    "",
    "UNSTRUCTURED NOTES / LOGS:",
    clippedNotes || "(No unstructured notes provided.)",
  ].join("\n");

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: GEMINI_TIMEOUT_MS },
    });
    const response = await ai.models.generateContent({
      model: DEFAULT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: geminiResponseSchema,
        temperature: 0.2,
        abortSignal: controller.signal,
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      throw new Error("Empty response from Gemini.");
    }

    const parsedJson: unknown = JSON.parse(rawText);
    const validated = IntelligenceOutputSchema.safeParse(parsedJson);
    if (!validated.success) {
      const issuePaths = validated.error.issues
        .map((issue) => issue.path.join(".") || "root")
        .join(", ");
      console.warn(
        `[PulseSight] Gemini output schema validation failed (${issuePaths}); using deterministic-fallback.`
      );
      return {
        intelligence: buildDeterministicIntelligence(
          datasetName,
          analytics,
          unstructuredNotes
        ),
        mode: "deterministic-fallback",
      };
    }

    return {
      intelligence: validated.data,
      mode: "gemini",
    };
  } catch (error) {
    const errName = error instanceof Error ? error.name : "UnknownError";
    const errMsg = error instanceof Error ? error.message : String(error);
    console.warn(
      `[PulseSight] Gemini call failed (${errName}: ${errMsg.slice(0, 240)}); using deterministic-fallback.`
    );
    return {
      intelligence: buildDeterministicIntelligence(
        datasetName,
        analytics,
        unstructuredNotes
      ),
      mode: "deterministic-fallback",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
