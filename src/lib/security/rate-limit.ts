/**
 * Fixed-window rate limiting.
 *
 * In-process only: it stops a burst against one instance, which is enough for
 * password-reset spam on a single server. A multi-instance deployment should
 * replace the map with a shared counter (Redis/Upstash); the call sites do not
 * change.
 */

type Window = { count: number; resetAt: number };

const buckets = new Map<string, Window>();
const MAX_BUCKETS = 10_000;

export type RateLimitResult = {
  ok: boolean;
  /** Milliseconds until the window resets; 0 when allowed. */
  retryAfterMs: number;
};

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): RateLimitResult {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > MAX_BUCKETS) {
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(bucketKey);
      }
    }
    return { ok: true, retryAfterMs: 0 };
  }

  current.count += 1;
  if (current.count <= limit) return { ok: true, retryAfterMs: 0 };
  return { ok: false, retryAfterMs: current.resetAt - now };
}

/** Test helper: clears every bucket. */
export function resetRateLimits(): void {
  buckets.clear();
}