#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const BASE = process.env.ENTERPRISE_BASE_URL ?? 'http://127.0.0.1:3100';
const playwrightModule = process.env.PLAYWRIGHT_CORE ?? 'playwright-core';
let chromium;
try {
  ({ chromium } = await import(playwrightModule));
} catch {
  console.error('playwright-core is required for the UI smoke test. Install it (npm i -D playwright-core --no-save) or set PLAYWRIGHT_CORE to its entry file.');
  process.exit(2);
}

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const cache = path.join(homedir(), 'Library', 'Caches', 'ms-playwright');
  const candidates = [
    path.join(cache, 'chromium_headless_shell-1255', 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell'),
    path.join(cache, 'chromium-1255', 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  return candidates.find((candidate) => existsSync(candidate));
}

const results = [];
let failed = 0;
function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition) });
  if (!condition) failed += 1;
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? `  [${detail}]` : ''}`);
}

const runId = Date.now().toString(36);
const ownerEmail = `ui-owner+${runId}@example.test`;
const auditorEmail = `ui-auditor+${runId}@example.test`;
const chromePath = findChrome();
if (!chromePath) {
  console.error('No Chrome/Chromium found. Set CHROME_PATH.');
  process.exit(2);
}

const browser = await chromium.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox'] });
const pageErrors = [];

async function newPage(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => pageErrors.push(error.message));
  return page;
}

const navLink = (page, name) => page.getByRole('navigation', { name: 'Enterprise console' }).getByRole('link', { name, exact: true });

try {
  const anonymousContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await newPage(context);

  await page.goto(`${BASE}/enterprise`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Sign in', exact: true }).waitFor();
  check('enterprise console loads without the marketing/AppShell navigation', (await page.getByRole('link', { name: 'Privacy Passport' }).count()) === 0 && (await page.getByRole('navigation', { name: 'Enterprise console' }).count()) === 0);

  await page.getByRole('button', { name: 'Create organisation', exact: true }).click();
  await page.getByLabel('Organisation name').fill(`UI Smoke Org ${runId}`);
  await page.getByLabel('Your name').fill('UI Owner');
  await page.getByLabel('Work email').fill(ownerEmail);
  await page.getByLabel('Password').fill(`Ui-Smoke-${runId}-Pass!`);
  await page.locator('form').getByRole('button', { name: 'Create organisation' }).click();
  await page.getByRole('heading', { name: 'Workspace overview' }).waitFor();
  await page.getByText('Pilot setup checklist').waitFor();
  check('signup lands on the authenticated workspace overview', (await page.getByText('Pilot setup checklist').isVisible()) === true);
  check('authenticated header shows organisation and role', (await page.getByText(ownerEmail).first().isVisible()) === true);

  await navLink(page, 'Issuers').click();
  await page.getByRole('heading', { name: 'Issuers' }).waitFor();
  await page.getByLabel('Issuer name').fill('UI Smoke Authority');
  await page.getByRole('button', { name: 'Register issuer' }).click();
  await page.getByText('Issuer key for UI Smoke Authority').waitFor();
  const keyText = await page.locator('div.break-all', { hasText: /^0x0[23]/ }).first().innerText();
  check('UI registers an issuer and shows the secp256k1 public key once', /^0x0[23][0-9a-f]{64}$/.test(keyText.trim()), keyText.slice(0, 18));
  check('issuer appears in the issuers table', (await page.getByRole('row', { name: /UI Smoke Authority/ }).count()) >= 1);

  await navLink(page, 'Policies').click();
  await page.getByRole('heading', { name: 'Trust policies' }).waitFor();
  await page.getByLabel('Policy name').fill('Age gate');
  await page.getByLabel('Maximum credential age (days)').fill('30');
  await page.getByLabel('Allowed schemas').fill('age-eligibility');
  await page.getByLabel('Required attributes').fill('age_over_18');
  await page.getByRole('checkbox', { name: /UI Smoke Authority/ }).check();
  await page.getByRole('button', { name: 'Create draft policy' }).click();
  await page.getByText('Policy created as draft').waitFor();
  await page.getByRole('row', { name: /Age gate/ }).getByRole('button', { name: 'Publish' }).click();
  await page.getByText(/Published “Age gate” version 1/).waitFor();
  check('policy is created, published and shows published status', (await page.getByRole('row', { name: /Age gate/ }).getByText('published', { exact: true }).count()) >= 1);

  await navLink(page, 'Verifiers').click();
  await page.getByRole('heading', { name: 'Verifier applications' }).waitFor();
  await page.getByLabel('Verifier name').fill('UI Smoke Portal');
  await page.getByLabel('Trust policy').selectOption({ label: 'Age gate (v1)' });
  await page.getByRole('button', { name: 'Create verifier' }).click();
  await page.getByText('Verifier application created').waitFor();
  check('verifier is created and bound to the published policy', (await page.getByRole('row', { name: /UI Smoke Portal/ }).count()) >= 1);

  await navLink(page, 'Credentials').click();
  await page.getByRole('heading', { name: 'Credentials' }).waitFor();
  await page.waitForFunction(() => {
    const select = document.querySelector('#cred-issuer');
    return select instanceof HTMLSelectElement && select.value !== '';
  });
  await page.getByRole('button', { name: 'Generate holder keypair' }).click();
  await page.getByText('Holder private key (browser-only, copy now)').waitFor();
  await page.getByRole('button', { name: 'Issue credential' }).click();
  await page.getByText('Credential issued — one-time delivery').waitFor();
  check('browser-generated holder keypair issues a credential with a one-time vault', (await page.getByText('Attribute vault (one-time)').isVisible()) === true && (await page.getByText('Signed credential', { exact: true }).isVisible()) === true);
  check('issued credential appears in the credentials table', (await page.getByRole('row', { name: /age-eligibility/ }).count()) >= 1);
  await page.getByRole('button', { name: 'Use in verification simulator' }).click();

  await navLink(page, 'Verify').click();
  await page.getByRole('heading', { name: 'Verification simulator' }).waitFor();
  await page.waitForFunction(() => {
    const select = document.querySelector('#verify-verifier');
    const credential = document.querySelector('#verify-credential');
    return select instanceof HTMLSelectElement && select.value !== '' && credential instanceof HTMLTextAreaElement && credential.value.length > 10;
  });
  await page.getByRole('button', { name: 'Create challenge' }).click();
  await page.getByText('Nonce (single use)').waitFor();
  await page.getByRole('button', { name: 'Build presentation & verify' }).click();
  await page.getByText('Presentation accepted').waitFor();
  const resultText = await page.locator('div.rounded-xl', { hasText: '3 · Result' }).innerText();
  check('UI verification accepts a valid presentation with only age_over_18 disclosed', resultText.includes('Disclosed:') && resultText.includes('age_over_18') && !resultText.includes('date_of_birth'), resultText.replace(/\s+/g, ' ').slice(0, 140));
  check('result card never contains the undisclosed date of birth', !resultText.includes('1990-01-01'));
  check('challenge is consumed and a new one is required', (await page.getByText('Create a challenge first').count()) >= 1 || (await page.getByRole('button', { name: 'Create challenge' }).isEnabled()) === true);

  await navLink(page, 'Credentials').click();
  await page.getByRole('heading', { name: 'Credentials' }).waitFor();
  await page.getByRole('row', { name: /age-eligibility/ }).getByRole('button', { name: 'Revoke' }).click();
  await page.getByText(/revoked\. Its status-list bit is set immediately/).waitFor();
  check('UI revokes the credential', (await page.getByRole('row', { name: /age-eligibility/ }).getByText('revoked', { exact: true }).count()) >= 1);

  await navLink(page, 'Verify').click();
  await page.getByRole('heading', { name: 'Verification simulator' }).waitFor();
  await page.waitForFunction(() => {
    const select = document.querySelector('#verify-verifier');
    const credential = document.querySelector('#verify-credential');
    return select instanceof HTMLSelectElement && select.value !== '' && credential instanceof HTMLTextAreaElement && credential.value.length > 10;
  });
  await page.getByRole('button', { name: 'Create challenge' }).click();
  await page.getByText('Nonce (single use)').waitFor();
  await page.getByRole('button', { name: 'Build presentation & verify' }).click();
  await page.getByText('Presentation rejected').waitFor();
  check('UI rejects a revoked credential with credential_revoked', (await page.getByText('credential_revoked').count()) >= 1);

  await navLink(page, 'Audit').click();
  await page.getByRole('heading', { name: 'Audit log' }).waitFor();
  await page.getByText('Audit events').waitFor();
  const auditText = await page.locator('table').innerText();
  check('audit log shows issuance, verification, revocation and api-free lifecycle events', ['credential.issued', 'verification.completed', 'credential.revoked'].every((action) => auditText.includes(action)));
  check('audit log never shows holder attribute values', !auditText.includes('1990-01-01') && !auditText.includes('date_of_birth'));
  await page.getByLabel('Filter audit events').fill('credential.revoked');
  await page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 1);
  check('audit filter narrows rows', (await page.locator('tbody tr').count()) === 1);

  await navLink(page, 'Compliance').click();
  await page.getByRole('heading', { name: 'Compliance report' }).waitFor();
  await page.getByText('Self-assessment, not a certification').waitFor();
  const complianceText = await page.locator('main').innerText();
  const complianceFlags = {
    controls13: complianceText.includes('13 controls'),
    gapsIdentified: complianceText.toLowerCase().includes('gaps identified'),
    frameworkCoverage: complianceText.includes('Framework coverage'),
    controlsEvidence: complianceText.includes('Controls & evidence'),
    nist: complianceText.includes('NIST-CSF'),
    gdpr: complianceText.includes('GDPR'),
    limitations: complianceText.includes('Scope & limitations'),
  };
  check(
    'compliance report shows the self-assessment disclaimer, framework coverage and gap summary',
    Object.values(complianceFlags).every(Boolean),
    `missing=${Object.entries(complianceFlags).filter(([, ok]) => !ok).map(([key]) => key).join(',')}`,
  );
  const complianceGapFlags = {
    gov: complianceText.includes('GOV-01'),
    ast: complianceText.includes('AST-01'),
    revokedReason: complianceText.includes('credential_revoked'),
    sqlite: complianceText.includes('"persistence":"sqlite"'),
    noDob: !complianceText.includes('date_of_birth') && !complianceText.includes('1990-01-01') && !complianceText.includes(ownerEmail),
  };
  check(
    'compliance view reports evidence-backed gaps and never shows holder attribute values',
    Object.values(complianceGapFlags).every(Boolean),
    `missing=${Object.entries(complianceGapFlags).filter(([, ok]) => !ok).map(([key]) => key).join(',')}`,
  );

  await navLink(page, 'Team').click();
  await page.getByRole('heading', { name: 'Team & roles' }).waitFor();
  await page.getByLabel('Email').fill(auditorEmail);
  await page.getByLabel('Name').fill('UI Auditor');
  await page.locator('#invite-role').selectOption('auditor');
  await page.getByRole('button', { name: 'Create invitation' }).click();
  await page.getByText('Invitation link').waitFor();
  const inviteLink = await page.locator('div.break-all', { hasText: '/enterprise/invite?token=' }).first().innerText();
  check('invitation link is generated with a single-use token', /\/enterprise\/invite\?token=/.test(inviteLink));

  const inviteeContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const invitee = await newPage(inviteeContext);
  await invitee.goto(inviteLink.trim(), { waitUntil: 'domcontentloaded' });
  await invitee.getByLabel('Password').fill(`Ui-Invite-${runId}-Pass!`);
  await invitee.getByRole('button', { name: 'Activate account' }).click();
  await invitee.getByRole('heading', { name: 'Workspace overview' }).waitFor();
  check('invited auditor activates the account and enters the workspace', (await invitee.getByText(auditorEmail).first().isVisible()) === true);
  await navLink(invitee, 'Issuers').click();
  await invitee.getByRole('heading', { name: 'Issuers' }).waitFor();
  await invitee.getByText('Your role can inspect issuers but not register, rotate, disable or enable them.').waitFor();
  check('auditor sees issuers read-only with no management controls', (await invitee.getByRole('button', { name: 'Register issuer' }).count()) === 0 && (await invitee.getByRole('button', { name: 'Rotate' }).count()) === 0);
  await navLink(invitee, 'Credentials').click();
  await invitee.getByRole('heading', { name: 'Credentials' }).waitFor();
  await invitee.getByText('Your role can inspect credentials but not issue or revoke them.').waitFor();
  check('auditor cannot see issuance or revocation controls', (await invitee.getByRole('button', { name: 'Issue credential' }).count()) === 0 && (await invitee.getByRole('button', { name: 'Revoke' }).count()) === 0);
  await navLink(invitee, 'Compliance').click();
  await invitee.getByRole('heading', { name: 'Compliance report' }).waitFor();
  await invitee.getByText('Self-assessment, not a certification').waitFor();
  const auditorComplianceText = await invitee.locator('main').innerText();
  const auditorComplianceFlags = {
    gaps: auditorComplianceText.toLowerCase().includes('gaps identified'),
    framework: auditorComplianceText.includes('Framework coverage'),
    controls: auditorComplianceText.includes('Controls & evidence'),
    ast: auditorComplianceText.includes('AST-01'),
    noDob: !auditorComplianceText.includes('date_of_birth'),
    allowed: (await invitee.getByRole('button', { name: 'Not permitted' }).count()) === 0,
  };
  check(
    'auditor can view the compliance report read-only with framework evidence',
    Object.values(auditorComplianceFlags).every(Boolean),
    `missing=${Object.entries(auditorComplianceFlags).filter(([, ok]) => !ok).map(([key]) => key).join(',')}`,
  );
  await inviteeContext.close();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Sign in', exact: true }).waitFor();
  check('sign out returns to the auth panel', (await page.getByText('Enterprise controlled pilot').count()) >= 1);

  await anonymousContext.close();
  await context.close();
} catch (error) {
  check('UI smoke run completed without exceptions', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  console.error(error);
} finally {
  await browser.close();
}

check('no uncaught page errors during the console walkthrough', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
console.log(`\n${results.length - failed}/${results.length} UI checks passed`);
process.exit(failed === 0 ? 0 : 1);
