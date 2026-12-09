import type { AnalyticsResult, ForecastPoint } from "./analytics";

export const CHART_SVG_WIDTH = 820;
export const CHART_SVG_HEIGHT = 340;
export const CHART_PAD = { top: 24, right: 24, bottom: 48, left: 68 } as const;
const PLOT_WIDTH = CHART_SVG_WIDTH - CHART_PAD.left - CHART_PAD.right;
const PLOT_HEIGHT = CHART_SVG_HEIGHT - CHART_PAD.top - CHART_PAD.bottom;
const Y_AXIS_FRACTIONS = [0, 0.25, 0.5, 0.75, 1] as const;
const Y_AXIS_PADDING_RATIO = 0.08;
const DEFAULT_EMPTY_SPAN = 10;
const FALLBACK_SPAN_RATIO = 0.1;

export interface ChartTick {
  val: number;
  y: number;
}

export interface ChartXLabel {
  index: number;
  x: number;
  label: string;
}

export interface ChartGeometry {
  histCount: number;
  forecastCount: number;
  lastHistX: number;
  historicalPath: string;
  movingAvgPath: string;
  forecastPath: string;
  whatIfPath: string;
  ciPolygonPoints: string;
  yTicks: ChartTick[];
  xLabels: ChartXLabel[];
  xAt: (idx: number) => number;
  yAt: (val: number) => number;
}

function collectYValues(
  analytics: AnalyticsResult,
  simulatedForecast: readonly ForecastPoint[],
  hasWhatIf: boolean
): number[] {
  const values: number[] = [];
  for (const pt of analytics.series) {
    values.push(pt.value, pt.movingAverage7);
  }
  for (const f of analytics.forecast) {
    values.push(f.predicted, f.lower95, f.upper95);
  }
  if (hasWhatIf) {
    for (const s of simulatedForecast) {
      values.push(s.predicted);
    }
  }
  return values;
}

/**
 * Computes responsive SVG coordinates, line paths, CI polygon, and axis ticks
 * for ForecastChart without any DOM dependencies.
 */
export function buildChartGeometry(
  analytics: AnalyticsResult,
  simulatedForecast: readonly ForecastPoint[],
  hasWhatIf: boolean
): ChartGeometry {
  const histCount = analytics.series.length;
  const forecastCount = analytics.forecast.length;
  const totalCount = Math.max(1, histCount + forecastCount);

  const allYValues = collectYValues(analytics, simulatedForecast, hasWhatIf);
  const rawMin = allYValues.length > 0 ? Math.min(...allYValues) : 0;
  const rawMax = allYValues.length > 0 ? Math.max(...allYValues) : 100;
  const span =
    rawMax - rawMin ||
    Math.abs(rawMax) * FALLBACK_SPAN_RATIO ||
    DEFAULT_EMPTY_SPAN;
  const yMin = rawMin - span * Y_AXIS_PADDING_RATIO;
  const yMax = rawMax + span * Y_AXIS_PADDING_RATIO;
  const ySpan = yMax - yMin || 1;

  const xAt = (idx: number): number => {
    if (totalCount <= 1) return CHART_PAD.left + PLOT_WIDTH / 2;
    return CHART_PAD.left + (idx / (totalCount - 1)) * PLOT_WIDTH;
  };

  const yAt = (val: number): number =>
    CHART_PAD.top + PLOT_HEIGHT - ((val - yMin) / ySpan) * PLOT_HEIGHT;

  const historicalPath = analytics.series
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"}${xAt(idx).toFixed(1)},${yAt(pt.value).toFixed(1)}`
    )
    .join(" ");

  const movingAvgPath = analytics.series
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"}${xAt(idx).toFixed(1)},${yAt(pt.movingAverage7).toFixed(1)}`
    )
    .join(" ");

  const lastHist = analytics.series[histCount - 1];
  const lastHistX = xAt(Math.max(0, histCount - 1));
  const lastHistY = yAt(lastHist?.value ?? 0);

  const forecastPath =
    analytics.forecast.length > 0
      ? [
          `M${lastHistX.toFixed(1)},${lastHistY.toFixed(1)}`,
          ...analytics.forecast.map(
            (pt, idx) =>
              `L${xAt(histCount + idx).toFixed(1)},${yAt(pt.predicted).toFixed(1)}`
          ),
        ].join(" ")
      : "";

  const whatIfPath =
    hasWhatIf && simulatedForecast.length > 0
      ? [
          `M${lastHistX.toFixed(1)},${lastHistY.toFixed(1)}`,
          ...simulatedForecast.map(
            (pt, idx) =>
              `L${xAt(histCount + idx).toFixed(1)},${yAt(pt.predicted).toFixed(1)}`
          ),
        ].join(" ")
      : "";

  const ciPolygonPoints =
    analytics.forecast.length === 0
      ? ""
      : [
          ...analytics.forecast.map(
            (pt, idx) =>
              `${xAt(histCount + idx).toFixed(1)},${yAt(pt.upper95).toFixed(1)}`
          ),
          ...[...analytics.forecast].reverse().map((pt, revIdx) => {
            const idx = analytics.forecast.length - 1 - revIdx;
            return `${xAt(histCount + idx).toFixed(1)},${yAt(pt.lower95).toFixed(1)}`;
          }),
        ].join(" ");

  const yTicks: ChartTick[] = Y_AXIS_FRACTIONS.map((fraction) => {
    const val = yMin + fraction * ySpan;
    return { val, y: yAt(val) };
  });

  const xIndices = Array.from(
    new Set([
      0,
      Math.floor((histCount - 1) / 2),
      Math.max(0, histCount - 1),
      totalCount - 1,
    ])
  ).filter((idx) => idx >= 0 && idx < totalCount);

  const xLabels: ChartXLabel[] = xIndices.map((idx) => ({
    index: idx,
    x: xAt(idx),
    label:
      idx < histCount
        ? analytics.series[idx]?.date ?? ""
        : analytics.forecast[idx - histCount]?.date ?? "",
  }));

  return {
    histCount,
    forecastCount,
    lastHistX,
    historicalPath,
    movingAvgPath,
    forecastPath,
    whatIfPath,
    ciPolygonPoints,
    yTicks,
    xLabels,
    xAt,
    yAt,
  };
}
