#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { generateKeyPair, presentCredential } from '@rivicq/protocol-core';

const BASE = process.env.ENTERPRISE_BASE_URL ?? 'http://127.0.0.1:3100';
const results = [];
let failed = 0;

function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
  if (!condition) failed += 1;
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? `  [${detail}]` : ''}`);
}

class Client {
  constructor(label = 'owner') {
    this.label = label;
    this.cookies = new Map();
  }
  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  absorb(response) {
    for (const raw of response.headers.getSetCookie?.() ?? []) {
      const [pair, ...attrs] = raw.split(';');
      const [name, ...rest] = pair.split('=');
      const value = rest.join('=');
      const maxAge = attrs.map((a) => a.trim().toLowerCase()).find((a) => a.startsWith('max-age='));
      if (maxAge && Number(maxAge.split('=')[1]) <= 0) this.cookies.delete(name.trim());
      else this.cookies.set(name.trim(), value);
    }
  }
  async call(method, pathname, body, { headers = {}, csrf = true, auth = true } = {}) {
    const finalHeaders = { accept: 'application/json', ...headers };
    if (body !== undefined) finalHeaders['content-type'] = 'application/json';
    const cookie = this.cookieHeader();
    if (cookie && auth) finalHeaders.cookie = cookie;
    if (csrf && auth && method !== 'GET' && this.cookies.has('rq_ent_csrf')) {
      finalHeaders['x-rivicq-csrf'] = this.cookies.get('rq_ent_csrf');
    }
    const response = await fetch(`${BASE}${pathname}`, {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (auth) this.absorb(response);
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, json, text, headers: response.headers };
  }
}

const runId = Date.now().toString(36);
const ownerEmail = `owner+${runId}@example.test`;
const dob = `1990-01-${String((Date.now() % 27) + 1).padStart(2, '0')}`;
const owner = new Client();

const signup = await owner.call('POST', '/api/enterprise/v1/auth/signup', {
  email: ownerEmail,
  password: `Smoke-${runId}-Passw0rd!`,
  name: 'Smoke Owner',
  orgName: `Smoke Org ${runId}`,
});
check('signup returns 201 with user, organization and workspace', signup.status === 201 && Boolean(signup.json?.organization?.id), `status=${signup.status}`);
check('session cookie is HttpOnly and SameSite=Lax', /HttpOnly/i.test(signup.headers.get('set-cookie') ?? '') && /SameSite=Lax/i.test(signup.headers.get('set-cookie') ?? ''));
check('csrf cookie is readable by the console (not HttpOnly)', owner.cookies.has('rq_ent_csrf'));
check('enterprise responses are no-store + noindex', signup.headers.get('cache-control') === 'no-store' && signup.headers.get('x-robots-tag') === 'noindex');

const session = await owner.call('GET', '/api/enterprise/v1/auth/session');
check('session endpoint returns owner role and full permissions', session.status === 200 && session.json?.user?.role === 'owner' && session.json?.permissions?.includes('org.manage'), `status=${session.status}`);

const issuerRes = await owner.call('POST', '/api/enterprise/v1/issuers', { name: 'Smoke Authority' });
check('register issuer returns 201 with secp256k1 key', issuerRes.status === 201 && /^0x0[23][0-9a-f]{64}$/i.test(issuerRes.json?.key?.publicKey ?? ''), `status=${issuerRes.status}`);
const issuer = issuerRes.json?.issuer;
const issuerKey = issuerRes.json?.key;

const policyRes = await owner.call('POST', '/api/enterprise/v1/policies', {
  name: 'Age gate',
  rules: {
    allowedIssuerIds: [issuer?.id],
    allowedSchemas: ['age-eligibility'],
    requiredAttributes: ['age_over_18'],
    requireStatusList: true,
    maxCredentialAgeDays: 30,
  },
});
check('create policy returns draft 201', policyRes.status === 201 && policyRes.json?.policy?.status === 'draft');
const policy = policyRes.json?.policy;
const publish = await owner.call('PATCH', `/api/enterprise/v1/policies/${policy?.id}`, { action: 'publish' });
check('publish policy moves it to published', publish.status === 200 && publish.json?.policy?.status === 'published');

const verifierRes = await owner.call('POST', '/api/enterprise/v1/verifiers', { name: 'Smoke portal', policyId: policy?.id });
check('create verifier binds policy', verifierRes.status === 201 && verifierRes.json?.verifier?.policyId === policy?.id);
const verifier = verifierRes.json?.verifier;

const holder = generateKeyPair();
const issuedRes = await owner.call('POST', '/api/enterprise/v1/credentials', {
  issuerId: issuer?.id,
  holderPublicKey: holder.publicKey,
  schema: 'age-eligibility',
  attributes: [
    { name: 'age_over_18', value: 'true' },
    { name: 'date_of_birth', value: dob },
  ],
});
check('issue credential returns 201, credential, vault and record', issuedRes.status === 201 && Boolean(issuedRes.json?.credential) && Array.isArray(issuedRes.json?.vault) && Boolean(issuedRes.json?.record?.id), `status=${issuedRes.status}`);
check('issue response marks sensitive one-time vault', issuedRes.headers.get('x-rivicq-sensitive') === 'attribute-vault-once');
const issued = issuedRes.json;

const statusListRes = await owner.call('GET', `/api/enterprise/v1/issuers/${issuer?.id}/status-list`);
check('signed status-list token is served with issuer key', statusListRes.status === 200 && Boolean(statusListRes.json?.token) && statusListRes.json?.kid === issuerKey?.kid);

async function verifyFresh(credential, vault) {
  const challenge = await owner.call('POST', '/api/enterprise/v1/challenges', { verifierId: verifier?.id });
  if (challenge.status !== 201) throw new Error(`challenge failed: ${challenge.status} ${challenge.text}`);
  const { nonce, challengeId } = challenge.json;
  const presentation = presentCredential({
    credential,
    vault,
    holderPrivateKey: holder.privateKey,
    disclose: ['age_over_18'],
    nonce,
  });
  const verify = await owner.call('POST', '/api/enterprise/v1/verify', { challengeId, nonce, presentation });
  return { challengeId, nonce, presentation, verify };
}

const first = await verifyFresh(issued.credential, issued.vault);
check('valid presentation verifies (200, valid=true, only age_over_18 disclosed)', first.verify.status === 200 && first.verify.json?.valid === true && JSON.stringify(first.verify.json?.disclosed) === '["age_over_18"]', `status=${first.verify.status} ${first.verify.text.slice(0, 160)}`);
check('verification response never echoes the undisclosed date of birth', !first.verify.text.includes(dob) && !first.verify.text.includes('date_of_birth'));

const replay = await owner.call('POST', '/api/enterprise/v1/verify', {
  challengeId: first.challengeId,
  nonce: first.nonce,
  presentation: first.presentation,
});
check('replaying the same challenge is rejected with 409 CHALLENGE_CONSUMED', replay.status === 409 && replay.json?.error?.code === 'CHALLENGE_CONSUMED', `status=${replay.status}`);

const secondChallenge = await owner.call('POST', '/api/enterprise/v1/challenges', { verifierId: verifier?.id });
const wrongNonce = presentCredential({
  credential: issued.credential,
  vault: issued.vault,
  holderPrivateKey: holder.privateKey,
  disclose: ['age_over_18'],
  nonce: 'wrong-nonce-value-0000000000',
});
const mismatch = await owner.call('POST', '/api/enterprise/v1/verify', {
  challengeId: secondChallenge.json?.challengeId,
  nonce: 'wrong-nonce-value-0000000000',
  presentation: wrongNonce,
});
check('wrong nonce is rejected with 409 NONCE_MISMATCH', mismatch.status === 409 && mismatch.json?.error?.code === 'NONCE_MISMATCH', `status=${mismatch.status}`);

const thirdChallenge = await owner.call('POST', '/api/enterprise/v1/challenges', { verifierId: verifier?.id });
const tampered = presentCredential({
  credential: issued.credential,
  vault: issued.vault,
  holderPrivateKey: holder.privateKey,
  disclose: ['age_over_18'],
  nonce: thirdChallenge.json?.nonce,
});
tampered.disclosed[0].value = 'false';
const tamperedRes = await owner.call('POST', '/api/enterprise/v1/verify', {
  challengeId: thirdChallenge.json?.challengeId,
  nonce: thirdChallenge.json?.nonce,
  presentation: tampered,
});
check('tampered disclosed value does not verify', tamperedRes.status === 200 ? tamperedRes.json?.valid === false : tamperedRes.status === 400 || tamperedRes.status === 422, `status=${tamperedRes.status} ${tamperedRes.text.slice(0, 120)}`);

const csrfFree = await owner.call('POST', '/api/enterprise/v1/issuers', { name: 'No CSRF' }, { csrf: false });
check('mutation without CSRF header is rejected 403 CSRF_FAILED', csrfFree.status === 403 && csrfFree.json?.error?.code === 'CSRF_FAILED', `status=${csrfFree.status}`);

const keyRes = await owner.call('POST', '/api/enterprise/v1/api-keys', { name: 'Scoped reader', role: 'developer', scopes: ['org.read', 'audit.read'] });
check('create API key returns one-time token', keyRes.status === 201 && /^rq_live_/.test(keyRes.json?.token ?? ''), `status=${keyRes.status}`);
const apiToken = keyRes.json?.token;
const apiKeyId = keyRes.json?.key?.id;
const apiClient = new Client('api-key');
const apiOrg = await apiClient.call('GET', '/api/enterprise/v1/org', undefined, { auth: false, headers: { 'x-api-key': apiToken } });
check('API key authenticates scoped org read', apiOrg.status === 200 && Boolean(apiOrg.json?.organization), `status=${apiOrg.status}`);
const apiForbidden = await apiClient.call('POST', '/api/enterprise/v1/issuers', { name: 'should fail' }, { auth: false, headers: { 'x-api-key': apiToken } });
check('scoped API key cannot register issuers (403)', apiForbidden.status === 403, `status=${apiForbidden.status} ${apiForbidden.json?.error?.code}`);
const apiCompliance = await apiClient.call('GET', '/api/enterprise/v1/compliance', undefined, { auth: false, headers: { 'x-api-key': apiToken } });
check('developer API key cannot exceed its role ceiling to read compliance (403)', apiCompliance.status === 403, `status=${apiCompliance.status} ${apiCompliance.json?.error?.code}`);
const auditorKeyRes = await owner.call('POST', '/api/enterprise/v1/api-keys', { name: 'Compliance reader', role: 'auditor', scopes: ['audit.read'], expiresInDays: 30 });
check('create auditor compliance API key returns one-time token', auditorKeyRes.status === 201 && /^rq_live_/.test(auditorKeyRes.json?.token ?? ''), `status=${auditorKeyRes.status}`);
const auditorKeyId = auditorKeyRes.json?.key?.id;
const auditorKeyClient = new Client('auditor-key');
const auditorCompliance = await auditorKeyClient.call('GET', '/api/enterprise/v1/compliance', undefined, { auth: false, headers: { 'x-api-key': auditorKeyRes.json?.token } });
check('audit.read-scoped auditor API key can read the compliance report', auditorCompliance.status === 200 && auditorCompliance.json?.controls?.length === 13, `status=${auditorCompliance.status}`);
await owner.call('DELETE', `/api/enterprise/v1/api-keys/${auditorKeyId}`);
const auditorKeyRevoked = await auditorKeyClient.call('GET', '/api/enterprise/v1/compliance', undefined, { auth: false, headers: { 'x-api-key': auditorKeyRes.json?.token } });
check('revoked auditor API key cannot read the compliance report (401)', auditorKeyRevoked.status === 401, `status=${auditorKeyRevoked.status}`);
await owner.call('DELETE', `/api/enterprise/v1/api-keys/${apiKeyId}`);
const apiRevoked = await apiClient.call('GET', '/api/enterprise/v1/org', undefined, { auth: false, headers: { 'x-api-key': apiToken } });
check('revoked API key is rejected 401', apiRevoked.status === 401, `status=${apiRevoked.status}`);

const revoke = await owner.call('DELETE', `/api/enterprise/v1/credentials/${issued.record?.id}`);
check('revocation returns revoked credential', revoke.status === 200 && revoke.json?.credential?.status === 'revoked', `status=${revoke.status}`);
const afterRevoke = await verifyFresh(issued.credential, issued.vault);
check('revoked credential no longer verifies', afterRevoke.verify.status === 200 && afterRevoke.verify.json?.valid === false, `status=${afterRevoke.verify.status} ${afterRevoke.verify.text.slice(0, 200)}`);

const audit = await owner.call('GET', '/api/enterprise/v1/audit?limit=100');
const actions = (audit.json?.events ?? []).map((event) => event.action);
check('audit log contains issue, verify, replay rejection, revoke and api-key lifecycle', ['credential.issued', 'verification.completed', 'verification.replay_rejected', 'credential.revoked', 'apikey.created', 'apikey.revoked'].every((a) => actions.includes(a)), `actions=${[...new Set(actions)].join(',')}`);
check('audit log never stores holder attribute values, vault contents or holder key material', !audit.text.includes(dob) && !audit.text.includes('date_of_birth') && !audit.text.includes('holderPrivateKey') && !audit.json?.events?.some((event) => JSON.stringify(event.metadata ?? {}).includes('"value"')));

const compliance = await owner.call('GET', '/api/enterprise/v1/compliance');
const complianceControls = compliance.json?.controls ?? [];
const complianceById = Object.fromEntries(complianceControls.map((entry) => [entry.id, entry]));
check(
  'compliance report returns a self-assessed inventory-backed report with framework rollups',
  compliance.status === 200 &&
    compliance.json?.assurance === 'self-assessment' &&
    compliance.json?.scope?.frameworks?.length === 6 &&
    compliance.json?.frameworks?.length === 6 &&
    complianceControls.length === 13 &&
    compliance.json?.summary?.overall === 'gaps_identified' &&
    typeof compliance.json?.disclaimer === 'string' &&
    compliance.json?.inventory?.revokedCredentials === 1 &&
    compliance.json?.inventory?.activeCredentials === 0 &&
    compliance.json?.control_total === undefined,
  `status=${compliance.status} controls=${complianceControls.length} overall=${compliance.json?.summary?.overall}`,
);
check(
  'compliance evidence reflects real revocation outcomes and honest control statuses',
  complianceById['PRV-01']?.status === 'met' &&
    complianceById['PRV-02']?.status === 'met' &&
    complianceById['CRY-02']?.status === 'met' &&
    complianceById['AUD-01']?.status === 'met' &&
    complianceById['CRY-01']?.status === 'not_met' &&
    complianceById['GOV-01']?.status === 'met' &&
    complianceById['RES-01']?.evidence?.persistence === 'sqlite' &&
    (compliance.json?.verification?.rejectedByReason?.credential_revoked ?? 0) >= 1 &&
    (compliance.json?.verification?.accepted ?? 0) >= 1 &&
    (compliance.json?.verification?.replayRejected ?? 0) >= 1,
  `rejectedByReason=${JSON.stringify(compliance.json?.verification?.rejectedByReason)} statuses=${complianceControls.map((entry) => `${entry.id}:${entry.status}`).join(',')}`,
);
check(
  'compliance report never leaks owner emails, disclosed attributes or holder key material',
  !compliance.text.includes(ownerEmail) &&
    !compliance.text.includes(dob) &&
    !compliance.text.includes('date_of_birth') &&
    !compliance.text.includes(holder.privateKey) &&
    !compliance.text.includes(holder.publicKey) &&
    !compliance.text.includes(apiToken),
);
const gdprOnly = await owner.call('GET', '/api/enterprise/v1/compliance?framework=GDPR');
check(
  'compliance report filters controls by framework (GDPR)',
  gdprOnly.status === 200 &&
    gdprOnly.json?.scope?.frameworks?.length === 1 &&
    gdprOnly.json?.scope?.frameworks?.[0] === 'GDPR' &&
    gdprOnly.json?.frameworks?.length === 1 &&
    gdprOnly.json?.controls?.map((entry) => entry.id).join(',') === 'ACC-02,CRY-01,PRV-01,PRV-02,PRV-03' &&
    gdprOnly.json?.controls?.every((entry) => entry.frameworks.every((reference) => reference.framework === 'GDPR')),
  `status=${gdprOnly.status} controls=${gdprOnly.json?.controls?.map((entry) => entry.id).join(',')}`,
);
const aliasOnly = await owner.call('GET', '/api/enterprise/v1/compliance?framework=ISO27001&framework=gdpr');
check(
  'compliance report normalizes framework aliases and comma-separated values',
  aliasOnly.status === 200 && aliasOnly.json?.scope?.frameworks?.join(',') === 'GDPR,ISO-27001',
  `status=${aliasOnly.status} scope=${aliasOnly.json?.scope?.frameworks?.join(',')}`,
);
const unknownFramework = await owner.call('GET', '/api/enterprise/v1/compliance?framework=PCI-DSS');
check(
  'unknown compliance framework is rejected with 422 UNKNOWN_FRAMEWORK',
  unknownFramework.status === 422 && unknownFramework.json?.error?.code === 'UNKNOWN_FRAMEWORK',
  `status=${unknownFramework.status} ${unknownFramework.json?.error?.code}`,
);
const anonCompliance = await new Client('anon').call('GET', '/api/enterprise/v1/compliance');
check('compliance report requires authentication (401)', anonCompliance.status === 401, `status=${anonCompliance.status}`);
const methodCompliance = await owner.call('POST', '/api/enterprise/v1/compliance', {});
check('compliance endpoint rejects unsupported methods (405)', methodCompliance.status === 405, `status=${methodCompliance.status}`);

const login = await new Client('login').call('POST', '/api/enterprise/v1/auth/login', { email: ownerEmail, password: `Smoke-${runId}-Passw0rd!` });
check('login works without an org slug for single-org membership', login.status === 200 && Boolean(login.json?.organization?.id), `status=${login.status}`);
const badLogin = await new Client('bad').call('POST', '/api/enterprise/v1/auth/login', { email: ownerEmail, password: 'wrong-password-123' });
check('wrong password returns 401 with generic code', badLogin.status === 401, `status=${badLogin.status}`);

const logout = await owner.call('POST', '/api/enterprise/v1/auth/logout', {});
check('logout clears cookies', logout.status === 200 && !owner.cookies.has('rq_ent_session'));
const afterLogout = await owner.call('GET', '/api/enterprise/v1/auth/session');
check('session is invalid after logout', afterLogout.status === 401, `status=${afterLogout.status}`);

const dbPath = process.env.ENTERPRISE_DB_INSPECT;
if (dbPath) {
  try {
    const raw = await readFile(dbPath);
    const needle = Buffer.from(dob, 'utf8');
    check('persisted database does not contain the issuer-held attribute values or holder key material', !raw.includes(needle) && !raw.includes(Buffer.from('age_over_18', 'utf8')) && !raw.includes(Buffer.from(holder.privateKey, 'utf8')) && !raw.includes(Buffer.from(apiToken, 'utf8')));
  } catch (error) {
    check('persisted database inspection', false, error instanceof Error ? error.message : 'unreadable');
  }
}

console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed === 0 ? 0 : 1);
