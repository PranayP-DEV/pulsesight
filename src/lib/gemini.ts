import { GoogleGenAI, Type, type Schema } from "@google/genai";
import type { AnalyticsResult } from "./analytics";
import { buildDeterministicIntelligence } from "./fallback";
import {
  IntelligenceOutputSchema,
  type IntelligenceResult,
} from "./schemas";

export { buildDeterministicIntelligence };

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const MAX_NOTES_CHARS = 12_000;
const GEMINI_TIMEOUT_MS = 25_000;
const GEMINI_TEMPERATURE = 0.2;
const MAX_ERROR_LOG_CHARS = 240;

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

function buildAnalysisPrompt(
  datasetName: string,
  analytics: AnalyticsResult,
  unstructuredNotes: string
): string {
  const digest = buildStatisticalDigest(datasetName, analytics);
  const clippedNotes = unstructuredNotes.trim().slice(0, MAX_NOTES_CHARS);

  return [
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

  const prompt = buildAnalysisPrompt(datasetName, analytics, unstructuredNotes);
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
        temperature: GEMINI_TEMPERATURE,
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
      `[PulseSight] Gemini call failed (${errName}: ${errMsg.slice(0, MAX_ERROR_LOG_CHARS)}); using deterministic-fallback.`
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
