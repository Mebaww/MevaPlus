type RateLimitBucket = {
  count: number;
  resetAt: number;
};

type RateLimitState = typeof globalThis & {
  __mevaRateLimitBuckets?: Map<string, RateLimitBucket>;
};

type RateLimitOptions = {
  windowMs?: number;
  max?: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

const globalForRateLimit = globalThis as RateLimitState;

if (!globalForRateLimit.__mevaRateLimitBuckets) {
  globalForRateLimit.__mevaRateLimitBuckets = new Map<string, RateLimitBucket>();
}

const buckets = globalForRateLimit.__mevaRateLimitBuckets;

function prune(now: number) {
  if (buckets.size < 5000) return;
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function rateLimit(
  key: string,
  { windowMs = 60_000, max = 30 }: RateLimitOptions = {}
): RateLimitResult {
  const now = Date.now();
  prune(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: max - 1, retryAfterSeconds: 0 };
  }

  existing.count += 1;
  if (existing.count > max) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: max - existing.count,
    retryAfterSeconds: 0,
  };
}
