import { afterEach, describe, expect, it, vi } from "vitest";
import { computeAnalytics, type AnalyticsResult } from "@/lib/analytics";
import { postAnalyze } from "@/lib/api-client";
import { buildChartGeometry } from "@/lib/chart-geometry";
import { formatMetricValue } from "@/lib/format";
import { isTransientGeminiError, normalizeRawIntelligence } from "@/lib/gemini";

describe("formatMetricValue", () => {
  it("formats integers, decimals, USD, %, and custom units", () => {
    expect(formatMetricValue(1200)).toBe("1,200");
    expect(formatMetricValue(12.345, "USD")).toBe("$12.35");
    expect(formatMetricValue(4.5, "%")).toBe("4.5%");
    expect(formatMetricValue(8.2, "hrs")).toBe("8.2 hrs");
  });
});

describe("buildChartGeometry edge cases", () => {
  it("handles empty series and forecast gracefully", () => {
    const emptyAnalytics: AnalyticsResult = {
      rowCount: 0,
      dateRange: { start: "", end: "" },
      mean: 0,
      stdDev: 0,
      min: 0,
      max: 0,
      latestValue: 0,
      regression: { slope: 0, intercept: 0, rSquared: 1, residualStdError: 0 },
      series: [],
      anomalies: [],
      forecast: [],
    };
    const geo = buildChartGeometry(emptyAnalytics, [], false);
    expect(geo.historicalPath).toBe("");
    expect(geo.forecastPath).toBe("");
    expect(geo.ciPolygonPoints).toBe("");
    expect(geo.xLabels).toHaveLength(1);
    expect(geo.xLabels[0]?.label).toBe("");
  });

  it("handles flat constant values (min === max) and What-If overlay", () => {
    const flatAnalytics = computeAnalytics(
      [
        { date: "2026-11-01", value: 100 },
        { date: "2026-11-02", value: 100 },
        { date: "2026-11-03", value: 100 },
      ],
      3
    );
    const sim = flatAnalytics.forecast.map((f) => ({
      ...f,
      predicted: f.predicted * 1.1,
    }));
    const geo = buildChartGeometry(flatAnalytics, sim, true);
    expect(geo.historicalPath).toContain("M");
    expect(geo.whatIfPath).toContain("M");
    expect(geo.ciPolygonPoints.length).toBeGreaterThan(0);
    expect(geo.yTicks).toHaveLength(5);
  });
});

describe("postAnalyze client helper", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const samplePayload = {
    datasetName: "Test",
    csvText: "date,value\n2026-11-01,10\n2026-11-02,12\n2026-11-03,14",
    unstructuredNotes: "notes",
    horizonDays: 7,
  };

  it("returns ok: true on valid 200 JSON payload", async () => {
    const mockBody = {
      analytics: { rowCount: 3 },
      intelligence: { executiveSummary: "ok" },
      meta: { datasetName: "Test", horizonDays: 7, mode: "gemini", cached: false },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(mockBody), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    const res = await postAnalyze(samplePayload, new AbortController().signal);
    expect(res.ok).toBe(true);
  });

  it("returns ok: false with clean message on 4xx/5xx error payloads", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: "Validation failed",
            details: [{ path: "csvText", message: "CSV invalid" }],
          }),
          { status: 400 }
        )
      )
    );

    const res = await postAnalyze(samplePayload, new AbortController().signal);
    expect(res).toEqual({ ok: false, error: "CSV invalid" });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({}), { status: 502 }))
    );
    const resFallback = await postAnalyze(
      samplePayload,
      new AbortController().signal
    );
    expect(resFallback).toEqual({
      ok: false,
      error: "Analysis request failed (HTTP 502).",
    });
  });

  it("rejects on network error or malformed JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network offline"))
    );
    await expect(
      postAnalyze(samplePayload, new AbortController().signal)
    ).rejects.toThrow("Network offline");
  });
});

describe("gemini helpers & analytics edge branches", () => {
  it("normalizes non-object, negative scores, and non-array fields safely", () => {
    expect(normalizeRawIntelligence(null)).toBeNull();
    expect(normalizeRawIntelligence("raw")).toBe("raw");

    const normalized = normalizeRawIntelligence({
      executiveSummary: "  ok  ",
      crossSourceCorrelations: ["not-an-object"],
      riskForecast: {
        overallRiskScore: -12.4,
        riskLevel: " LOW ",
        trendDirection: " STABLE ",
        rationale: " steady ",
      },
      recommendedActions: ["not-an-object"],
    }) as Record<string, unknown>;

    const rf = normalized.riskForecast as Record<string, unknown>;
    expect(rf.overallRiskScore).toBe(0);
    expect(rf.riskLevel).toBe("low");
  });

  it("identifies transient Gemini errors vs non-transient errors", () => {
    expect(isTransientGeminiError(new Error("429 RESOURCE_EXHAUSTED"))).toBe(true);
    expect(isTransientGeminiError(new Error("503 UNAVAILABLE"))).toBe(true);
    expect(isTransientGeminiError("503 Service Unavailable")).toBe(true);
    expect(isTransientGeminiError(new Error("400 INVALID_ARGUMENT"))).toBe(false);
  });

  it("rejects <3 rows and supports non-ISO date labels and unsorted ISO dates", () => {
    expect(() =>
      computeAnalytics([
        { date: "2026-11-01", value: 10 },
        { date: "2026-11-02", value: 20 },
      ])
    ).toThrow();

    const unsorted = computeAnalytics(
      [
        { date: "2026-11-03", value: 30 },
        { date: "2026-11-01", value: 10 },
        { date: "2026-11-02", value: 20 },
      ],
      3
    );
    expect(unsorted.dateRange).toEqual({
      start: "2026-11-01",
      end: "2026-11-03",
    });

    const nonIso = computeAnalytics(
      [
        { date: "Point-A", value: 10 },
        { date: "Point-B", value: 20 },
        { date: "Point-C", value: 30 },
      ],
      2
    );
    expect(nonIso.forecast[0]?.date).toBe("T+1");
  });
});
