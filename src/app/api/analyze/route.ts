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
const CACHE_CONTROL_HEADER = "Cache-Control";
const NO_STORE_DIRECTIVE = "no-store";
const RATE_LIMIT_REMAINING_HEADER = "X-RateLimit-Remaining";
const RETRY_AFTER_HEADER = "Retry-After";

export const maxDuration = 30;

function jsonNoStore(
  body: unknown,
  status: number,
  headers?: Record<string, string>
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      [CACHE_CONTROL_HEADER]: NO_STORE_DIRECTIVE,
      ...headers,
    },
  });
}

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
 * Handles POST `/api/analyze`: enforces JSON Content-Type (415), 250 KB cap (413),
 * IP rate limit (429), Zod & CSV validation (400), SHA-256 LRU caching, and
 * Gemini intelligence with deterministic fallback.
 */
export async function POST(request: Request): Promise<NextResponse> {
  // 0. Require application/json Content-Type.
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonNoStore(
      { error: "Content-Type must be application/json." },
      415
    );
  }

  // 1. Enforce 250 KB payload cap before rate limiting or parsing.
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_PAYLOAD_BYTES) {
      return jsonNoStore(
        { error: "Request payload exceeds the 250 KB limit." },
        413
      );
    }
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return jsonNoStore({ error: "Unable to read request body." }, 400);
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYLOAD_BYTES) {
    return jsonNoStore(
      { error: "Request payload exceeds the 250 KB limit." },
      413
    );
  }

  // 2. Enforce sliding-window IP rate limit.
  const clientIp = extractClientIp(request);
  const rateStatus = analyzeRateLimiter.check(clientIp);
  if (!rateStatus.allowed) {
    return jsonNoStore(
      { error: "Too many analysis requests. Please retry shortly." },
      429,
      {
        [RETRY_AFTER_HEADER]: String(rateStatus.retryAfterSeconds),
        [RATE_LIMIT_REMAINING_HEADER]: "0",
      }
    );
  }

  // 3. Parse JSON safely and validate with Zod.
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return jsonNoStore({ error: "Request body must be valid JSON." }, 400);
  }

  const validated = AnalyzeRequestSchema.safeParse(parsedJson);
  if (!validated.success) {
    const details = validated.error.issues.map((issue) => ({
      path: issue.path.length > 0 ? issue.path.join(".") : "body",
      message: issue.message,
    }));
    return jsonNoStore(
      { error: "Invalid request parameters.", details },
      400
    );
  }

  const input = validated.data;

  // 4. Parse and validate CSV time-series rows.
  let rows;
  try {
    rows = parseTimeSeriesCsv(input.csvText);
  } catch (error) {
    const message =
      error instanceof CsvParseError ? error.message : "Invalid CSV input.";
    return jsonNoStore({ error: message }, 400);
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
    return jsonNoStore(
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
      200,
      {
        [CACHE_HEADER]: "HIT",
        [RATE_LIMIT_REMAINING_HEADER]: String(rateStatus.remaining),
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

  return jsonNoStore(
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
    200,
    {
      [CACHE_HEADER]: "MISS",
      [RATE_LIMIT_REMAINING_HEADER]: String(rateStatus.remaining),
    }
  );
}
