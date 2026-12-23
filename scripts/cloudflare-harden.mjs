#!/usr/bin/env node
const API = 'https://api.cloudflare.com/client/v4';
const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
const apply = process.argv.includes('--apply');

const desired = {
  ssl: 'strict',
  min_tls_version: '1.2',
  tls_1_3: 'on',
  always_use_https: 'on',
  automatic_https_rewrites: 'on',
  opportunistic_encryption: 'on',
  security_level: 'high',
  browser_check: 'on',
  '0rtt': 'off',
  security_header: {
    strict_transport_security: {
      enabled: true,
      max_age: 63072000,
      include_subdomains: true,
      preload: true,
      nosniff: true,
    },
  },
};

const wafChecklist = [
  'Enable the Cloudflare OWASP Core Ruleset (paranoia 1-2, anomaly threshold 20-40).',
  'Rate limit /api/v1/* to 120 requests/minute per IP, action block for 60s.',
  'Rate limit /api/v1/standards/eidas/validate to 10 requests/minute per IP.',
  'Rate limit /api/v1/web3/ton/account to 30 requests/minute per IP.',
  'Rate limit /api/enterprise/v1/auth/* to 20 requests/minute per IP and /api/enterprise/v1/* to 240 requests/minute per IP.',
  'Challenge or block automated signup on /api/enterprise/v1/auth/signup if self-service signup is enabled; prefer invitations.',
  'Bypass cache for /api/* and enable immutable caching for /_next/static/*.',
  'Enable Bot Fight Mode/Super Bot Fight Mode for HTML paths only.',
  'Enable Cloudflare Access service tokens for staging.protocol.rivicq.com.',
  'Enable Logpush to the SIEM and alert on 401/403/429 spikes and WAF blocks.',
  'Optional Enterprise: API Shield schema validation, mTLS and JWT validation.',
];

if (!apply) {
  console.log(JSON.stringify({ mode: 'dry-run', desiredZoneSettings: desired, wafChecklist }, null, 2));
  process.exit(0);
}

if (!token || !zoneId) {
  console.error('CLOUDFLARE_API_TOKEN and CLOUDFLARE_ZONE_ID are required with --apply.');
  process.exit(2);
}

async function api(path, init = {}) {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const body = await response.json();
  if (!response.ok || !body.success) {
    const messages = body.errors?.map((error) => `${error.code}: ${error.message}`).join('; ') ?? response.statusText;
    throw new Error(`Cloudflare API ${path} failed: ${messages}`);
  }
  return body.result;
}

const settings = await api(`/zones/${zoneId}/settings`);
const current = new Map(settings.map((setting) => [setting.id, setting.value]));
const changed = [];
const skipped = [];
for (const [id, value] of Object.entries(desired)) {
  if (JSON.stringify(current.get(id)) === JSON.stringify(value)) continue;
  try {
    await api(`/zones/${zoneId}/settings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ value }),
    });
    changed.push(id);
  } catch (error) {
    skipped.push({ id, reason: error instanceof Error ? error.message : 'Unknown error' });
  }
}
console.log(JSON.stringify({ mode: 'apply', zoneId, changed, skipped, wafChecklist }, null, 2));
if (skipped.length > 0) process.exitCode = 1;
