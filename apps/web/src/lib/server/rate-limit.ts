/**
 * In-memory token bucket rate limiter.
 *
 * This is intentionally simple and per-instance. A multi-instance deployment
 * must use a shared store (for example Redis) to enforce global limits; see
 * docs/PROTOCOL_DEPLOYMENT.md. Key material (IP addresses) is held only in
 * memory and is never written to logs.
 */
interface Bucket {
  tokens: number;
  updatedAt: number;
}

const buckets = new Map<string, Bucket>();
const CAPACITY = 60;
const REFILL_PER_MS = 60 / 60_000;
const MAX_KEYS = 10_000;

let lastSweep = Date.now();

function sweep(now: number): void {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (now - bucket.updatedAt > 10 * 60_000) buckets.delete(key);
  }
  if (buckets.size > MAX_KEYS) {
    const overflow = buckets.size - MAX_KEYS;
    let removed = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      if (++removed >= overflow) break;
    }
  }
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip');
  return realIp ?? 'local';
}

export function takeToken(request: Request): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  sweep(now);
  const key = clientKey(request);
  const bucket = buckets.get(key) ?? { tokens: CAPACITY, updatedAt: now };
  const refill = Math.floor((now - bucket.updatedAt) * REFILL_PER_MS);
  bucket.tokens = Math.min(CAPACITY, bucket.tokens + Math.max(0, refill));
  bucket.updatedAt = now;
  if (bucket.tokens < 1) {
    buckets.set(key, bucket);
    const seconds = Math.max(1, Math.ceil((1 - bucket.tokens) / (REFILL_PER_MS * 1000)));
    return { allowed: false, retryAfterSeconds: seconds };
  }
  bucket.tokens -= 1;
  buckets.set(key, bucket);
  return { allowed: true, retryAfterSeconds: 0 };
}
