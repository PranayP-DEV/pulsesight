import type { AnalyticsResult } from "./analytics";
import type { CrossSourceCorrelation, IntelligenceOutput } from "./schemas";

const STABLE_SLOPE_RATIO_THRESHOLD = 0.005;
const RISK_BASE_SCORE = 20;
const RISK_ANOMALY_WEIGHT = 14;
const RISK_CRITICAL_WEIGHT = 16;
const RISK_DETERIORATING_PENALTY = 15;
const RISK_MIN_SCORE = 12;
const RISK_MAX_SCORE = 100;
const RISK_CRITICAL_THRESHOLD = 75;
const RISK_HIGH_THRESHOLD = 50;
const RISK_MODERATE_THRESHOLD = 30;
const MAX_CORRELATIONS = 5;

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

function classifyTrendDirection(
  analytics: AnalyticsResult
): "improving" | "stable" | "deteriorating" {
  const slopeRatio =
    analytics.mean === 0
      ? 0
      : analytics.regression.slope / Math.abs(analytics.mean);

  if (Math.abs(slopeRatio) < STABLE_SLOPE_RATIO_THRESHOLD) {
    return "stable";
  }
  return analytics.regression.slope > 0 ? "improving" : "deteriorating";
}

function classifyRiskLevel(
  score: number
): "low" | "moderate" | "high" | "critical" {
  if (score >= RISK_CRITICAL_THRESHOLD) return "critical";
  if (score >= RISK_HIGH_THRESHOLD) return "high";
  if (score >= RISK_MODERATE_THRESHOLD) return "moderate";
  return "low";
}

/**
 * Builds deterministic cross-source intelligence when GEMINI_API_KEY is absent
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
  const trendDirection = classifyTrendDirection(analytics);

  const rawRiskScore = Math.min(
    RISK_MAX_SCORE,
    Math.max(
      RISK_MIN_SCORE,
      Math.round(
        RISK_BASE_SCORE +
          anomalyCount * RISK_ANOMALY_WEIGHT +
          criticalCount * RISK_CRITICAL_WEIGHT +
          (trendDirection === "deteriorating" ? RISK_DETERIORATING_PENALTY : 0)
      )
    )
  );
  const riskLevel = classifyRiskLevel(rawRiskScore);

  const correlations: CrossSourceCorrelation[] = analytics.anomalies
    .slice(0, MAX_CORRELATIONS)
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
