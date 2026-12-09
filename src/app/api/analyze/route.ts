import { NextResponse } from "next/server";
import { computeAnalytics } from "@/lib/analytics";
import {
  analysisCache,
  analyzeRateLimiter,
  sha256Key,
} from "@/lib/cache";
import { generateIntelligence } from "@/lib/gemini";
import { CsvParseError, parseTimeSeriesCsv } from "@/lib/parser";
import { AnalyzeRequestSchema } from "@/lib/schemas";

const MAX_PAYLOAD_BYTES = 250 * 1024;
const CACHE_HEADER = "X-Cache";
const RATE_LIMIT_REMAINING_HEADER = "X-RateLimit-Remaining";
const RETRY_AFTER_HEADER = "Retry-After";

export const maxDuration = 30;

function extractClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}

/**
 * Handles POST `/api/analyze`: enforces 250 KB cap, IP rate limit, Zod & CSV
 * validation, SHA-256 LRU caching, and Gemini intelligence with deterministic fallback.
 */
export async function POST(request: Request): Promise<NextResponse> {
  // 1. Enforce 250 KB payload cap before rate limiting or parsing.
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: "Request payload exceeds the 250 KB limit." },
        { status: 413 }
      );
    }
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json(
      { error: "Unable to read request body." },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYLOAD_BYTES) {
    return NextResponse.json(
      { error: "Request payload exceeds the 250 KB limit." },
      { status: 413 }
    );
  }

  // 2. Enforce sliding-window IP rate limit.
  const clientIp = extractClientIp(request);
  const rateStatus = analyzeRateLimiter.check(clientIp);
  if (!rateStatus.allowed) {
    return NextResponse.json(
      { error: "Too many analysis requests. Please retry shortly." },
      {
        status: 429,
        headers: {
          [RETRY_AFTER_HEADER]: String(rateStatus.retryAfterSeconds),
          [RATE_LIMIT_REMAINING_HEADER]: "0",
        },
      }
    );
  }

  // 3. Parse JSON safely and validate with Zod.
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const validated = AnalyzeRequestSchema.safeParse(parsedJson);
  if (!validated.success) {
    const details = validated.error.issues.map((issue) => ({
      path: issue.path.length > 0 ? issue.path.join(".") : "body",
      message: issue.message,
    }));
    return NextResponse.json(
      { error: "Invalid request parameters.", details },
      { status: 400 }
    );
  }

  const input = validated.data;

  // 4. Parse and validate CSV time-series rows.
  let rows;
  try {
    rows = parseTimeSeriesCsv(input.csvText);
  } catch (error) {
    const message =
      error instanceof CsvParseError
        ? error.message
        : "Invalid CSV input.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  // 5. Check SHA-256 LRU cache; compute analytics + intelligence on miss.
  const cacheKey = sha256Key([
    input.datasetName,
    input.csvText,
    input.unstructuredNotes,
    input.horizonDays,
  ]);

  const cached = analysisCache.get(cacheKey);
  if (cached) {
    return NextResponse.json(
      {
        analytics: cached.analytics,
        intelligence: cached.intelligence,
        meta: {
          datasetName: input.datasetName,
          horizonDays: input.horizonDays,
          mode: cached.mode,
          cached: true,
        },
      },
      {
        status: 200,
        headers: {
          [CACHE_HEADER]: "HIT",
          [RATE_LIMIT_REMAINING_HEADER]: String(rateStatus.remaining),
        },
      }
    );
  }

  const analytics = computeAnalytics(rows, input.horizonDays);
  const { intelligence, mode } = await generateIntelligence({
    datasetName: input.datasetName,
    analytics,
    unstructuredNotes: input.unstructuredNotes,
  });

  if (mode !== "deterministic-fallback") {
    analysisCache.set(cacheKey, { analytics, intelligence, mode });
  }

  return NextResponse.json(
    {
      analytics,
      intelligence,
      meta: {
        datasetName: input.datasetName,
        horizonDays: input.horizonDays,
        mode,
        cached: false,
      },
    },
    {
      status: 200,
      headers: {
        [CACHE_HEADER]: "MISS",
        [RATE_LIMIT_REMAINING_HEADER]: String(rateStatus.remaining),
      },
    }
  );
}
