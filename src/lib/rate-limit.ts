type RateLimitBucket = {
  count: number;
  resetAt: number;
};

type RateLimitState = typeof globalThis & {
  __mevaRateLimitBuckets?: Map<string, RateLimitBucket>;
  __mevaRateLimitCalls?: number;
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
  globalForRateLimit.__mevaRateLimitCalls = 0;
}

const buckets = globalForRateLimit.__mevaRateLimitBuckets;

/**
 * Hard cap on tracked keys. Without it an attacker can grow the map without
 * bound by cycling identifiers, which is a memory-exhaustion vector.
 */
const MAX_BUCKETS = 20_000;

/**
 * Removes expired buckets. Runs opportunistically (not on every call) so the
 * hot path stays O(1); when the map is full we also evict the oldest entries
 * because `Map` preserves insertion order.
 */
function prune(now: number) {
  const calls = (globalForRateLimit.__mevaRateLimitCalls ?? 0) + 1;
  globalForRateLimit.__mevaRateLimitCalls = calls;

  // Sweep periodically, and always when the hard cap is reached.
  if (buckets.size < MAX_BUCKETS && calls % 256 !== 0) return;

  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }

  while (buckets.size >= MAX_BUCKETS) {
    const oldest = buckets.keys().next();
    if (oldest.done) break;
    buckets.delete(oldest.value);
  }
}

/**
 * Fixed-window rate limiter.
 *
 * NOTE: state is per Node.js process. A multi-instance deployment needs a
 * shared store (Redis) for a globally consistent limit; until then the limit is
 * per instance, which still bounds abuse on a single node. The interface is
 * intentionally synchronous so it can be swapped for an in-memory store in
 * tests and for a shared store behind a small adapter later.
 */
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
