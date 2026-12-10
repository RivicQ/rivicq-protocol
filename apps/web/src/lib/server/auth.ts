import { createHash, timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import { logger } from './logger';

const DISCOVERY_TIMEOUT_MS = 5_000;
const DISCOVERY_MAX_BYTES = 64 * 1024;
const JWKS_CACHE_MS = 10 * 60_000;

export interface OidcConfig {
  issuer: string;
  audience: string;
  jwksUrl?: string;
  requiredScope?: string;
}

export interface AuthStatus {
  required: boolean;
  methods: Array<'api-key' | 'oidc'>;
  oidcIssuer?: string;
  oidcRequiredScope?: string;
}

interface JwksCacheEntry {
  keySet: JWTVerifyGetKey;
  expiresAt: number;
}

const jwksCache = new Map<string, JwksCacheEntry>();

function configuredApiKeys(): string[] {
  return (process.env.RIVICQ_API_KEYS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length >= 16);
}

function httpsUrl(value: string, name: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be an absolute URL.`);
  }
  if (url.protocol !== 'https:') throw new Error(`${name} must use https.`);
  return url.toString().replace(/\/+$/, '');
}

export function oidcConfig(): OidcConfig | null {
  const issuer = process.env.RIVICQ_OIDC_ISSUER?.trim();
  const audience = process.env.RIVICQ_OIDC_AUDIENCE?.trim();
  if (!issuer && !audience) return null;
  if (!issuer || !audience) {
    throw new Error('RIVICQ_OIDC_ISSUER and RIVICQ_OIDC_AUDIENCE must be set together.');
  }
  const jwksUrl = process.env.RIVICQ_OIDC_JWKS_URL?.trim();
  const requiredScope = process.env.RIVICQ_OIDC_REQUIRED_SCOPE?.trim();
  return {
    issuer: httpsUrl(issuer, 'RIVICQ_OIDC_ISSUER'),
    audience,
    ...(jwksUrl ? { jwksUrl: httpsUrl(jwksUrl, 'RIVICQ_OIDC_JWKS_URL') } : {}),
    ...(requiredScope ? { requiredScope } : {}),
  };
}

function authConfigured(): boolean {
  if (configuredApiKeys().length > 0) return true;
  try {
    return oidcConfig() !== null;
  } catch {
    return true;
  }
}

export function externalAuthRequired(): boolean {
  const raw = process.env.RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL?.trim().toLowerCase();
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return authConfigured();
}

export function authStatus(): AuthStatus {
  const methods: Array<'api-key' | 'oidc'> = [];
  if (configuredApiKeys().length > 0) methods.push('api-key');
  let oidc: OidcConfig | null = null;
  try {
    oidc = oidcConfig();
    if (oidc) methods.push('oidc');
  } catch {
    methods.push('oidc');
  }
  return {
    required: externalAuthRequired(),
    methods,
    ...(oidc ? { oidcIssuer: oidc.issuer, ...(oidc.requiredScope ? { oidcRequiredScope: oidc.requiredScope } : {}) } : {}),
  };
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

function apiKeyMatches(candidate: string): boolean {
  const presented = digest(candidate);
  let matched = false;
  for (const configured of configuredApiKeys()) {
    if (timingSafeEqual(presented, digest(configured))) matched = true;
  }
  return matched;
}

async function discoverJwks(issuer: string): Promise<string> {
  const url = new URL(`${issuer.replace(/\/+$/, '')}/.well-known/openid-configuration`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DISCOVERY_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`OIDC discovery returned ${response.status}.`);
    const text = await response.text();
    if (text.length > DISCOVERY_MAX_BYTES) throw new Error('OIDC discovery response is too large.');
    const document = JSON.parse(text) as { jwks_uri?: unknown };
    if (typeof document.jwks_uri !== 'string') throw new Error('OIDC discovery document has no jwks_uri.');
    return httpsUrl(document.jwks_uri, 'OIDC jwks_uri');
  } finally {
    clearTimeout(timer);
  }
}

async function jwksFor(config: OidcConfig): Promise<JWTVerifyGetKey> {
  const cacheKey = config.jwksUrl ?? config.issuer;
  const cached = jwksCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.keySet;
  const jwksUrl = config.jwksUrl ?? (await discoverJwks(config.issuer));
  const keySet = createRemoteJWKSet(new URL(jwksUrl), {
    cooldownDuration: 30_000,
    cacheMaxAge: JWKS_CACHE_MS,
  });
  jwksCache.set(cacheKey, { keySet, expiresAt: Date.now() + JWKS_CACHE_MS });
  return keySet;
}

function tokenFromRequest(request: Request): { token: string; source: 'header' | 'api-key' } | null {
  const apiKey = request.headers.get('x-api-key')?.trim();
  if (apiKey) return { token: apiKey, source: 'api-key' };
  const authorization = request.headers.get('authorization')?.trim();
  if (!authorization) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match?.[1]) return null;
  return { token: match[1].trim(), source: 'header' };
}

export type AuthDecision =
  | { ok: true; method: 'anonymous' | 'api-key' | 'oidc'; subject?: string }
  | { ok: false; status: 401 | 403 | 503; code: string; message: string };

export async function authorizeExternal(request: Request): Promise<AuthDecision> {
  if (!externalAuthRequired()) return { ok: true, method: 'anonymous' };
  if (!authConfigured()) {
    return {
      ok: false,
      status: 503,
      code: 'AUTH_NOT_CONFIGURED',
      message: 'External-route authentication is required but no API keys or OIDC issuer are configured.',
    };
  }

  const credential = tokenFromRequest(request);
  if (!credential) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      message: 'This endpoint requires an API key or an OIDC bearer token.',
    };
  }

  if (credential.source === 'api-key' || !credential.token.includes('.')) {
    if (apiKeyMatches(credential.token)) return { ok: true, method: 'api-key' };
    return { ok: false, status: 401, code: 'INVALID_CREDENTIALS', message: 'The supplied API key is not valid.' };
  }

  if (apiKeyMatches(credential.token)) return { ok: true, method: 'api-key' };

  let config: OidcConfig | null;
  try {
    config = oidcConfig();
  } catch {
    return {
      ok: false,
      status: 503,
      code: 'AUTH_NOT_CONFIGURED',
      message: 'OIDC authentication is enabled but misconfigured.',
    };
  }
  if (!config) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'The supplied credential is not a valid API key, and OIDC is not configured.',
    };
  }

  try {
    const keySet = await jwksFor(config);
    const { payload } = await jwtVerify(credential.token, keySet, {
      issuer: config.issuer,
      audience: config.audience,
      algorithms: ['RS256', 'PS256', 'ES256', 'EdDSA'],
      clockTolerance: 5,
    });
    if (config.requiredScope && !scopeIncludes(payload, config.requiredScope)) {
      return {
        ok: false,
        status: 403,
        code: 'INSUFFICIENT_SCOPE',
        message: `The OIDC token must include the ${config.requiredScope} scope.`,
      };
    }
    return { ok: true, method: 'oidc', ...(payload.sub ? { subject: payload.sub } : {}) };
  } catch (error) {
    logger.warn({
      event: 'oidc_validation_failed',
      message: error instanceof Error ? error.name : 'UnknownError',
    });
    return { ok: false, status: 401, code: 'INVALID_CREDENTIALS', message: 'The OIDC bearer token is not valid.' };
  }
}

function scopeIncludes(payload: JWTPayload, required: string): boolean {
  const scope = payload.scope;
  if (typeof scope === 'string') return scope.split(/\s+/).includes(required);
  const scp = payload.scp;
  if (Array.isArray(scp)) return scp.includes(required);
  if (typeof scp === 'string') return scp.split(/\s+/).includes(required);
  return false;
}
