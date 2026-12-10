import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { authStatus, authorizeExternal, externalAuthRequired } from './auth';

const MANAGED = [
  'RIVICQ_API_KEYS',
  'RIVICQ_OIDC_ISSUER',
  'RIVICQ_OIDC_AUDIENCE',
  'RIVICQ_OIDC_JWKS_URL',
  'RIVICQ_OIDC_REQUIRED_SCOPE',
  'RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL',
];
const saved = new Map<string, string | undefined>();

function request(headers: Record<string, string> = {}): Request {
  return new Request('https://protocol.example.test/api/v1/web3/ton/account', { headers });
}

beforeEach(() => {
  for (const key of MANAGED) {
    saved.set(key, process.env[key]);
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of MANAGED) {
    const value = saved.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('external route authentication', () => {
  it('stays public when no auth is configured', async () => {
    expect(externalAuthRequired()).toBe(false);
    await expect(authorizeExternal(request())).resolves.toMatchObject({ ok: true, method: 'anonymous' });
  });

  it('fails closed when required but not configured', async () => {
    process.env.RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL = 'true';
    await expect(authorizeExternal(request())).resolves.toMatchObject({
      ok: false,
      status: 503,
      code: 'AUTH_NOT_CONFIGURED',
    });
  });

  it('accepts a valid API key by header or bearer token', async () => {
    process.env.RIVICQ_API_KEYS = 'test-api-key-0123456789';
    expect(externalAuthRequired()).toBe(true);

    await expect(authorizeExternal(request({ 'x-api-key': 'test-api-key-0123456789' }))).resolves.toMatchObject({
      ok: true,
      method: 'api-key',
    });
    await expect(
      authorizeExternal(request({ authorization: 'Bearer test-api-key-0123456789' })),
    ).resolves.toMatchObject({ ok: true, method: 'api-key' });
  });

  it('rejects missing and invalid credentials when auth is configured', async () => {
    process.env.RIVICQ_API_KEYS = 'test-api-key-0123456789';

    await expect(authorizeExternal(request())).resolves.toMatchObject({ ok: false, status: 401, code: 'AUTH_REQUIRED' });
    await expect(
      authorizeExternal(request({ 'x-api-key': 'wrong-api-key-0123456789' })),
    ).resolves.toMatchObject({ ok: false, status: 401, code: 'INVALID_CREDENTIALS' });
  });

  it('can be explicitly disabled for a public demo', async () => {
    process.env.RIVICQ_API_KEYS = 'test-api-key-0123456789';
    process.env.RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL = 'false';
    await expect(authorizeExternal(request())).resolves.toMatchObject({ ok: true, method: 'anonymous' });
    expect(authStatus()).toMatchObject({ required: false, methods: ['api-key'] });
  });
});
