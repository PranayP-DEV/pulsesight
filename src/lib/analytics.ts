import type { ParsedCsvRow } from "./parser";

const MIN_ANALYTICS_ROWS = 3;
const MOVING_AVERAGE_WINDOW = 7;
const DEFAULT_FORECAST_HORIZON = 14;
const Z_SCORE_WARNING_THRESHOLD = 2.0;
const Z_SCORE_CRITICAL_THRESHOLD = 2.8;
const Z_CONFIDENCE_95 = 1.96;
const MS_PER_DAY = 86_400_000;
const ROUND_PRECISION_FACTOR = 10_000;

export type AnomalySeverity = "none" | "warning" | "critical";

export interface HistoricalPoint {
  index: number;
  date: string;
  value: number;
  category?: string;
  movingAverage7: number;
  zScore: number;
  anomalySeverity: AnomalySeverity;
}

export interface AnomalyPoint {
  index: number;
  date: string;
  value: number;
  category?: string;
  zScore: number;
  severity: "warning" | "critical";
  direction: "spike" | "drop";
}

export interface ForecastPoint {
  step: number;
  date: string;
  predicted: number;
  lower95: number;
  upper95: number;
}

export interface RegressionSummary {
  slope: number;
  intercept: number;
  rSquared: number;
  residualStdError: number;
}

export interface AnalyticsResult {
  rowCount: number;
  dateRange: {
    start: string;
    end: string;
  };
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  latestValue: number;
  regression: RegressionSummary;
  series: HistoricalPoint[];
  anomalies: AnomalyPoint[];
  forecast: ForecastPoint[];
}

function round4(value: number): number {
  return Math.round(value * ROUND_PRECISION_FACTOR) / ROUND_PRECISION_FACTOR;
}

function sortRowsChronologically(rows: ParsedCsvRow[]): ParsedCsvRow[] {
  const parsedTimestamps = rows.map((row) => Date.parse(row.date));
  const allValidDates = parsedTimestamps.every((ts) => Number.isFinite(ts));

  if (!allValidDates) {
    return [...rows];
  }

  return rows
    .map((row, idx) => ({ row, ts: parsedTimestamps[idx] ?? 0 }))
    .sort((a, b) => a.ts - b.ts)
    .map((entry) => entry.row);
}

function addDaysToDateLabel(lastDate: string, daysToAdd: number): string {
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(lastDate.trim());
  if (!isoMatch) {
    const parsed = Date.parse(lastDate);
    if (!Number.isFinite(parsed)) {
      return `T+${daysToAdd}`;
    }
    const nextDate = new Date(parsed + daysToAdd * MS_PER_DAY);
    return nextDate.toISOString().slice(0, 10);
  }

  const year = Number(isoMatch[1]);
  const month = Number(isoMatch[2]);
  const day = Number(isoMatch[3]);
  const utc = new Date(Date.UTC(year, month - 1, day + daysToAdd));
  return utc.toISOString().slice(0, 10);
}

function classifyZScore(zScore: number): AnomalySeverity {
  const absZ = Math.abs(zScore);
  if (absZ >= Z_SCORE_CRITICAL_THRESHOLD) {
    return "critical";
  }
  if (absZ >= Z_SCORE_WARNING_THRESHOLD) {
    return "warning";
  }
  return "none";
}

/**
 * Computes descriptive stats, 7-point moving average, z-score anomalies,
 * least-squares linear regression, and a forecast with 95% prediction bounds.
 */
export function computeAnalytics(
  rows: ParsedCsvRow[],
  horizonDays = DEFAULT_FORECAST_HORIZON
): AnalyticsResult {
  if (rows.length < MIN_ANALYTICS_ROWS) {
    throw new Error("At least 3 rows are required to compute analytics.");
  }

  const ordered = sortRowsChronologically(rows);
  const n = ordered.length;
  const values = ordered.map((r) => r.value);

  let sum = 0;
  let min = values[0] ?? 0;
  let max = values[0] ?? 0;

  for (const val of values) {
    sum += val;
    if (val < min) min = val;
    if (val > max) max = val;
  }

  const mean = sum / n;

  let varianceSum = 0;
  for (const val of values) {
    const diff = val - mean;
    varianceSum += diff * diff;
  }
  const stdDev = n > 1 ? Math.sqrt(varianceSum / (n - 1)) : 0;

  // Least-squares linear regression over x = 0..n-1
  const xMean = (n - 1) / 2;
  let num = 0;
  let denom = 0;
  for (let i = 0; i < n; i += 1) {
    const val = values[i] ?? 0;
    const dx = i - xMean;
    num += dx * (val - mean);
    denom += dx * dx;
  }

  const slope = denom === 0 ? 0 : num / denom;
  const intercept = mean - slope * xMean;

  let ssRes = 0;
  for (let i = 0; i < n; i += 1) {
    const val = values[i] ?? 0;
    const fitted = slope * i + intercept;
    const residual = val - fitted;
    ssRes += residual * residual;
  }

  const rSquared =
    varianceSum === 0 ? 1 : Math.max(0, 1 - ssRes / varianceSum);
  const residualStdError = n > 2 ? Math.sqrt(ssRes / (n - 2)) : 0;

  const series: HistoricalPoint[] = [];
  const anomalies: AnomalyPoint[] = [];

  for (let i = 0; i < n; i += 1) {
    const row = ordered[i];
    if (!row) continue;

    const windowStart = Math.max(0, i - (MOVING_AVERAGE_WINDOW - 1));
    let windowSum = 0;
    const windowLen = i - windowStart + 1;
    for (let j = windowStart; j <= i; j += 1) {
      windowSum += values[j] ?? 0;
    }
    const movingAverage7 = windowSum / windowLen;
    const zScore = stdDev === 0 ? 0 : (row.value - mean) / stdDev;
    const severity = classifyZScore(zScore);

    const point: HistoricalPoint = {
      index: i,
      date: row.date,
      value: round4(row.value),
      movingAverage7: round4(movingAverage7),
      zScore: round4(zScore),
      anomalySeverity: severity,
    };
    if (row.category !== undefined) {
      point.category = row.category;
    }
    series.push(point);

    if (severity !== "none") {
      const anomaly: AnomalyPoint = {
        index: i,
        date: row.date,
        value: round4(row.value),
        zScore: round4(zScore),
        severity,
        direction: zScore >= 0 ? "spike" : "drop",
      };
      if (row.category !== undefined) {
        anomaly.category = row.category;
      }
      anomalies.push(anomaly);
    }
  }

  const firstRow = ordered[0];
  const lastRow = ordered[n - 1];
  const lastDate = lastRow?.date ?? "T";
  const forecast: ForecastPoint[] = [];

  for (let h = 1; h <= horizonDays; h += 1) {
    const xNext = n - 1 + h;
    const predicted = slope * xNext + intercept;
    const leverage = denom === 0 ? 0 : Math.pow(xNext - xMean, 2) / denom;
    const se = residualStdError * Math.sqrt(1 + 1 / n + leverage);
    const margin = Z_CONFIDENCE_95 * se;

    forecast.push({
      step: h,
      date: addDaysToDateLabel(lastDate, h),
      predicted: round4(predicted),
      lower95: round4(predicted - margin),
      upper95: round4(predicted + margin),
    });
  }

  return {
    rowCount: n,
    dateRange: {
      start: firstRow?.date ?? "",
      end: lastDate,
    },
    mean: round4(mean),
    stdDev: round4(stdDev),
    min: round4(min),
    max: round4(max),
    latestValue: round4(lastRow?.value ?? 0),
    regression: {
      slope: round4(slope),
      intercept: round4(intercept),
      rSquared: round4(rSquared),
      residualStdError: round4(residualStdError),
    },
    series,
    anomalies,
    forecast,
  };
}

/**
 * Pure What-If simulator applying a percentage intervention across forecast points.
 */
export function simulateWhatIf(
  forecast: readonly ForecastPoint[],
  improvementPercent: number
): ForecastPoint[] {
  const factor = 1 + improvementPercent / 100;

  return forecast.map((point) => {
    const predicted = round4(point.predicted * factor);
    const boundA = round4(point.lower95 * factor);
    const boundB = round4(point.upper95 * factor);

    return {
      step: point.step,
      date: point.date,
      predicted,
      lower95: Math.min(boundA, boundB),
      upper95: Math.max(boundA, boundB),
    };
  });
}
