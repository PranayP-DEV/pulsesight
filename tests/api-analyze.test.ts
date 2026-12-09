import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGenerateContent = vi.fn();

vi.mock("@google/genai", async () => {
  const actual = await vi.importActual<typeof import("@google/genai")>(
    "@google/genai"
  );
  return {
    ...actual,
    GoogleGenAI: class MockGoogleGenAI {
      models = {
        generateContent: mockGenerateContent,
      };
    },
  };
});

import { POST } from "@/app/api/analyze/route";
import { analysisCache, analyzeRateLimiter } from "@/lib/cache";

const VALID_CSV = [
  "date,value,category",
  "2026-11-01,100,ops",
  "2026-11-02,102,ops",
  "2026-11-03,99,ops",
  "2026-11-04,101,ops",
  "2026-11-05,103,ops",
  "2026-11-06,98,ops",
  "2026-11-07,40,ops",
].join("\n");

const MOCK_GEMINI_JSON = JSON.stringify({
  executiveSummary: "Drop detected on 2026-11-07 aligned with gateway timeout.",
  crossSourceCorrelations: [
    {
      metricDate: "2026-11-07",
      metricSignal: "WARNING drop (value 40, z=-2.25)",
      qualitativeEvidence: "[2026-11-07] Payment gateway timeout.",
      confidence: "high",
      explanation: "Gateway timeout directly explains the revenue dip.",
    },
  ],
  riskForecast: {
    overallRiskScore: 68,
    riskLevel: "high",
    trendDirection: "deteriorating",
    rationale: "Single major drop pulls near-term slope downward.",
  },
  recommendedActions: [
    {
      priority: "P0",
      title: "Failover gateway routing",
      action: "Enable secondary payment processor for card authorizations.",
      expectedImpact: "Restores checkout conversion within 1 hour.",
      timeframe: "Immediate",
    },
  ],
});

function makeJsonRequest(
  body: string,
  headers: Record<string, string> = {}
): Request {
  return new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "203.0.113.10",
      ...headers,
    },
    body,
  });
}

describe("POST /api/analyze", () => {
  beforeEach(() => {
    analysisCache.clear();
    analyzeRateLimiter.reset();
    mockGenerateContent.mockReset();
    process.env.GEMINI_API_KEY = "test-gemini-key";
  });

  it("returns 200 with X-Cache: MISS then X-Cache: HIT without re-invoking Gemini", async () => {
    mockGenerateContent.mockResolvedValue({ text: MOCK_GEMINI_JSON });

    const payload = JSON.stringify({
      datasetName: "Test Checkout",
      csvText: VALID_CSV,
      unstructuredNotes: "[2026-11-07] Payment gateway timeout.",
      horizonDays: 14,
    });

    const first = await POST(makeJsonRequest(payload));
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    const firstBody = (await first.json()) as {
      meta: { mode: string; cached: boolean };
    };
    expect(firstBody.meta.mode).toBe("gemini");
    expect(firstBody.meta.cached).toBe(false);
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);

    const second = await POST(makeJsonRequest(payload));
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Cache")).toBe("HIT");
    const secondBody = (await second.json()) as {
      meta: { mode: string; cached: boolean };
    };
    expect(secondBody.meta.cached).toBe(true);
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it("returns 400 on malformed JSON, Zod failure, and invalid CSV", async () => {
    const badJson = await POST(makeJsonRequest("{invalid-json"));
    expect(badJson.status).toBe(400);

    const badSchema = await POST(
      makeJsonRequest(
        JSON.stringify({
          datasetName: "Test",
          csvText: VALID_CSV,
          horizonDays: 99,
        })
      )
    );
    expect(badSchema.status).toBe(400);
    const schemaBody = (await badSchema.json()) as {
      error: string;
      details?: unknown[];
    };
    expect(schemaBody.details?.length).toBeGreaterThan(0);

    const badCsv = await POST(
      makeJsonRequest(
        JSON.stringify({
          datasetName: "Test",
          csvText: "date,value\n2026-11-01,10",
          horizonDays: 14,
        })
      )
    );
    expect(badCsv.status).toBe(400);
  });

  it("returns 413 when payload exceeds 250 KB", async () => {
    const oversized = JSON.stringify({
      datasetName: "Huge",
      csvText: "a".repeat(260_000),
      horizonDays: 14,
    });

    const response = await POST(makeJsonRequest(oversized));
    expect(response.status).toBe(413);
  });

  it("returns 429 with Retry-After header after 20 requests in 60s from same IP", async () => {
    delete process.env.GEMINI_API_KEY;
    const payload = JSON.stringify({
      datasetName: "Rate Limit Check",
      csvText: VALID_CSV,
      horizonDays: 7,
    });

    for (let i = 0; i < 20; i += 1) {
      const okRes = await POST(
        makeJsonRequest(payload, { "x-real-ip": "198.51.100.77", "x-forwarded-for": "" })
      );
      expect(okRes.status).toBe(200);
    }

    const blocked = await POST(
      makeJsonRequest(payload, { "x-real-ip": "198.51.100.77", "x-forwarded-for": "" })
    );
    expect(blocked.status).toBe(429);
    const retryAfter = Number(blocked.headers.get("Retry-After"));
    expect(retryAfter).toBeGreaterThanOrEqual(1);
  });

  it("falls back gracefully to deterministic-fallback when GEMINI_API_KEY is missing or Gemini throws", async () => {
    delete process.env.GEMINI_API_KEY;
    const payload = JSON.stringify({
      datasetName: "No Key Fallback",
      csvText: VALID_CSV,
      unstructuredNotes: "[2026-11-07] Outage noted.",
      horizonDays: 14,
    });

    const noKeyRes = await POST(makeJsonRequest(payload));
    expect(noKeyRes.status).toBe(200);
    const noKeyBody = (await noKeyRes.json()) as {
      meta: { mode: string };
      intelligence: { executiveSummary: string };
    };
    expect(noKeyBody.meta.mode).toBe("deterministic-fallback");
    expect(noKeyBody.intelligence.executiveSummary).toContain("No Key Fallback");

    // Now simulate Gemini SDK throwing an upstream error
    process.env.GEMINI_API_KEY = "test-gemini-key";
    mockGenerateContent.mockRejectedValue(new Error("429 Quota exceeded"));
    const errPayload = JSON.stringify({
      datasetName: "SDK Error Fallback",
      csvText: VALID_CSV,
      unstructuredNotes: "[2026-11-07] Outage noted.",
      horizonDays: 14,
    });

    const sdkErrRes = await POST(makeJsonRequest(errPayload));
    expect(sdkErrRes.status).toBe(200);
    expect(sdkErrRes.headers.get("X-Cache")).toBe("MISS");
    const sdkErrBody = (await sdkErrRes.json()) as {
      meta: { mode: string };
    };
    expect(sdkErrBody.meta.mode).toBe("deterministic-fallback");
  });

  it("does not cache deterministic-fallback responses on repeat requests", async () => {
    mockGenerateContent.mockRejectedValueOnce(new Error("503 UNAVAILABLE"));
    mockGenerateContent.mockResolvedValueOnce({ text: MOCK_GEMINI_JSON });

    const payload = JSON.stringify({
      datasetName: "No Fallback Cache Poisoning",
      csvText: VALID_CSV,
      unstructuredNotes: "[2026-11-07] Payment gateway timeout.",
      horizonDays: 14,
    });

    const first = await POST(makeJsonRequest(payload));
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    const firstBody = (await first.json()) as { meta: { mode: string } };
    expect(firstBody.meta.mode).toBe("deterministic-fallback");

    // Second identical request must not hit cache from fallback and should recover via Gemini
    const second = await POST(makeJsonRequest(payload));
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Cache")).toBe("MISS");
    expect(second.headers.get("Cache-Control")).toBe("no-store");
    const secondBody = (await second.json()) as { meta: { mode: string } };
    expect(secondBody.meta.mode).toBe("gemini");
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
  });

  it("returns 415 Unsupported Media Type with Cache-Control: no-store for non-JSON Content-Type", async () => {
    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "text/plain",
        "x-forwarded-for": "203.0.113.10",
      },
      body: "plain text body",
    });

    const res = await POST(req);
    expect(res.status).toBe(415);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
