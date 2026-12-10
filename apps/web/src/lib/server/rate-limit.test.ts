import { describe, expect, it } from 'vitest';
import { rateLimitConfig, takeToken } from './rate-limit';

function request(ip: string): Request {
  return new Request('https://protocol.example.test/api/v1/health', {
    headers: { 'x-forwarded-for': ip },
  });
}

describe('token bucket fallback', () => {
  it('allows the configured burst and then rate limits', async () => {
    const ip = '203.0.113.77';
    const limit = rateLimitConfig.perMinute;
    for (let index = 0; index < limit; index += 1) {
      await expect(takeToken(request(ip))).resolves.toMatchObject({ allowed: true });
    }
    const blocked = await takeToken(request(ip));
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('keys buckets per client', async () => {
    const first = '198.51.100.10';
    const second = '198.51.100.11';
    await expect(takeToken(request(first))).resolves.toMatchObject({ allowed: true });
    await expect(takeToken(request(second))).resolves.toMatchObject({ allowed: true });
  });
});
