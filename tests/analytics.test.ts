import { describe, expect, it } from "vitest";
import { computeAnalytics, simulateWhatIf } from "@/lib/analytics";
import { DEMO_DATASETS } from "@/lib/demo-datasets";
import { parseTimeSeriesCsv } from "@/lib/parser";

describe("computeAnalytics", () => {
  it("computes accurate mean, sample stdDev, and 7-point moving average", () => {
    const rows = [
      { date: "2026-11-01", value: 10 },
      { date: "2026-11-02", value: 20 },
      { date: "2026-11-03", value: 30 },
      { date: "2026-11-04", value: 40 },
      { date: "2026-11-05", value: 50 },
      { date: "2026-11-06", value: 60 },
      { date: "2026-11-07", value: 70 },
      { date: "2026-11-08", value: 80 },
    ];

    const result = computeAnalytics(rows, 14);
    expect(result.mean).toBe(45);
    expect(result.stdDev).toBeCloseTo(24.4949, 4);
    expect(result.series[0]?.movingAverage7).toBe(10);
    expect(result.series[6]?.movingAverage7).toBe(40);
    expect(result.series[7]?.movingAverage7).toBe(50);
  });

  it("classifies Warning (|z| >= 2.0) and Critical (|z| >= 2.8) anomalies", () => {
    const baseline = Array.from({ length: 18 }, (_, i) => ({
      date: `2026-11-${String(i + 1).padStart(2, "0")}`,
      value: 100 + (i % 2 === 0 ? 1 : -1),
    }));
    // Add one critical spike and one moderate/warning drop
    const rows = [
      ...baseline,
      { date: "2026-11-19", value: 155 }, // critical spike
      { date: "2026-11-20", value: 100 },
    ];

    const result = computeAnalytics(rows, 14);
    expect(result.anomalies.length).toBeGreaterThanOrEqual(1);
    const critical = result.anomalies.find((a) => a.date === "2026-11-19");
    expect(critical).toBeDefined();
    expect(critical?.severity).toBe("critical");
    expect(critical?.direction).toBe("spike");
    expect(critical?.zScore).toBeGreaterThanOrEqual(2.8);

    // Construct series with a warning anomaly (2.0 <= |z| < 2.8)
    const warnRows = [
      ...Array.from({ length: 10 }, (_, i) => ({
        date: `2026-10-${String(i + 1).padStart(2, "0")}`,
        value: i % 2 === 0 ? 90 : 110,
      })),
      { date: "2026-10-11", value: 65 },
    ];
    const warnResult = computeAnalytics(warnRows, 7);
    const warning = warnResult.anomalies.find((a) => a.date === "2026-10-11");
    expect(warning?.severity).toBe("warning");
    expect(warning?.direction).toBe("drop");
    expect(Math.abs(warning?.zScore ?? 0)).toBeGreaterThanOrEqual(2.0);
    expect(Math.abs(warning?.zScore ?? 0)).toBeLessThan(2.8);
  });

  it("handles zero-variance flat series without NaN or Infinity", () => {
    const rows = [
      { date: "2026-11-01", value: 50 },
      { date: "2026-11-02", value: 50 },
      { date: "2026-11-03", value: 50 },
      { date: "2026-11-04", value: 50 },
    ];

    const result = computeAnalytics(rows, 14);
    expect(result.stdDev).toBe(0);
    expect(result.anomalies).toEqual([]);
    expect(result.regression.slope).toBe(0);
    expect(result.regression.rSquared).toBe(1);
    for (const pt of result.series) {
      expect(Number.isFinite(pt.zScore)).toBe(true);
      expect(pt.zScore).toBe(0);
    }
    for (const f of result.forecast) {
      expect(f.predicted).toBe(50);
      expect(f.lower95).toBe(50);
      expect(f.upper95).toBe(50);
    }
  });

  it("computes 14-day least-squares forecast, slope direction, and 95% CI bounds", () => {
    const upward = Array.from({ length: 10 }, (_, i) => ({
      date: `2026-11-${String(i + 1).padStart(2, "0")}`,
      value: 100 + i * 5 + (i % 2 === 0 ? 1 : -1),
    }));
    const upResult = computeAnalytics(upward, 14);
    expect(upResult.forecast).toHaveLength(14);
    expect(upResult.regression.slope).toBeGreaterThan(4.5);
    expect(upResult.forecast[0]?.date).toBe("2026-11-11");
    for (const f of upResult.forecast) {
      expect(f.lower95).toBeLessThanOrEqual(f.predicted);
      expect(f.predicted).toBeLessThanOrEqual(f.upper95);
    }

    const downward = Array.from({ length: 10 }, (_, i) => ({
      date: `2026-11-${String(i + 1).padStart(2, "0")}`,
      value: 200 - i * 8,
    }));
    const downResult = computeAnalytics(downward, 14);
    expect(downResult.regression.slope).toBe(-8);
  });

  it("analyzes all 3 built-in demo datasets and detects anomalies", () => {
    for (const demo of DEMO_DATASETS) {
      const rows = parseTimeSeriesCsv(demo.csvText);
      const analytics = computeAnalytics(rows, demo.horizonDays);
      expect(analytics.rowCount).toBe(25);
      expect(analytics.anomalies.length).toBeGreaterThanOrEqual(1);
      expect(analytics.forecast).toHaveLength(demo.horizonDays);
    }
  });
});

describe("simulateWhatIf", () => {
  it("is pure and scales forecast bounds accurately at -15%, 0%, and +25%", () => {
    const baseline = [
      { step: 1, date: "2026-11-26", predicted: 100, lower95: 80, upper95: 120 },
      { step: 2, date: "2026-11-27", predicted: 200, lower95: 160, upper95: 240 },
    ];
    const snapshot = structuredClone(baseline);

    const zero = simulateWhatIf(baseline, 0);
    expect(zero).toEqual(baseline);
    expect(zero).not.toBe(baseline);

    const minus15 = simulateWhatIf(baseline, -15);
    expect(minus15[0]).toEqual({
      step: 1,
      date: "2026-11-26",
      predicted: 85,
      lower95: 68,
      upper95: 102,
    });

    const plus25 = simulateWhatIf(baseline, 25);
    expect(plus25[1]).toEqual({
      step: 2,
      date: "2026-11-27",
      predicted: 250,
      lower95: 200,
      upper95: 300,
    });

    // Input must remain unmutated
    expect(baseline).toEqual(snapshot);
  });
});
