import { z } from "zod";

export const AnalyzeRequestSchema = z.object({
  datasetName: z
    .string()
    .trim()
    .min(1, "Dataset name is required.")
    .max(120, "Dataset name must be 120 characters or fewer."),
  csvText: z
    .string()
    .trim()
    .min(1, "CSV data is required.")
    .max(200_000, "CSV data must be 200,000 characters or fewer."),
  unstructuredNotes: z
    .string()
    .trim()
    .max(50_000, "Unstructured notes must be 50,000 characters or fewer.")
    .default(""),
  horizonDays: z.number().int().min(3).max(30).default(14),
});

export const CrossSourceCorrelationSchema = z.object({
  metricDate: z.string().min(1),
  metricSignal: z.string().min(1),
  qualitativeEvidence: z.string().min(1),
  confidence: z.enum(["high", "medium", "low"]),
  explanation: z.string().min(1),
});

export const RiskForecastSchema = z.object({
  overallRiskScore: z.number().int().min(0).max(100),
  riskLevel: z.enum(["low", "moderate", "high", "critical"]),
  trendDirection: z.enum(["improving", "stable", "deteriorating"]),
  rationale: z.string().min(1),
});

export const RecommendedActionSchema = z.object({
  priority: z.enum(["P0", "P1", "P2"]),
  title: z.string().min(1),
  action: z.string().min(1),
  expectedImpact: z.string().min(1),
  timeframe: z.string().min(1),
});

export const IntelligenceOutputSchema = z.object({
  executiveSummary: z.string().min(1),
  crossSourceCorrelations: z.array(CrossSourceCorrelationSchema),
  riskForecast: RiskForecastSchema,
  recommendedActions: z.array(RecommendedActionSchema).min(1),
});

export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;
export type CrossSourceCorrelation = z.infer<typeof CrossSourceCorrelationSchema>;
export type RiskForecast = z.infer<typeof RiskForecastSchema>;
export type RecommendedAction = z.infer<typeof RecommendedActionSchema>;
export type IntelligenceOutput = z.infer<typeof IntelligenceOutputSchema>;

export type IntelligenceMode = "gemini" | "deterministic-fallback";

export interface IntelligenceResult {
  intelligence: IntelligenceOutput;
  mode: IntelligenceMode;
}
