# RivicQ Enterprise Platform — Final Report

**Date:** 2026-12-23 (final pass; initial delivery 2026-12-22)
**Repository:** `/Users/re1/rivicq-protocol` · branch `feat/v0.2-controlled-pilot` · base commit `3b0eb06`
**Scope:** Turn the controlled-pilot protocol platform into a commercial enterprise privacy-preserving verification platform (control plane, console, selective-disclosure verification API, docs, licensing, pricing, benchmarks, operational runbooks) while keeping the MIT core intact. **Final pass (2026-12-23):** added the evidence-backed protocol compliance report integration (API + console + tests + docs) and completed the pending commit/push and verification steps.
**Status vocabulary:** `PASS` (implemented and verified here) · `PARTIAL` (implemented with documented gaps) · `FAIL` (broken/blocking defect) · `NOT TESTED` (no run performed) · `BLOCKED` (cannot be done in this environment) · `PLANNED` (not implemented).

---

## 1. Executive summary

RivicQ now has a working **enterprise control plane** (`@rivicq/enterprise`), a **26-route authenticated enterprise API** (`/api/enterprise/v1/*`), and a **19-file enterprise console** (`/enterprise`) covering signup/login, issuers and sealed keys, status lists, policies, verifiers, credential issuance, selective-disclosure verification, audit, **an evidence-backed self-assessment compliance report**, API keys, team/RBAC, quotas and settings. The MIT core, SDK, public `/api/v1` routes, crypto formats and existing docs are unchanged at the protocol layer; the public product site gained a redesigned home page, marketing navigation/footer, a legal Imprint draft and a proposed `/pricing` page.

**Verified in this environment (local production build + tests):**

| Layer | Evidence | Result |
| --- | --- | --- |
| Protocol core tests | `npm run test:all` → `packages/core` | **PASS** — 50/50 tests |
| Enterprise package tests | `npm run test:all` → `enterprise` | **PASS** — 35/35 tests (5 files, incl. 7 compliance tests) |
| Web app tests | `npm run test:all` → `apps/web` | **PASS** — 21/21 tests |
| Typecheck / lint / build | `npm run typecheck`, `npm run lint`, `npm run build` | **PASS** |
| Enterprise API HTTP smoke | `scripts/enterprise-smoke.mjs` against `next start` production build | **PASS** — 43/43 checks |
| Enterprise console browser smoke | `scripts/enterprise-ui-smoke.mjs` in headless Chromium | **PASS** — 26/26 checks, 0 page errors |
| Static docs site | `node scripts/build-github-pages.mjs` | **PASS** — 27 docs, landing, about, 404, 2 diagrams |
| Benchmarks | `bench:core`, `bench:browser`, `bench:enterprise` | **PASS** — reports regenerated |
| Cloudflare staging/production deployment | live Workers + D1 deploy | **BLOCKED** — no Cloudflare credentials/account access |
| Live D1 data path | only fake-D1-backed-by-SQLite adapter test | **NOT TESTED** against real D1 |
| Independent security audit | — | **NOT TESTED / PLANNED** (none exists) |

**Verdict:** suitable for **local/staging evaluation and paid pilot design**, with the approval gates in `docs/ENTERPRISE_DEPLOYMENT.md` and `project/DEPLOYMENT_RUNBOOK.md`. **Not approved for production or real identity data** until the blocked deployment, independent review and key-management items are resolved. No customer, LOI, revenue or audit claim is made.

---

## 2. What was delivered

### 2.1 Enterprise package (`enterprise/`, `@rivicq/enterprise`, source-available)

- **Domain service** (`service.ts`): organisations, users, sessions, invites, RBAC roles/permissions, projects, issuers and key rotation, signed status-list tokens, trust policies with publish lifecycle, verifiers, credential issuance with attribute-vault return-once, single-use challenge creation, selective-disclosure verification, credential revocation, audit log, API keys, daily quotas and usage.
- **RBAC** (`rbac.ts`): roles `owner`, `admin`, `security_admin`, `issuer_admin`, `verifier_admin`, `developer`, `auditor`; 25 permissions; role ceiling and API-key scope intersection.
- **Cryptography** (`crypto.ts`): PBKDF2-SHA256 (310,000 iterations) passwords, HMAC session tokens, SHA-256 API-key/invite hashing, AES-256-GCM sealed issuer keys with HKDF-derived per-key context, constant-time compares, random tokens and status indexes.
- **Persistence** (`db.ts`, `store.ts`): driver abstraction with SQLite (`node:sqlite`, WAL) and Cloudflare D1 adapter, idempotent `ensureSchema`, parameterised SQL, atomic single-use challenge update (`UPDATE ... WHERE consumed_at IS NULL ...`), optimistic status-list updates, org-scoped queries.
- **New hardening added in this final pass:**
  - D1 path now calls `ensureSchema` at startup (previously missing → D1 would have failed with missing tables) and wraps failure in `EnterpriseUnavailableError` (`apps/web/src/lib/server/enterprise.ts`).
  - Last-active-owner protection: demoting or disabling the only active owner now fails with `409 LAST_OWNER`; ownership handover requires a second owner (`assertNotLastOwner` in `enterprise/src/service.ts`, covered by tests).
  - Replay rejection audit event `verification.replay_rejected` emitted even on early consumed/expired challenge checks.
  - Audit reason sanitiser strips quoted attribute values; `sessionTtlHours` getter.
- **New in the final pass:** `compliance.ts` (framework catalog, 13 evidence-backed control definitions, framework alias validation/filtering, pure evaluator); `store.auditTotals` and `store.verificationOutcomes` aggregates; `service.complianceReport` requiring `audit.read` and mapping unknown frameworks to `422 UNKNOWN_FRAMEWORK`; `GET /api/enterprise/v1/compliance` route and console **Compliance** section.
- **Tests:** `rbac.test.ts`, `issuer-verification.test.ts`, `security.test.ts`, `d1.test.ts`, `compliance.test.ts` — 35 passing (see §4).

### 2.2 Enterprise HTTP integration (`apps/web`)

- `src/lib/server/enterprise.ts`: config parsing from env, singleton store/service cache, dev vs production fail-closed rules, SQLite path resolution, D1 binding via `getCloudflareContext({ async: true })` binding `ENTERPRISE_DB`.
- `src/lib/server/enterprise-http.ts`: `withEnterprise` wrapper with rate limiting (shared platform limiter), session cookie (`rq_ent_session`, HttpOnly, SameSite=Lax, Secure on HTTPS) and CSRF double-submit (`rq_ent_csrf` cookie + `x-rivicq-csrf` header) for session mutations, API key auth (`x-api-key`) with precedence over cookies, 96 KiB body cap, Zod validation mapping, structured errors, request correlation IDs, `no-store` + `noindex` headers, PII-free request logs.
- **26 route handlers** under `apps/web/src/app/api/enterprise/v1/` (auth/signup, login, logout, session, accept-invite; org; members, members/[id]; projects; issuers, issuers/[id], issuers/[id]/status-list; verifiers, verifiers/[id]; policies, policies/[id]; credentials, credentials/[id]; challenges; verify; audit; compliance; api-keys, api-keys/[id]; usage; quotas), each with `runtime = 'nodejs'`, `dynamic = 'force-dynamic'` and `405` handling for unsupported methods. `GET /compliance` accepts repeatable/comma-separated `framework` filters and aliases; unknown frameworks return `422 UNKNOWN_FRAMEWORK`; other methods return `405`.

### 2.3 Enterprise console (`/enterprise`)

- Standalone shell outside the public app shell (`layout.tsx`, `[[...section]]/page.tsx`, `EnterpriseShell.tsx`, `EnterpriseConsole.tsx`, `EnterpriseProvider.tsx`, `client.ts`, `types.ts`, `ui.tsx`; 19 files total).
- Sections: AuthPanel (signup/login/invite gate), InviteAccept, Overview, Issuers (register, rotate key, disable, copy compressed `0x02/0x03…` key, status-list token), Policies (draft/publish), Verifiers, Credentials (browser-generated holder keypair, one-time vault handoff, issue/revoke), Verify (challenge → `presentCredential` → `/verify` → valid/invalid with only disclosed attributes), Audit (rows, action filter, privacy-safe details), **Compliance (self-assessment disclaimer, summary/inventory cards, verification outcomes with rejection reasons, framework coverage, 13 controls with evidence JSON/gaps),** API Keys (scope selection, show-once token, revoke), Team (invite, role change, enable/disable), Settings.
- UI gating mirrors service permissions; the service remains the authority.

### 2.4 Public site, legal, pricing, navigation

- Redesigned home page (`apps/web/src/app/page.tsx`, `components/home/*`, style additions in `globals.css`) and marketing nav/footer (`components/marketing/*`); screenshots in `docs/screenshots/`.
- New `/pricing` page: MIT Core, Pilot, Team, Business, Scale comparison, add-ons with `available`/`planned` status, licensing, discount/terms, open questions. Clearly marked **proposed, not an offer**.
- New draft `/imprint` page (German Impressum draft, missing address/register details flagged) linked from legal page/footer; `/legal` updated for provider/entity references and licensing links.
- Nav links updated: MarketingNav (`Pricing` top-level, `Enterprise Console` in Company), MarketingFooter, and app shell `moreNav` (`Enterprise Console`, `Enterprise Pricing`); `/enterprise` bypasses the public app shell.

### 2.5 Documentation, licensing and configuration

- New docs registered in `apps/web/src/content/docs.ts` and built into Pages (**27 docs total**, up from 21: the 4 enterprise docs below plus 2 repository-structure/integration docs added in the follow-up pass):
  - `docs/ENTERPRISE_PLATFORM.md` — architecture, data model, auth/RBAC, issuer key management, policies, lifecycle, API table, console, local dev, limitations.
  - `docs/ENTERPRISE_SECURITY.md` — assets/trust boundaries, threat table, controls mapped to code, verification evidence, gaps and audit-readiness plan.
  - `docs/ENTERPRISE_DEPLOYMENT.md` — env matrix, self-hosted Node + Cloudflare Workers/D1 setup, smoke verification, rate limiting, monitoring, backups, approval gates, rollback.
  - `docs/ENTERPRISE_PRICING.md` — proposed editions, daily quota suggestions, add-ons, discounts, licensing and unit-economics assumptions.
- README updated: document count/index (27 docs), product surface rows (`/enterprise`, `/pricing`), enterprise capability row, enterprise API section, scripts, repo layout, enterprise limitations, licensing table; `LICENSE-NOTICE` and `enterprise/LICENSE` aligned (enterprise is source-available; MIT does not cover it).
- `apps/web/next.config.mjs` transpiles `@rivicq/enterprise`; `.gitignore` ignores `.data/` and `/crosschain-hub/target/` (legacy Rust build output).
- `apps/web/wrangler.jsonc`: commented, per-environment D1 binding and secrets instructions added; production route remains commented. `scripts/cloudflare-harden.mjs` WAF checklist now covers `/api/enterprise/v1/*` limits and signup abuse controls.

### 2.6 Benchmarks, smoke scripts, project artifacts

- `scripts/enterprise-smoke.mjs` (43 HTTP checks) and `scripts/enterprise-ui-smoke.mjs` (26 browser checks) committed as reproducible verification harnesses.
- `benchmarks/enterprise-cases.ts` + `benchmarks/enterprise-run.mjs` + `npm run bench:enterprise`; reports `benchmarks/reports/enterprise-latest.{json,md}`.
- `project/` deliverables: this report, business/pricing model, pilot plan, security assessment, deployment runbook, and binary attachments (XLSX pricing model, DOCX pilot proposal, PPTX overview, PDF final report; exported 2026-12-22 — this markdown report and its §2.7 compliance addendum are authoritative for the 2026-12-23 final pass).

### 2.7 Compliance report integration (final pass, 2026-12-23)

A read-only, evidence-backed compliance report was added end to end so operators can obtain accurate, inspectable compliance results without overclaiming:

- **Domain module** `enterprise/src/compliance.ts`: framework catalog (`NIST-CSF`, `DORA`, `NIS2`, `GDPR`, `SOC2`, `ISO-27001`), 13 controls (`GOV-01`, `ACC-01`, `ACC-02`, `CRY-01`, `CRY-02`, `CRY-03`, `PRV-01`, `PRV-02`, `PRV-03`, `AUD-01`, `AUD-02`, `AST-01`, `RES-01`), alias normalization (`ISO27001`/`ISO/IEC 27001`, `NIST-CSF-2.0`, `AICPA-SOC2`, `NIS2-DIRECTIVE`, case-insensitive), filtering, `ComplianceFrameworkError` (`UNKNOWN_FRAMEWORK`), and `evaluateCompliance(snapshot, options)`.
- **Evidence-backed evaluation:** each control returns `met`/`partial`/`not_met`/`not_applicable`, concrete evidence (counts/flags/active roles/algorithms/persistence driver), explicit gap statements and indicative framework references. Report `assurance` is fixed to `self-assessment` with disclaimer and limitations; `summary.overall` is `gaps_identified` whenever any control is not met (the pilot report therefore reports `gaps_identified`, with `ACC-02`, `CRY-01`, `PRV-03`, `AUD-02`, `AST-01`, `RES-01` not met and `CRY-03` partial in a typical populated organisation).
- **Aggregates from stored state:** `EnterpriseStore.auditTotals(orgId)` (events grouped by action/outcome) and `verificationOutcomes(orgId)` (`verification.completed` grouped by outcome and sanitized audit reason via `json_extract(metadata_json, '$.reason')`). Report inventory covers active members/owners, issuers/active keys, published policies, active verifiers, active/revoked credentials, active API keys, audit events and persistence (`sqlite`/`d1`/`unknown`); verification stats include accepted/rejected totals, rejected-by-reason, replay rejections and nonce mismatches.
- **Service and route:** `EnterpriseService.complianceReport(actor, { frameworks })` authorizes `audit.read` (owner/admin/security_admin/auditor; developer `403`), expires stale credentials before counting, scopes every query by `actor.orgId`, and maps `ComplianceFrameworkError` to `422 UNKNOWN_FRAMEWORK`. `GET /api/enterprise/v1/compliance` supports repeated/comma-separated `framework` values; unsupported methods return `405`; unauthenticated calls return `401`.
- **Console:** new `/enterprise/compliance` section and shell nav item render the disclaimer, summary/inventory cards, verification outcomes including rejection reasons (`credential_revoked`), framework coverage cards, all controls with status badge/evidence JSON/gaps, and scope/limitations; auditor has read-only access; developer is blocked by service/RBAC and UI.
- **Privacy boundary:** the report contains no emails, user/member names, attribute names/values, vaults, holder keys, API tokens or audit metadata; tests serialize the full report and assert owner/invitee emails, DOB/attribute names, holder public/private keys, vault markers and scoped API tokens are absent. Generating a report creates no audit events and no state beyond lazy credential expiry.
- **Verification:** 7 new unit/integration tests (`enterprise/src/compliance.test.ts`), 12 new HTTP smoke checks (43 total), and 3 new UI smoke checks plus one hardened wait (26 total). `docs/ENTERPRISE_PLATFORM.md` gained a Compliance report section and API row; `docs/ENTERPRISE_SECURITY.md`, `docs/ENTERPRISE_DEPLOYMENT.md`, `project/SECURITY_ASSESSMENT.md`, `README.md` and `docs/GO_LIVE_CHECKLIST.md` were updated with the feature, controls and refreshed evidence counts.

---

## 3. Status matrix

| # | Capability / requirement | Status | Evidence / note |
| --- | --- | --- | --- |
| 1 | MIT core, SDK, public `/api/v1` preserved | **PASS** | Core 50 tests, web 21 tests, build, unchanged public routes |
| 2 | Enterprise domain service, RBAC, tenant isolation | **PASS** | Enterprise tests (rbac, security, issuer-verification) |
| 3 | Issuer key sealing, rotation, status lists, revocation | **PASS** | Unit + HTTP + UI tests, signed status-list verification |
| 4 | Selective disclosure issue → present → verify, single-use challenges | **PASS** | 43 HTTP checks incl. replay/wrong nonce/tamper; 26 UI checks; 2-service concurrency test and benchmark race |
| 5 | Enterprise API routes (26) with cookies/CSRF/API keys/rate limit/quotas | **PASS** | Route handlers + 43 smoke checks; rate limit default raised via env for tests and documented |
| 6 | Enterprise console (19 components/files, all sections incl. compliance) | **PASS** | 26 browser checks, no uncaught page errors |
| 7 | SQLite persistence and privacy canary (no attrs/vault/keys stored) | **PASS** | security.test canary; HTTP smoke raw DB scan; vault is browser-only |
| 8 | Cloudflare D1 adapter + schema init | **PARTIAL** | Adapter test and `ensureSchema` call added; **live D1 NOT TESTED** |
| 9 | Cloudflare staging/production deployment | **BLOCKED** | No Cloudflare API token/account; `wrangler.jsonc` intentionally has no D1 binding or custom-domain route |
| 10 | Docs site parity | **PASS** | Pages build: 27 docs; README/License notice updated |
| 11 | Pricing page and legal Imprint draft | **PASS** | Page 200 in prod build; legal completeness still a draft (PLANNED for counsel) |
| 12 | Benchmarks (core/browser/enterprise) | **PASS** | Reports regenerated 2026-12-22 |
| 13 | Enterprise security controls documented and tested | **PARTIAL** | Controls + tests exist; independent audit, external KMS/HSM, SSO, MFA, tamper-evident audit, email delivery, password reset are missing |
| 14 | Production readiness | **NOT MET** | Requires approval gates, live D1/Postgres validation, audit, key management, legal/DPA |
| 15 | Customer pilots, LOIs, revenue | **NONE / PLANNED** | No customer contact, commitments or revenue |
| 16 | GitHub PR | **BLOCKED (API) / BRANCH PUSHED** | No `gh`/API token, so no PR created or Dependabot PRs updated via API; branch pushed via SSH at `a2b5f60`. Open PR: https://github.com/RivicQ/rivicq-protocol/compare/main...feat/v0.2-controlled-pilot?expand=1 (Dependabot PRs #8–#12 on the remote need owner action) |
| 17 | Commit/push of final changes | **DONE** | Commit `a2b5f60` pushed via SSH to `feat/v0.2-controlled-pilot`; this status update is a follow-up docs commit; see §9 |
| 18 | Protocol compliance report integration | **PASS** | `enterprise/src/compliance.ts`, `GET /api/enterprise/v1/compliance`, `/enterprise/compliance`; 13 controls × 6 framework mappings, `audit.read` RBAC, self-assessment disclaimer, 7 unit/integration + 12 HTTP + 3 UI checks; no PII in report |
| 19 | Compliance reports as certification/audit | **NOT CLAIMED / PLANNED** | Report is explicitly a self-assessment from stored evidence; gaps are reported honestly; framework mappings are indicative and need legal review |

---

## 4. Verification evidence (initial run 2026-12-22; compliance pass re-run 2026-12-23)

Environment: macOS arm64, Apple M1 (8 logical CPUs), Node v26.7.0, npm 11.19.0, SQLite 3.53.4; Next.js 16 production build; headless Chromium via cached Playwright Chromium headless shell.

### 4.1 Automated tests and static checks

```bash
npm run typecheck   # all workspaces: PASS
npm run lint        # @rivicq/web eslint: PASS
npm run test:all    # protocol-core 50 + enterprise 35 + web 21 = 106 tests PASS (2026-12-23)
npm run build       # production build PASS; /pricing and /enterprise listed in routes
node scripts/build-github-pages.mjs   # "built 27 docs, landing, about, 404 and 2 diagrams into _site/"
npm run cloudflare:audit             # dry-run output includes enterprise WAF checklist entries
```

Enterprise tests (35) cover:

- **RBAC (6):** role matrix, auditor read-only, developer limits, admin separation, scope narrowing not widening roles, role validation.
- **Issuer/verification (9):** issue → independent verify; rotation keeps older credentials valid while disabled issuers are rejected; tamper and nonce mismatch; status-list revocation; required attributes; missing master key returns 501 external-signer error; replay rejection; two replicas sharing SQLite → exactly one winner; cross-org challenge rejection.
- **Security (11):** cross-org isolation; foreign policy/verifier attachment rejected; least privilege per role; privilege escalation via invites/roles blocked; **last-active-owner guard and handover**; API key auth/scope/revocation; malformed/tampered keys; password/session/invite hashing; disabled-org session refusal; quota enforcement; privacy canary across all tables.
- **D1 adapter (1):** schema init (idempotent) plus issue/verify/replay/revoke and signed status-list token through a D1-shaped driver over in-memory SQLite.
- **Compliance (7):** pure evaluator baseline counts/statuses (5 met, 6 not met, 2 n/a); owner continuity and API-key scope/expiry hygiene; issuer custody/lifecycle/algorithm statuses incl. `not_applicable`; verification outcome aggregation and replay/nonce audit evidence; framework filtering (`GDPR` → 5 controls), alias normalization and `UNKNOWN_FRAMEWORK`; service integration over full issue → verify → replay → revoke asserting inventory, `credential_revoked` reason, honest `not_met` controls, `audit.read` RBAC (developer `403`, auditor allowed, scoped auditor key allowed, `org.read`-only key `403`) and complete absence of owner/invitee emails, DOB/attribute names, holder keys and vault markers from the serialized report.

### 4.2 Enterprise API HTTP smoke — 43/43 PASS

`scripts/enterprise-smoke.mjs` run against the production server (`next start`) with a fresh SQLite DB (2026-12-23). Highlights: signup; HttpOnly/SameSite session cookie; non-HttpOnly CSRF cookie; `no-store`/`noindex`; org owner permissions including `org.manage`; issuer compressed secp256k1 key; policy draft/publish; verifier binding; issuance with `x-rivicq-sensitive: attribute-vault-once`; status-list token; valid verification disclosing only `age_over_18` without DOB echo; replay `409 CHALLENGE_CONSUMED`; wrong nonce `409 NONCE_MISMATCH`; tampered disclosed value rejected; missing CSRF `403 CSRF_FAILED`; scoped API key allowed/denied/revoked; credential revocation → `credential_revoked`; audit contains issue/verify/replay/revoke/API-key events without attribute values; compliance report (`200` self-assessment, 13 controls, 6 frameworks, `overall: gaps_identified`, inventory and verification stats, honest statuses), no email/attribute/holder-key/API-token leakage, `?framework=GDPR` (5 controls), alias/multi-framework normalization (`GDPR,ISO-27001`), `422 UNKNOWN_FRAMEWORK`, unauthenticated `401`, `POST` `405`, developer role-ceiling `403`, auditor `audit.read` key `200`, revoked auditor key `401`; login without org slug; generic wrong-password 401; logout clears cookies; session invalid after logout; raw DB file scan contains no issuer-held attribute values, holder key material or vault contents.

### 4.3 Console browser smoke — 26/26 PASS

`scripts/enterprise-ui-smoke.mjs` (Chromium headless shell, 2026-12-23) walked the real UI: unauthenticated gate → signup → issuer key shown once → policy draft/publish → verifier → browser-generated holder keypair issuance → verification accepted with only `age_over_18`, no DOB in result → revocation → verification rejected `credential_revoked` → audit rows, values absent, filter narrows → **compliance dashboard: disclaimer, 13 controls, framework coverage, `gaps identified` badge, GOV-01/AST-01 evidence, `credential_revoked` rejection reason, persistence evidence, no DOB/owner email** → invite link generated → invited auditor activates → auditor sees read-only issuers and no issuance/revocation controls → **auditor views compliance report read-only** → sign out → no uncaught page errors.

### 4.4 Benchmarks (single machine; chronological reports in `benchmarks/reports/`)

| Benchmark | Key result (median) | Notes |
| --- | --- | --- |
| Core — Schnorr prove / verify | 0.415 ms / 3.134 ms | 100 iterations, 15 warmup |
| Core — Range 8-bit prove / verify | 83.68 ms / 83.32 ms | Dominated by CDS94 work |
| Core — Credential issue / present / verify | 1.903 ms / 0.566 ms / 5.085 ms | — |
| Browser — knowledge prove / verify | 0.2 ms / 0.7 ms | real Chromium, 10 iterations |
| Enterprise — owner signup | 388.7 ms (2.6/s) | PBKDF2 310k dominates |
| Enterprise — credential issue | 2.834 ms (344/s) | unseal key + ECDSA + Merkle attributes + audit |
| Enterprise — challenge create | 0.209 ms (4,433/s) | SQLite + audit |
| Enterprise — verify accepted | 5.303 ms (182/s) | server-side `verifyPresentation` only; prep outside timer |
| Enterprise — replay rejected | 0.231 ms (3,972/s) | consumed-challenge path + audit |
| Enterprise — status-list token sign | 0.460 ms (2,064/s) | 16,384-bit list |
| Enterprise — audit latest 100 | 0.242 ms (3,896/s) | read query |
| Enterprise concurrency | 20/20 trials, 140 `CHALLENGE_CONSUMED`, 0 unexpected; median 7.9 ms per 8-attempt trial across 2 services sharing SQLite | invariant holds; not a load test |

Report commits record `3b0eb06` (the base commit, since work was uncommitted when benchmarks ran). Timings are local development evidence, not SLA/capacity guarantees.

---

## 5. Privacy and security assessment summary

Detailed in `docs/ENTERPRISE_SECURITY.md` and `project/SECURITY_ASSESSMENT.md`. Key properties demonstrated by tests/smokes:

- **Selective disclosure at the API boundary:** verify responses return validity, reason, disclosed attribute names (not values) and metadata; tests assert DOB is never returned or persisted.
- **Attribute vaults and holder private keys never reach the server.** The console generates holder keys in the browser; the SQLite canary scans for attribute values, vault content and private key material.
- **Single-use challenge consumption is atomic** in SQLite; a two-replica test and a 20-trial × 8-way concurrency benchmark show exactly one winner and all other requests rejected with `CHALLENGE_CONSUMED`.
- **Tenant isolation and RBAC:** cross-org access fails; scoped API keys cannot exceed their role; last active owner is protected; admin cannot manage owners; self-disable blocked.
- **Issuer keys** are AES-256-GCM sealed with a master-key-derived key bound to org/issuer/key id; plaintext exists only in memory during signing; no external KMS/HSM exists yet.
- **Compliance reporting is honest by construction:** `GET /api/enterprise/v1/compliance` is a read-only self-assessment derived from stored organisation state and audit aggregates; it reports explicit evidence, gaps and `not_met`/`partial` statuses (the pilot report is `gaps_identified`), requires `audit.read`, rejects unknown frameworks with `422`, and never includes emails, attribute names/values, vaults, holder keys or API tokens. It does not create audit events and is not a certification or independent audit.

**Gaps that remain (do not overstate):** no independent audit or pen test; no HSM/external KMS, SSO/MFA, email delivery, password reset, session inventory, tamper-evident audit log, hash-chained audit, multi-region/HA, or live Cloudflare verification. Audit/log/privacy claims are limited to the implemented and tested properties. Legal pages (Imprint) are drafts requiring real company/register details.

---

## 6. Issues found and resolved during the work

| Issue | Resolution |
| --- | --- |
| D1 driver path skipped schema creation | `createDriver()` now calls `ensureSchema` and maps failures to 503; D1 adapter test added |
| Last-owner demotion/disable allowed | `assertNotLastOwner` with `409 LAST_OWNER`; tests added |
| `x-rivicq-csrf` cookie feedback / double-submit on all session mutations | Implemented in `withEnterprise`; verified via HTTP smoke (`403 CSRF_FAILED`) |
| Replay rejection was not audited on early consumed/expired challenge branch | Added `verification.replay_rejected` audit before throwing |
| Audit metadata could echo values in reason strings | Added `sanitizeAuditReason` quoted-value stripping |
| Incorrect status-list token description (`rqsl_` prefix) in platform doc | Corrected to `<base64url(payload)>.<signature>` + `verifyStatusListToken`; test asserts JWT payload type |
| Doc overclaimed "sessions revoked on disable" and "last-owner guard" before guard existed | Guard implemented and tested; docs now say disabled users' sessions are rejected at validation (rows not deleted) |
| Default 60 req/min rate limit throttled rapid UI/API flows | Documented; smoke/UI runs use `RIVICQ_RATE_LIMIT_PER_MINUTE=600`; production tuning highlighted |
| D1-on-Workers requires `node:sqlite`-free path | SQLite driver only chosen for non-Edge/Node; D1 selected via `RIVICQ_ENTERPRISE_STORE=d1`; documented |
| Enterprise evaluation license vs MIT ambiguity | `enterprise/LICENSE` source-available; `LICENSE-NOTICE`, README and legal page updated; root `LICENSE-ENTERPRISE` retained for legacy only |
| README/Pages docs count mismatch risk | Registry updated to 27 docs (25 at compliance pass, 2 structure/integration docs added in follow-up) and Pages build verified |
| Stale legacy `.github` files (`SECRETS.md` Crosschain Hub/AWS/Slack list; invalid `environments.yml`) and missing GitHub templates | Rewrote `.github/SECRETS.md`, removed `.github/environments.yml`, added `.github/GITHUB_SETUP.md`, PR/issue templates, CODEOWNERS, `CONTRIBUTING.md` and `.env.example` (see §10) |
| No clear frontend/backend boundary or integration inventory; stale 71-test / 19-route counts | Added `docs/REPOSITORY_STRUCTURE.md` and `docs/INTEGRATIONS.md`; refreshed counts to 106 tests and 45 API route handlers across README, docs and architecture content |
| Compliance report `AUD-01` evaluated `not_met` because the service passed raw audit totals (`{ total, byAction }`) instead of `{ totalEvents, byAction }`; typecheck also rejected optional `undefined` evidence fields in `not_applicable` control branches | Service maps `{ totalEvents: audit.total, byAction }`; n/a branches provide concrete evidence values; caught by typecheck/unit tests and verified with fresh HTTP/UI smoke |
| Compliance console summary did not show verification rejection reasons (e.g. `credential_revoked`) | Added a rejection-reasons line to the verification outcomes card; UI smoke asserts its presence |
| `crosschain-hub/target/` build artifacts untracked in working tree | Added `/crosschain-hub/target/` to `.gitignore`; excluded from commits |

---

## 7. Residual risks and blockers

1. **Live deployment not verified (BLOCKED):** Cloudflare credentials/account are unavailable; D1 is tested only through a fake adapter, not against real D1 or Workers runtime.
2. **No independent security audit:** all cryptography and the enterprise layer remain internally reviewed only. Several core limitations from v0.2.0-pilot.1 remain (no Groth16, no post-quantum security, per-instance challenge cache for `/api/v1`; enterprise challenges use DB).
3. **Key management:** software-sealed issuer keys under an env master key; no HSM/KMS, no master-key rotation/re-wrap tooling. Losing the master key makes issuers unusable; stealing it plus DB exposes issuer keys.
4. **Authentication hardening:** no MFA, SSO, login lockout, email verification, password reset or email delivery; invites are manual single-use links.
5. **Audit immutability:** audit rows are application-append-only; no hash chain/WORM/SIEM streaming.
6. **Availability/scaling:** SQLite is single-writer; in-memory rate limiting unless `RIVICQ_REDIS_URL`; no SLA or live availability measurement.
7. **Legal/commercial:** pricing is a proposal; no customers/LOIs/revenue; DPA, terms and Impressum are drafts requiring counsel and company details.
8. **GitHub PR automation and remote settings:** no `gh`/API token; push over SSH and provide compare URL. Branch protection, environment approval gates, Pages source, Actions permissions and security features must be applied manually using `.github/GITHUB_SETUP.md`.
9. **Compliance report scope:** the report is an automated self-assessment from stored configuration, entity records and audit aggregates; it cannot independently verify the truth of those records. Framework mappings are indicative and require legal review before customer-facing compliance claims; the pilot report intentionally shows `gaps_identified`.

---

## 8. How to reproduce verification

```bash
# 1. Static checks and tests
npm ci
npm run typecheck && npm run lint && npm run test:all && npm run build
node scripts/build-github-pages.mjs
npm run cloudflare:audit

# 2. Enterprise API smoke against the production build
mkdir -p /tmp/rivicq-smoke
RIVICQ_RATE_LIMIT_PER_MINUTE=600 \
RIVICQ_ENTERPRISE_DB_PATH=/tmp/rivicq-smoke/enterprise.db \
RIVICQ_ENTERPRISE_SESSION_SECRET=smoke-session-secret-0123456789abcdef \
RIVICQ_ENTERPRISE_MASTER_KEY=smoke-master-key-0123456789abcdef \
RIVICQ_ENTERPRISE_SIGNUP=enabled \
npm run start -w @rivicq/web -- -p 3100 &
node --input-type=module -e "import { build } from 'esbuild'; await build({ entryPoints: ['scripts/enterprise-smoke.mjs'], bundle: true, platform: 'node', format: 'esm', target: 'node20', outfile: '/tmp/rivicq-smoke/smoke.mjs', logLevel: 'error' });"
ENTERPRISE_DB_INSPECT=/tmp/rivicq-smoke/enterprise.db node /tmp/rivicq-smoke/smoke.mjs

# 3. Console UI smoke (Playwright-core installed outside the repo)
PLAYWRIGHT_CORE=/tmp/rivicq-smoke/ui/node_modules/playwright-core/index.mjs node scripts/enterprise-ui-smoke.mjs

# 4. Benchmarks
npm run bench:core && npm run bench:enterprise && npm run bench:browser
```

---

## 9. Repository status and handoff

- Branch: `feat/v0.2-controlled-pilot`; base `3b0eb06`; remote branch at `https://github.com/RivicQ/rivicq-protocol` (SSH remote `git@github.com:RivicQ/rivicq-protocol.git`).
- **Pushed:** `a2b5f60` — `feat(enterprise): add evidence-backed compliance report and finalize v0.2 pilot docs` (129 files; all uncommitted v0.2 pilot work, compliance integration, tests, smokes, docs and project artifacts). Follow-up `f07779a` records that pushed hash/status in `project/FINAL_REPORT.md` and `docs/GO_LIVE_CHECKLIST.md` and adds the enterprise docs pass; HTTPS push requires credentials, SSH push works.
- **Pull request:** none opened automatically because `gh` and a GitHub API token are unavailable in this environment. Open the PR (or review the diff) at: https://github.com/RivicQ/rivicq-protocol/compare/main...feat/v0.2-controlled-pilot?expand=1
- **Dependabot PRs #8–#12** are open on the remote repository; they cannot be updated/merged via API here (no token). Owner action: review/rebase/merge them in GitHub after the branch PR, or run `gh pr list` locally once authenticated.
- **Committed follow-up pass (§10):** repository-structure, integration inventory and GitHub-setup files (`.env.example`, `.github/{GITHUB_SETUP.md,CODEOWNERS,PULL_REQUEST_TEMPLATE.md,ISSUE_TEMPLATE/*}`, `CONTRIBUTING.md`, `docs/{REPOSITORY_STRUCTURE,INTEGRATIONS}.md`, README/docs/count refreshes, CI Pages validation, Trivy pin alignment) are committed on `feat/v0.2-controlled-pilot`, pushed to `origin`, and the rebuilt 27-doc Pages site is pushed to `gh-pages`.
- **Not committed:** `crosschain-hub/target/` (now ignored via `.gitignore`), local `.data/`, temp `/tmp/rivicq-smoke` artifacts and `node_modules`/build outputs.
- **Changed areas in `a2b5f60`:** enterprise package (`enterprise/src/compliance.ts`, `compliance.test.ts`, `service.ts`, `store.ts`, `index.ts`), enterprise API routes (26 total, incl. `compliance/route.ts`), web server config, console (`ComplianceSection.tsx`, shell/nav/console wiring), smoke scripts (43 HTTP / 26 UI checks), `README.md`, `.gitignore`, `docs/` (platform, security, deployment, go-live, privacy passport, pricing), `project/` (final report, security assessment, runbook, pilot plan, pricing model, binary exports), pricing/imprint/legal/marketing UI, benchmarks reports.
- Artifacts: `project/FINAL_REPORT.md`, `project/BUSINESS_MODEL_AND_PRICING.md`, `project/ENTERPRISE_PILOT_PLAN.md`, `project/SECURITY_ASSESSMENT.md`, `project/DEPLOYMENT_RUNBOOK.md`; binary deliverables in `project/`:
  - `RivicQ_Enterprise_Pricing_Model.xlsx`
  - `RivicQ_Enterprise_Pilot_Proposal.docx`
  - `RivicQ_Enterprise_Overview.pptx`
  - `RivicQ_Enterprise_Final_Report.pdf`
- Next actions for the owner: (1) open/merge the branch PR from the compare URL (or run `gh` locally); (2) apply the remote GitHub settings checklist in `.github/GITHUB_SETUP.md` (branch protection, environments/approval gates, Pages source, Actions/security features, confirm CODEOWNERS write access) and commit/push the §10 working-tree changes; (3) review/rebase/merge Dependabot PRs #8–#12; (4) provide Cloudflare credentials/account and approve staging D1 to convert the D1 + deployment items from BLOCKED/PARTIAL to verified; (5) commission an independent security review; (6) decide KMS/HSM and SSO/MFA scope; (7) legal review of Impressum/terms/DPA and compliance-report framework mappings; (8) validate pricing through pilot conversations.

---

## 10. Follow-up pass — repository structure, integrations and GitHub setup (2026-12-23)

**Scope:** audit whether the repository has a complete GitHub project setup, a clear frontend/backend split, and an explicit inventory of existing vs. future/absent integrations; fix concrete gaps and validate locally. Changes are committed on `feat/v0.2-controlled-pilot` and pushed to `origin`; the rebuilt site is pushed to `gh-pages`.

**Findings fixed:**
- `.github/SECRETS.md` was a legacy Crosschain Hub list (AWS/ECS, Docker Hub, Slack/Discord, crates.io, kubeconfig, Codecov) that did not match active workflows; rewritten to document only the actual Cloudflare workflow secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ZONE_ID`) plus automatic `GITHUB_TOKEN`, and to point runtime configuration to `.env.example`.
- `.github/environments.yml` was not a GitHub-recognized configuration file and referenced legacy teams/branches; deleted and replaced with `.github/GITHUB_SETUP.md` covering branch protection, GitHub environments/approval gates (`development`, `staging`, `production`), Pages source (`gh-pages`), Actions permissions and security features. Remote settings still require owner action because no `gh`/API token is available here.
- Added `.github/PULL_REQUEST_TEMPLATE.md`, `.github/ISSUE_TEMPLATE/{config.yml,feature_request.md,integration_request.md}`, refreshed `bug_report.md`, added `.github/CODEOWNERS` (`* @rivic-q`; user exists, write access to confirm), `CONTRIBUTING.md` and `.env.example`; tightened `.gitignore` to ignore `.env`/`.env.*` except `.env.example`.
- Added `docs/REPOSITORY_STRUCTURE.md` (single Next.js app with frontend/backend layers, 25 public pages + enterprise console, 19 public + 26 enterprise API route handlers, data boundaries, change map, legacy quarantine) and `docs/INTEGRATIONS.md` (implemented / config-gated / wired-unverified / planned / absent integrations, env summary, integration rules). Registered both in `apps/web/src/content/docs.ts` (27 docs total) and updated README, GO_LIVE_CHECKLIST, FINAL_REPORT and SECURITY_ASSESSMENT doc counts.
- Refreshed stale `71 tests` / `19 API routes` statements in `apps/web/src/content/architecture.ts`, `docs/SECURITY_HARDENING_ANALYSIS.md`, `docs/FEATURE_IMPLEMENTATION_MATRIX.md` and `docs/SECURITY_REVIEW.md` to 106 tests (50 core + 35 enterprise + 21 web) and 45 API route handlers; replaced stale "GitHub push blocked / unverified email" statements with accurate release-workflow/owner-settings wording.
- `.github/workflows/ci.yml` now checks the two new docs and runs `node scripts/build-github-pages.mjs`; `.github/workflows/release.yml` Trivy action aligned to `aquasecurity/trivy-action@v0.36.0` (matching security workflow).
- README now documents `CONTRIBUTING.md`, `.env.example` (runtime env loading from `apps/web/.env.local`), `.github/GITHUB_SETUP.md`/`SECRETS.md`, frontend/backend repository layout, and docs counts (27).

**Verified after changes (2026-12-23):**
- `npm run typecheck` — PASS (core, sdk, enterprise, web).
- `npm run test:all` — 106 PASS (50 core + 35 enterprise + 21 web).
- `npm run lint` — PASS.
- `npm run build` — PASS (Next.js 16.5.1; prebuild synced 27 docs; 19 public + 26 enterprise API handlers present in route table).
- `node scripts/build-github-pages.mjs` — PASS (`built 27 docs, landing, about, 404 and 2 diagrams into _site/`; `_site/docs/REPOSITORY_STRUCTURE.html` and `INTEGRATIONS.html` present).
- `npm run cloudflare:audit` — dry-run JSON generated; all workflow YAML + Dependabot + issue-template config parsed cleanly (Ruby YAML); `git diff --check` clean.
- Not run in this pass: Docker/image build/signing, live Cloudflare/D1/OpenShift deployment, browser/HTTP smokes (unchanged application runtime; prior pass results 43/43 and 26/26 remain the latest smoke evidence).

**Owner actions / remaining limits:**
- Apply remote GitHub settings from `.github/GITHUB_SETUP.md`; open/merge the branch PR; resolve Dependabot PRs #8–#12. Confirm or replace `@rivic-q` in CODEOWNERS with an org team.
- Integration status is documented honestly: TON read-only unless configured, eIDAS/QTSP config-gated proxy, enclave confidential compute is an Arcium-style simulation, DID `did:web` construction only, Cloudflare/OpenShift assets not live-deployed; billing/email/SSO/KMS/HA/webhooks/mobile/PQ/audits remain absent or planned.
