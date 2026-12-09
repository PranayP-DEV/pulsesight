import { createHash } from "node:crypto";
import type { AnalyticsResult } from "./analytics";
import type { IntelligenceMode, IntelligenceOutput } from "./schemas";

export interface CachedAnalysisEntry {
  analytics: AnalyticsResult;
  intelligence: IntelligenceOutput;
  mode: IntelligenceMode;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Computes a deterministic SHA-256 hex key over normalized request components.
 */
export function sha256Key(parts: readonly (string | number)[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

/**
 * Bounded in-memory LRU cache backed by Map insertion order.
 */
export class LruCache<T> {
  private readonly maxSize: number;
  private readonly store = new Map<string, T>();

  constructor(maxSize = 50) {
    if (!Number.isInteger(maxSize) || maxSize < 1) {
      throw new Error("LruCache maxSize must be a positive integer.");
    }
    this.maxSize = maxSize;
  }

  get size(): number {
    return this.store.size;
  }

  get(key: string): T | undefined {
    const existing = this.store.get(key);
    if (existing === undefined) {
      return undefined;
    }
    this.store.delete(key);
    this.store.set(key, existing);
    return existing;
  }

  set(key: string, value: T): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxSize) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, value);
  }

  clear(): void {
    this.store.clear();
  }
}

/**
 * Sliding-window per-IP rate limiter (default 20 requests per 60 seconds).
 */
export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly hits = new Map<string, number[]>();

  constructor(maxRequests = 20, windowMs = 60_000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(ip: string, now = Date.now()): RateLimitResult {
    const cutoff = now - this.windowMs;
    const existing = this.hits.get(ip) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldest + this.windowMs - now) / 1000)
      );
      this.hits.set(ip, recent);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    recent.push(now);
    this.hits.set(ip, recent);

    if (this.hits.size > 1000) {
      this.pruneExpired(cutoff);
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSeconds: 0,
    };
  }

  reset(): void {
    this.hits.clear();
  }

  private pruneExpired(cutoff: number): void {
    for (const [key, timestamps] of this.hits.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        this.hits.delete(key);
      } else {
        this.hits.set(key, active);
      }
    }
  }
}

export const analysisCache = new LruCache<CachedAnalysisEntry>(50);
export const analyzeRateLimiter = new SlidingWindowRateLimiter(20, 60_000);
