# Go-Live Checklist

**Applies to:** v0.2.0-pilot.1
**Last updated:** 2026-12-23 (enterprise compliance, repository structure and GitHub setup pass)
**Rule:** A checked box requires evidence. Do not check boxes based on intent.

## 1. Controlled-pilot gate

| Item | Status | Evidence required |
| --- | --- | --- |
| Core cryptography implemented (no mocks) | ✅ Done | `packages/core/src/*`, `SECURITY_REVIEW.md` |
| Negative/tamper tests | ✅ Done | 106 Vitest tests (50 core + 35 enterprise + 21 web) |
| Web typecheck | ✅ Done | `npm run typecheck` passes (all workspaces) |
| Full workspace typecheck | ✅ Done | `npm run typecheck` passes |
| Full test run | ✅ Done | `npm run test:all`, 106 passing |
| ESLint | ✅ Done | `npm run lint` passes (ESLint 10 flat config) |
| Production build | ✅ Done | Next.js 16.5.1, 26 enterprise API routes + public API + console |
| Enterprise API/console verification | ✅ Done | 43/43 HTTP smoke checks; 26/26 headless Chromium UI checks; 0 page errors |
| Enterprise compliance report | ✅ Done | `GET /api/enterprise/v1/compliance` + `/enterprise/compliance`: 13 controls, 6 framework mappings, `audit.read` RBAC, self-assessment disclaimer, explicit gaps, no PII; 7 unit/integration + 12 HTTP + 3 UI checks |
| Container build | ⏳ Pending | Docker daemon unavailable; UBI Dockerfile and manifests unbuilt |
| Cloudflare Workers build | ✅ Done | `npm run cf:build --workspace @rivicq/web`, OpenNext 1.20.20 |
| Cloudflare deployment | ⚠️ Not current | Preview Workers deployment on a temporary account was smoke-verified 24/24 (2026-12-14); current build, operator staging and production deployment are unverified here (no Cloudflare credentials; D1 adapter tested only through SQLite-shaped fake) |
| DID and holder binding tests | ✅ Done | did:key positive/tamper and credential binding tests |
| eIDAS unconfigured behaviour | ✅ Done | API returns 503 `EIDAS_NOT_CONFIGURED` |
| TON address validation | ✅ Done | CRC16/base64url/workchain positive and negative tests |
| TON live observation | ✅ Tested | Public Toncenter smoke request returned observed account state |
| Notcoin observation | ⏳ Config-gated | Requires `RIVICQ_NOTCOIN_JETTON_MASTER` |
| Docs completeness | ✅ Done | 27 docs synced into `public/docs` during build; Pages build validates registry/file parity |
| Benchmarks | ✅ Done | `bench:core`, `bench:browser`, `bench:enterprise` reports with methodology and limits |
| README and licensing | ✅ Done | Files present; legacy split and enterprise source-available terms documented |
| CI workflows for Node | ✅ Done | Node CI (typecheck, 106 tests, lint, build, docs/Pages registry validation), release, promotion, security and manual legacy workflow; see `.github/workflows` |
| Repository structure and integration map | ✅ Done | `docs/REPOSITORY_STRUCTURE.md` (frontend/backend boundaries, 19 public + 26 enterprise handlers), `docs/INTEGRATIONS.md` (existing/config-gated/wired/planned/absent integrations), `CONTRIBUTING.md`, `.env.example` |
| GitHub repository configuration | Manual | Files present: templates, CODEOWNERS, Dependabot, `SECRETS.md`, `GITHUB_SETUP.md`; remote branch protection, environments, Pages source and security features must be applied by the owner — see `.github/GITHUB_SETUP.md` |
| Honesty sweep (no audit/PQ/Groth16 claims) | ✅ Done | Manual sweep; all hits negative, planned or legacy-labelled; compliance report labelled self-assessment |
| Container signing/SBOM/provenance | ⚠️ Wired | Release workflow updated; not executed because no tag can be pushed |
| OpenShift manifests | ✅ Verified | `kubectl kustomize` succeeds for production and staging overlays; not applied |
| Cloudflare edge hardening | ⚠️ Dry-run | Script prints plan; zone settings/WAF not applied |
| Commit and push | ✅ Done | Commit `a2b5f60` pushed via SSH to `feat/v0.2-controlled-pilot` (base `3b0eb06` + v0.2/compliance/docs work) and follow-up docs commit `f07779a`; subsequent repository-structure/GitHub-setup pass is committed and pushed to `feat/v0.2-controlled-pilot`, and the rebuilt Pages site is pushed to `gh-pages`. PR not opened (no `gh`/API token): https://github.com/RivicQ/rivicq-protocol/compare/main...feat/v0.2-controlled-pilot?expand=1 |

## 2. Honesty and content review

- [x] Search for `audit`, `audited`, `certified`, `Groth16`, `post-quantum`, `quantum-safe`, `GDPR`, `eIDAS`, `BaFin`, `production-ready`.
- [x] Every hit is accurate, negated, or clearly labelled as legacy/planned.
- [x] No fabricated usage, customer or performance metrics.
- [x] Every feature shows implemented/experimental/planned/legacy.
- [x] Demo issuer warning visible in UI, docs and API response.
- [x] Limitations linked from the overview, security page and docs.
- [x] Version shown consistently as `0.2.0-pilot.1` / `v0.2.0-pilot.1`.
- [x] Legacy `crosschain-hub` clearly marked unsupported wherever mentioned.
- [x] No CSPM/EaaS module, copy or asset present.

## 3. Security gate (controlled pilot)

- [x] Strict parsing and canonical checks for points, scalars and field elements.
- [x] Witness boundary: proof verification accepts public artifacts only; confidential envelopes carry an encrypted witness decrypted inside the enclave boundary.
- [x] Body cap and schema bounds.
- [x] Rate limiter with bounded memory; optional Redis/Valkey shared limiter verified against local Redis 8.12.2.
- [x] Structured logs without bodies.
- [x] Security headers including CSP, HSTS, nosniff, frame denial, referrer, permissions, COOP/CORP.
- [x] API-key/OIDC gate for external-service routes; fail-closed when required and unconfigured.
- [x] Auth, rate-limit and challenge lifecycle tests added (21 web tests).
- [x] Enterprise RBAC, tenant isolation, last-owner guard, API-key scopes/expiry, CSRF and single-use challenge tests added (35 enterprise tests).
- [x] Compliance report requires `audit.read`, returns aggregates/evidence only (no emails, attribute names/values, vaults, holder keys or API tokens), fails closed on unknown frameworks (`422`) and is labelled a self-assessment with explicit gaps.
- [x] Issuer allowlist with demo default.
- [x] Nonce binding for credential and passport presentations.
- [x] Optional single-use server challenges; per-instance store limitation documented.
- [x] Passport levels enforce issuer quorum, predicate-commitment binding and distinct claims.
- [x] Sealed envelopes bound to policy, context and digest; single-use enforced per instance.
- [x] Demo enclave and demo passport issuers clearly labelled in UI, docs and API.
- [x] No secrets committed.
- [x] `npm audit --omit=dev --audit-level=high` reports 0 vulnerabilities.
- [x] Dependency lockfile committed (`package-lock.json`).
- [ ] Container scan and image signing executed (workflow wired).
- [x] CSP and HSTS emitted by the application; edge WAF/HSTS settings not applied.
- [x] External-route auth design implemented; core demo remains public pending product decision.

## 4. Production gate (not yet met)

Do not describe the product as production-ready until all items are complete:

- [ ] Independent third-party security audit of core and API.
- [ ] Audit findings triaged and remediated or accepted in writing.
- [ ] Authorisation/RBAC and per-key quotas appropriate to the audience; external-route gate exists.
- [ ] Tenant isolation if multi-customer.
- [ ] Production issuer onboarding, key custody (HSM/KMS), rotation and revocation.
- [ ] Credential revocation/expiry policy and implementation.
- [ ] Shared rate limiting configured in production and trusted-proxy validation completed (implementation verified locally).
- [ ] WAF/DDoS posture applied; CSP/HSTS are implemented with an inline-script gap.
- [ ] Persistent, privacy-reviewed audit logging with retention.
- [ ] Monitoring, alerting, on-call and runbooks.
- [ ] Incident response and key-compromise procedures.
- [ ] Backup/restore and data-retention policy (platform logs/configuration).
- [ ] Load testing at expected concurrency and body sizes.
- [ ] Browser matrix and accessibility review.
- [ ] Legal review of licensing, privacy notice and claims.
- [ ] Legal review of compliance-report framework mappings and disclaimer before customer-facing compliance claims (not a certification or audit opinion).
- [ ] Staging deployment and rollback rehearsal.
- [ ] Demo issuance disabled in production.
- [ ] `RIVICQ_TRUSTED_ISSUER_KEYS` set to production issuers only.
- [ ] Demo passport issuance disabled; production passport issuers onboarded, allowed and rotated.
- [ ] Privacy passport revocation/status policy defined and implemented.
- [ ] `RIVICQ_ENCLAVE_PRIVATE_JWK` and `RIVICQ_ENCLAVE_SIGNING_KEY` set to operator-custodied keys, or the confidential routes disabled.
- [ ] Shared replay store for sealed envelope sessions deployed (current cache is per instance).
- [ ] eIDAS QTSP contract, trust anchors, credentials and legal interpretation in place before enabling the connector.
- [ ] TON ownership-proof flow added and reviewed before any value-bearing action; read-only observation alone is insufficient.
- [ ] Cloudflare edge rate limiting/WAF configured if deployed on Workers; Redis is not used on Workers.
- [ ] DID hosting/resolution policy defined if did:web documents are advertised.

## 5. Deployment verification (when executed)

- [ ] `GET /api/v1/health` returns `status: ok`.
- [ ] `GET /api/v1/protocol` reports correct versions and limitations.
- [ ] `verificationMs` present on verify responses.
- [ ] `x-request-id` present on all responses.
- [ ] `cache-control: no-store` on API responses.
- [ ] 405 includes `allow`.
- [ ] 413 triggers above 96 KiB.
- [ ] 422 includes bounded `details`.
- [ ] 429 includes `retry-after`.
- [ ] Malformed JSON returns `INVALID_JSON`.
- [ ] Tampered proof returns `valid: false`.
- [ ] Docs pages render with synced Markdown.
- [ ] `GET /api/v1/standards` reports expected configuration, auth and rate-limit backend state.
- [ ] `POST /api/v1/standards/bsi/check` returns findings and disclaimer.
- [ ] eIDAS route returns 503 when unconfigured, and a marked external response when configured.
- [ ] External-service routes return 401 without credentials and 200 with a valid API key/Keycloak token when the gate is enabled.
- [ ] TON route accepts a valid address, rejects a bad checksum and reports `ownershipProven: false`.
- [ ] No secrets in client bundles or logs.
- [ ] Demo issuance blocked or gated as intended.
- [ ] Trusted proxy overwrites forwarding headers.
- [ ] TLS chain valid; CSP/HSTS headers present.
- [ ] Shared limiter returns 429 after the configured burst.
- [ ] Rollback to previous image succeeds.

Smoke evidence (2026-12-14): 24/24 checks passed against the local production server and against the deployed development, staging and production Workers on the temporary Cloudflare preview account. Covered: health, protocol, standards, eIDAS 503, malformed JSON, 413, 422 details, 405 with `allow`, tampered presentation `valid: false`, demo issuance warning header, CSP/HSTS/nosniff/frame headers, docs rendering and TON bad-address rejection. The 429 with `retry-after` path was verified on the local server with `RIVICQ_RATE_LIMIT_PER_MINUTE=10`. External-route 401 enforcement, live TON observation, shared Redis limiter, TLS/custom domain and rollback were not re-run in this pass.

Enterprise smoke evidence (2026-12-23, local production build with fresh SQLite): `scripts/enterprise-smoke.mjs` **43/43** checks and `scripts/enterprise-ui-smoke.mjs` **26/26** checks with 0 uncaught page errors. Covered: signup/login/logout, session/CSRF headers, issuer registration and signed status-list token, policy/verifier lifecycle, issuance, valid selective-disclosure verification without DOB echo, replay/nonce/tamper rejection, scoped/revoked API keys, credential revocation (`credential_revoked`), audit contents without attribute values, compliance report (auth/RBAC, framework filters/aliases, unknown-framework 422, method 405, evidence accuracy, no email/attribute/key leakage), auditor read-only UI, compliance dashboard rendering, and raw SQLite-file canary scan. Cloudflare staging/production and live D1 were **not** exercised in this pass.

## 6. Commands to run

```bash
npm ci
npm run typecheck
npm run test:all
npm run lint
npm run build
docker build -t rivicq-protocol:0.2.0-pilot.1 .
```

Suggested content sweep:

```bash
grep -RniE "audit(ed)?|certified|groth16|post-quantum|quantum-safe|baFin|eidas|production-ready" \
  README.md docs apps/web/src packages --include='*.md' --include='*.ts' --include='*.tsx'
```

Inspect every hit. Negations are fine; unsupported positive claims are not.

## 7. Known blockers at this release

| Blocker | Impact | Owner |
| --- | --- | --- |
| No third-party audit | Cannot claim audited or production trust; compliance report remains self-assessment | Security |
| No live Cloudflare staging/production verification in this environment (no credentials) | Workers/D1 path is tested only through a SQLite-shaped D1 adapter | Operations |
| No external KMS/HSM or master-key rotation tooling | Issuer keys are software-sealed under an environment master key; host + key compromise exposes them | Platform |
| No MFA/SSO, login lockout, password reset, email delivery or session inventory | Password-only accounts; invites delivered manually; brute-force bounded mainly by PBKDF2 cost and rate limit | Platform |
| No tamper-evident audit log, hash chain, WORM storage or SIEM export | DB administrators or a compromised app can alter/delete audit rows | Platform |
| SQLite single writer / no HA or tested backup restore | Availability and scale bounded; D1 or managed Postgres with restore drills required | Platform |
| Public core API limits remain | Per-instance challenge/envelope replay caches, local-simulation enclave, demo issuers, no privacy-passport revocation or production key management | Protocol |
| Legal/commercial drafts | Pricing is a proposal; Impressum, DPA, terms and compliance-report framework mappings need counsel review | Legal |
| No GitHub API token / `gh` in this environment | Branch pushed over SSH and compare URL provided; pull request, Dependabot PRs and remote repository settings must be handled by the account owner | Account owner |
| GitHub remote settings not applied/verified here | Branch protection, environment approval gates, Pages source (`gh-pages`), Actions permissions and security features need owner action; checklist is in `.github/GITHUB_SETUP.md` | Account owner |
| No production issuer / customer evidence | Only synthetic demo credentials and local benchmarks exist | Product |

(Resolved since the previous revision: enterprise RBAC/tenant isolation, credential revocation, persistent SQLite/D1-backed storage, audit trail, compliance report and SSH branch push are implemented and verified locally; the legacy `crosschain-hub` remains unsupported and out of scope.)

## 8. Sign-off

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Engineering | — | Pending release verification | — |
| Security | — | Pending audit | — |
| Product | — | Pending | — |
| Legal | — | Pending licensing review | — |

This table must not be filled with placeholder approvals. Leave blank until real sign-off occurs.
