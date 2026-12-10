import { createHash } from 'node:crypto';
import type { Redis } from 'ioredis';
import { logger } from './logger';

/**
 * Token-bucket rate limiter. Uses a shared Redis/Valkey instance when
 * RIVICQ_REDIS_URL is set, so limits apply across all replicas. If Redis is
 * unavailable the limiter falls back to per-instance memory and logs once.
 * Client identifiers are hashed before they reach Redis; raw IPs are never
 * stored in the shared store or in logs.
 */
interface Bucket {
  tokens: number;
  updatedAt: number;
}

interface LimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

const DEFAULT_PER_MINUTE = 60;
const MIN_PER_MINUTE = 10;
const MAX_PER_MINUTE = 6_000;
const REDIS_BACKOFF_MS = 30_000;
const REDIS_KEY_TTL_MS = 10 * 60_000;

const PER_MINUTE = (() => {
  const parsed = Number(process.env.RIVICQ_RATE_LIMIT_PER_MINUTE ?? DEFAULT_PER_MINUTE);
  if (!Number.isFinite(parsed)) return DEFAULT_PER_MINUTE;
  return Math.min(MAX_PER_MINUTE, Math.max(MIN_PER_MINUTE, Math.floor(parsed)));
})();
const CAPACITY = PER_MINUTE;
const REFILL_PER_MS = PER_MINUTE / 60_000;
const MAX_KEYS = 10_000;

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();
let redisClient: Redis | null = null;
let redisConnecting: Promise<Redis> | null = null;
let redisUnavailableUntil = 0;
let redisWarningLogged = false;

const REDIS_SCRIPT = `
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local ttl = tonumber(ARGV[4])
local data = redis.call('HMGET', key, 'tokens', 'ts')
local tokens = tonumber(data[1])
local ts = tonumber(data[2])
if not tokens then
  tokens = capacity
  ts = now
end
tokens = math.min(capacity, tokens + math.max(0, now - ts) * refill)
local allowed = 0
if tokens >= 1 then
  tokens = tokens - 1
  allowed = 1
end
redis.call('HSET', key, 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', key, ttl)
local retry = 0
if allowed == 0 then
  retry = math.max(1, math.ceil((1 - tokens) / (refill * 1000)))
end
return { allowed, retry }
`;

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
  if (realIp) return realIp;
  const cfIp = request.headers.get('cf-connecting-ip');
  return cfIp ?? 'local';
}

function memoryTake(key: string): LimitResult {
  const now = Date.now();
  sweep(now);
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

async function getRedis(): Promise<Redis> {
  if (redisClient) return redisClient;
  if (!redisConnecting) {
    redisConnecting = (async () => {
      const { default: RedisClient } = await import('ioredis');
      const client = new RedisClient(process.env.RIVICQ_REDIS_URL as string, {
        lazyConnect: true,
        connectTimeout: 1_500,
        commandTimeout: 1_500,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        retryStrategy: (times: number) => Math.min(times * 250, 2_000),
      });
      client.on('error', () => {
        /* handled by callers; never log connection strings */
      });
      await client.connect();
      redisClient = client;
      return client;
    })();
  }
  try {
    return await redisConnecting;
  } catch (error) {
    redisConnecting = null;
    throw error;
  }
}

async function redisTake(key: string): Promise<LimitResult> {
  const client = await getRedis();
  const hashed = createHash('sha256').update(key).digest('hex').slice(0, 32);
  const result = (await client.eval(
    REDIS_SCRIPT,
    1,
    `rivicq:ratelimit:${hashed}`,
    String(CAPACITY),
    String(REFILL_PER_MS),
    String(Date.now()),
    String(REDIS_KEY_TTL_MS),
  )) as [number, number];
  return { allowed: Number(result[0]) === 1, retryAfterSeconds: Math.max(0, Number(result[1])) };
}

export async function takeToken(request: Request): Promise<LimitResult> {
  const key = clientKey(request);
  const redisUrl = process.env.RIVICQ_REDIS_URL?.trim();
  if (redisUrl && Date.now() >= redisUnavailableUntil) {
    try {
      return await redisTake(key);
    } catch {
      redisUnavailableUntil = Date.now() + REDIS_BACKOFF_MS;
      if (!redisWarningLogged) {
        redisWarningLogged = true;
        logger.warn({ event: 'rate_limit_redis_unavailable', fallback: 'in-memory', message: 'Redis unavailable' });
      }
    }
  } else if (!redisUrl) {
    redisWarningLogged = false;
  }
  return memoryTake(key);
}

export const rateLimitConfig = {
  perMinute: PER_MINUTE,
  backend: process.env.RIVICQ_REDIS_URL?.trim() ? 'redis' : 'in-memory',
  shared: Boolean(process.env.RIVICQ_REDIS_URL?.trim()),
} as const;
