import { describe, expect, it } from "vitest";
import { computeAnalytics } from "@/lib/analytics";
import { LruCache, SlidingWindowRateLimiter } from "@/lib/cache";
import { buildDeterministicIntelligence } from "@/lib/fallback";
import { normalizeRawIntelligence } from "@/lib/gemini";
import { IntelligenceOutputSchema } from "@/lib/schemas";

describe("LruCache & SlidingWindowRateLimiter edge branches", () => {
  it("validates maxSize, evicts least-recently-used entry, and updates LRU order on get", () => {
    expect(() => new LruCache<number>(0)).toThrow();
    expect(() => new LruCache<number>(1.5)).toThrow();

    const cache = new LruCache<number>(2);
    cache.set("a", 1);
    cache.set("b", 2);
    expect(cache.size).toBe(2);

    // Promote "a" so "b" becomes least recently used
    expect(cache.get("a")).toBe(1);
    cache.set("c", 3);

    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe(1);
    expect(cache.get("c")).toBe(3);

    // Overwriting existing key keeps size bounded
    cache.set("c", 30);
    expect(cache.size).toBe(2);
    expect(cache.get("c")).toBe(30);
  });

  it("expires old window hits and prunes stale IPs above threshold", () => {
    const limiter = new SlidingWindowRateLimiter(2, 1_000);
    expect(limiter.check("10.0.0.1", 100).allowed).toBe(true);
    expect(limiter.check("10.0.0.1", 200).allowed).toBe(true);
    expect(limiter.check("10.0.0.1", 300).allowed).toBe(false);

    // After window elapses, requests are allowed again
    expect(limiter.check("10.0.0.1", 1_300).allowed).toBe(true);

    // Trigger pruneExpired (> 1000 distinct keys)
    for (let i = 0; i < 1_005; i += 1) {
      limiter.check(`10.1.${Math.floor(i / 255)}.${i % 255}`, 2_000);
    }
    expect(limiter.check("10.2.0.1", 5_000).allowed).toBe(true);
  });
});

describe("buildDeterministicIntelligence branches", () => {
  it("handles zero-anomaly steady-state series and empty notes", () => {
    const flatRows = [
      { date: "2026-11-01", value: 100 },
      { date: "2026-11-02", value: 100 },
      { date: "2026-11-03", value: 100 },
      { date: "2026-11-04", value: 100 },
    ];
    const analytics = computeAnalytics(flatRows, 7);
    const result = buildDeterministicIntelligence("Flat Series", analytics, "");

    expect(result.riskForecast.riskLevel).toBe("low");
    expect(result.riskForecast.trendDirection).toBe("stable");
    expect(result.crossSourceCorrelations).toHaveLength(1);
    expect(result.crossSourceCorrelations[0]?.confidence).toBe("medium");
    expect(result.recommendedActions[0]?.priority).toBe("P1");
  });

  it("matches MM-DD partial dates and classifies critical deteriorating risk", () => {
    const rows = [
      ...Array.from({ length: 18 }, (_, i) => ({
        date: `2026-11-${String(i + 1).padStart(2, "0")}`,
        value: 100 - i * 0.2,
      })),
      { date: "2026-11-19", value: 20 }, // critical drop pulling slope down
      { date: "2026-11-20", value: 18 }, // critical drop
    ];
    const analytics = computeAnalytics(rows, 14);
    const result = buildDeterministicIntelligence(
      "Partial Date Match",
      analytics,
      "[11-19] Gateway outage occurred."
    );

    expect(result.riskForecast.trendDirection).toBe("deteriorating");
    expect(result.riskForecast.riskLevel).toBe("critical");
    expect(result.recommendedActions[0]?.priority).toBe("P0");
    expect(result.crossSourceCorrelations[0]?.qualitativeEvidence).toContain(
      "11-19"
    );
  });
});

describe("normalizeRawIntelligence", () => {
  it("normalizes casing, whitespace, and out-of-range/float risk scores", () => {
    const raw = {
      executiveSummary: "  Summary with padding.  ",
      crossSourceCorrelations: [
        {
          metricDate: " 2026-11-18 ",
          metricSignal: " Drop ",
          qualitativeEvidence: " TLS timeout ",
          confidence: " HIGH ",
          explanation: " Gateway outage. ",
        },
      ],
      riskForecast: {
        overallRiskScore: 104.6,
        riskLevel: " CRITICAL ",
        trendDirection: " Deteriorating ",
        rationale: " Sharp drop. ",
      },
      recommendedActions: [
        {
          priority: " p0 ",
          title: " Fix TLS ",
          action: " Rotate cert ",
          expectedImpact: " Restores checkout ",
          timeframe: " 1h ",
        },
      ],
    };

    const parsed = IntelligenceOutputSchema.safeParse(
      normalizeRawIntelligence(raw)
    );
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.riskForecast.overallRiskScore).toBe(100);
      expect(parsed.data.riskForecast.riskLevel).toBe("critical");
      expect(parsed.data.riskForecast.trendDirection).toBe("deteriorating");
      expect(parsed.data.crossSourceCorrelations[0]?.confidence).toBe("high");
      expect(parsed.data.recommendedActions[0]?.priority).toBe("P0");
    }
  });
});
