export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAtIso: string;
}

interface Bucket {
  count: number;
  resetAtMs: number;
}

const ipBuckets = new Map<string, Bucket>();

/**
 * In-memory fixed-window per-IP rate limiter (per serverless isolate),
 * paired with persistent DB spend cap for global daily LLM protection.
 */
export function checkIpRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now(),
): RateLimitDecision {
  const existing = ipBuckets.get(key);
  if (!existing || nowMs >= existing.resetAtMs) {
    const resetAtMs = nowMs + windowMs;
    ipBuckets.set(key, { count: 1, resetAtMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      resetAtIso: new Date(resetAtMs).toISOString(),
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetAtIso: new Date(existing.resetAtMs).toISOString(),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    resetAtIso: new Date(existing.resetAtMs).toISOString(),
  };
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return headers.get("x-real-ip")?.trim() || "local";
}

export const HARD_DAILY_CAP_CEILING_USD = 5.0;

export function getDailyLlmBudgetUsd(): number {
  const parsed = Number(process.env.DAILY_LLM_BUDGET_USD ?? "5");
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return HARD_DAILY_CAP_CEILING_USD;
  }
  // Never allow env misconfiguration to exceed the assignment's $5/day safety ceiling
  return Math.min(parsed, HARD_DAILY_CAP_CEILING_USD);
}
