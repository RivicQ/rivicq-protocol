# Enterprise security & threat model

This document describes the security posture of the RivicQ Enterprise control plane (`enterprise/`, `/enterprise`, `/api/enterprise/v1`). It is written for pilot customers, reviewers and future auditors. It is **not** an audit report: no independent assessment has been performed.

> **Bottom line.** The pilot implements real access control, tenant isolation, single-use verification challenges, sealed issuer keys, CSRF protection, quotas and an audit trail, and those properties are covered by automated tests. It does **not** yet include external KMS/HSM, SSO, tamper-evident audit storage, live-verified D1 deployment, multi-region high availability or an independent audit. The compliance report is an automated, evidence-backed **self-assessment** that explicitly lists these gaps — it is not a certification. Do not process regulated identity data or production secrets through it.

## Assets and trust boundaries

| Asset | Where it lives | Protection |
| --- | --- | --- |
| Holder attribute values and openings (vault) | Client browser only during issuance/verification | Never sent to the enterprise server at verification; returned once at issuance; **not persisted** (verified by tests and DB scan) |
| Issuer private keys (software provider) | Sealed in `issuer_keys` table | AES-256-GCM with HKDF-SHA256 key derived from `RIVICQ_ENTERPRISE_MASTER_KEY`; context binds org/issuer/key id; plaintext only in memory during signing |
| User passwords | `users.password_hash/salt` | PBKDF2-SHA256, 310,000 iterations, 16-byte salt, constant-time verification |
| Session tokens | HttpOnly cookie `rq_ent_session` | HMAC-SHA256-signed opaque token; session ID looked up server-side with expiry and revocation; `Secure` on HTTPS; `SameSite=Lax` |
| CSRF token | Readable cookie `rq_ent_csrf` + `x-rivicq-csrf` header | Double-submit with constant-time compare for cookie-authenticated mutations |
| API keys | Displayed once; hash + prefix in `api_keys` | SHA-256 hash, optional scopes, role ceiling, expiry, revocation, last-used tracking |
| Invitation tokens | Displayed once; hash in `users.invite_hash` | SHA-256 hash, single use, 72-hour expiry, minimum 12-character password on acceptance |
| Trust policies / issuers / verifiers / credentials metadata | SQL database | Tenant-scoped queries (`org_id` on every access), role checks in service layer |
| Audit events | `audit_events` table | Append-only via API, allowlisted metadata, no attribute values, scoped reads by `audit.read` |
| Compliance report (derived view) | Computed on read from organisation-scoped aggregates | Requires `audit.read`; counters/flags/statuses only — no emails, names, attribute values, vaults, holder keys, API tokens or audit metadata; never persisted and creates no audit events |
| Master key / session secret | Environment / platform secrets | Not in code or repo; `RIVICQ_ENTERPRISE_MASTER_KEY` required for issuer operations; session secret required in production (≥24 chars) |

### Boundaries

1. **Browser ↔ HTTP API.** Untrusted client input on every endpoint. Protected by schema validation (zod), 96 KiB body cap, rate limiting, session+CSRF or API-key auth, RBAC, project scoping, organisation scoping, and security headers (`no-store`, `noindex`, `x-request-id`). The console is rendered outside the public app shell and has its own `noindex` metadata.
2. **API ↔ Domain service.** `EnterpriseService` is the authority: every public method calls `authorize(actor, permission)` and scopes queries by `actor.orgId`. Route handlers never bypass the service to touch the store directly.
3. **Domain ↔ Persistence.** Tenant-scoped SQL. Challenge consumption and status-list bit updates are atomic/optimistic. Every credential/holder mutation is preceded by an org-scoped lookup.
4. **Operator ↔ Secrets.** Master key and session secret are trusted operator-supplied secrets. Anyone with the master key and database access can unseal issuer keys, so host/secret-manager compromise is in scope for the deployment threat model.
5. **Verifier ↔ Holder.** The verification contract is the protocol-core presentation: the holder proves knowledge of the credential and disclosed attribute openings bound to the single-use nonce. The server trusts `@rivicq/protocol-core` cryptographic verification, its own issuer-key registry, policy rules and status bits.

## Threat model (STRIDE-style summary)

| Threat | Mitigation in this pilot | Residual risk / status |
| --- | --- | --- |
| Cross-tenant data access | Every store method is org-scoped; actor org ID comes from the session/API key, never from the request body; cross-org entity IDs are looked up within the actor's org and return 404 | Covered by tests (tenant isolation, cross-org challenge). No row-level security in DB; depends on application correctness |
| Privilege escalation / role abuse | `ROLE_RANK` forbids granting a role above your own; only owners grant owner; admins cannot change or disable owners; the last active owner cannot be demoted or disabled (`409 LAST_OWNER`); scoped API keys intersect role permissions with scopes; disabling a user invalidates their sessions at validation | Covered by tests. Admin and owner share full permissions in this pilot (no four-eyes separation); ownership handover needs a second owner first |
| Replay of a valid presentation | Challenge nonce is 32 random bytes, stored only as SHA-256 hash, single-use via conditional `UPDATE ... WHERE consumed_at IS NULL AND expires_at > ? AND nonce_hash = ?`; replay returns `409 CHALLENGE_CONSUMED`; audit records `verification.replay_rejected` | Covered by unit tests, two-replica race test on SQLite, HTTP/UI smoke. Requires shared database in multi-instance deployments (D1 or future Postgres) |
| Nonce mismatch / presentation substitution | Constant-time nonce-hash compare, audit `verification.nonce_mismatch`; protocol-core binds the nonce into the presentation signature | Covered by tests and HTTP smoke |
| Credential tampering / forged disclosure | Protocol-core verifies signatures, commitment roots and openings; server checks issuer key is trusted and active; tamper tests | Covered by tests. Core cryptography is not independently audited |
| Revoked or expired credential acceptance | Revocation sets credential status and status-list bit; verification checks record and bit for `requireStatusList` policies; issuer disable blocks all its credentials | Covered by tests. If a policy sets `requireStatusList: false`, only the credential record status is checked. Status-list token freshness depends on verifier caching (1-hour token expiry) |
| CSRF on cookie sessions | Double-submit cookie+header with constant-time compare for all non-GET session mutations; `SameSite=Lax` | Covered by HTTP smoke (`403 CSRF_FAILED`) |
| Session theft/fixation | HttpOnly cookie (`Secure` on HTTPS), server-side session record with TTL, logout revocation, session lookup rejected when the user or organisation is disabled/expired; no session ID in URLs; CSRF required for state changes | No session rotation on role change (role is read fresh from the user on every request), no admin-wide session list/revoke UI; users can only sign out their current session |
| Brute force / credential stuffing | PBKDF2 310k cost; generic login errors; per-IP rate limit (60/min default) | No account lockout, MFA or breached-password checks. Rate limit is per process unless Redis is configured |
| API key leakage | Shown once; only SHA-256 hash stored; prefix for identification; scopes, role ceiling, expiry, revocation | No automatic rotation or anomaly detection; keys share the per-IP rate limit |
| Invitation abuse | Hashed single-use token, 72-hour expiry; existing active members of the org with the same email cannot be re-invited; accepting requires password setup | Invite links are delivered manually; treat them as bearer tokens until used |
| SSRF / injection | No outbound HTTP calls from the enterprise service; all SQL uses bound parameters (no string interpolation of user values); requests go through Next.js route handlers only | SQL is dialect-tested on SQLite and via the D1-shaped fake; no raw user SQL |
| DoS via oversized or expensive requests | 96 KiB body cap, 52-week/16-attribute schema caps, body zod validation, rate limit, daily quotas, challenge TTL, bounded status-list size (≤131,072 bits), audit `limit ≤ 500` | Verification does secp256k1 + Poseidon work per request; no WAF/Turnstile or request-time budget in-app. Edge protection is a deployment control |
| Error message information leakage | Login failures are generic; unexpected errors return `INTERNAL_ERROR` with request ID and log details server-side; enterprise errors return structured codes without secrets | Core verification failure reasons (e.g. attribute-name mismatch) are returned to the caller by design; audit reasons strip quoted values |
| PII / attribute leakage through logs or DB | Structured logs contain no emails or attributes; audit metadata allowlist + reason sanitiser; vault never persisted; session stores hashed IP/UA only | Email addresses live in `users` (necessary) and appear in organisation member listings; no log-scrubbing test for arbitrary request bodies (bodies are not logged) |
| Key management compromise | Issuer keys sealed with AES-GCM; master key from environment | **Gap:** no HSM/external KMS, no envelope keys per org, no master-key rotation/re-wrap tooling, no protection if the host and master key are both compromised |
| Audit tampering | Append-only application design, per-org scoping | **Gap:** no hash chain, WORM or external log sink; DB administrators or a compromised app can modify events |
| Overstated compliance / framework claims | Compliance report is explicitly `assurance: "self-assessment"` with disclaimer and limitations; every control returns concrete evidence, explicit gaps and `met`/`partial`/`not_met`/`not_applicable`; pilot overall is `gaps_identified`; mappings are labelled indicative; read access requires `audit.read`; unknown framework ids return `422 UNKNOWN_FRAMEWORK` | **Residual:** mappings are not legal advice, clause-level conformity or an independent audit; the report derives from stored state and does not verify that state independently |
| Dependency / supply chain | CI runs tests, lint, typecheck, npm audit (existing security workflow), OpenSSF Scorecard workflow | No SBOM/provenance signing specific to the enterprise package; no third-party audit |

## Implemented controls mapped to code

| Control | Code |
| --- | --- |
| Role → permission matrix; scope narrowing for API keys | `enterprise/src/rbac.ts` |
| Role hierarchy, last-owner guard, session rejection on disable | `enterprise/src/service.ts` (`assertRoleAuthority`, `assertNotLastOwner`, `updateMemberRole`, `setMemberStatus`, `session`) |
| Password hashing / verification, session token signing, API key hashing, AES-GCM sealing, detached signatures | `enterprise/src/crypto.ts` |
| Atomic challenge consumption, optimistic status-list updates, tenant-scoped SQL | `enterprise/src/store.ts` |
| Verification pipeline ordering, policy checks, audit metadata sanitisation | `enterprise/src/service.ts` (`verifyPresentation`, `evaluatePresentation`, `audit`, `safeMeta`, `sanitizeAuditReason`) |
| Compliance report evaluation, framework alias validation/filtering, evidence/gap derivation, no-PII snapshot | `enterprise/src/compliance.ts`; aggregates in `enterprise/src/store.ts` (`auditTotals`, `verificationOutcomes`); authorization in `enterprise/src/service.ts` (`complianceReport`) |
| HTTP wrapper: CSRF, auth selection, rate limit, body cap, no-store/noindex, error envelope, request logging | `apps/web/src/lib/server/enterprise-http.ts` |
| Fail-closed store/secret configuration, D1 schema init | `apps/web/src/lib/server/enterprise.ts` |
| Console server-state gatekeeping (UI hides controls, service enforces) | `apps/web/src/components/enterprise/**` |

## Verification evidence

Run in this repository (see [Enterprise platform](ENTERPRISE_PLATFORM.md) for commands):

- **`npm run test:enterprise` — 35 tests across 5 files**
  - `rbac.test.ts`: role/permission matrix, scope narrowing, role authority rules.
  - `issuer-verification.test.ts`: issue → verify, selective disclosure, key rotation keeping old credentials valid, disabled issuers rejected, tampered presentation, nonce mismatch, revocation via signed status list, required attributes, replay rejection, two-service concurrent replays with exactly one winner, cross-org challenge isolation.
  - `security.test.ts` (11 tests): tenant isolation, role boundaries and privilege-escalation attempts, last-active-owner protection, session/cookie/CSRF behaviour, API-key scope/revocation/tampering, password/session/invite token handling, single-use invites, disabled organisation/session, quotas, and a **privacy canary** that scans every table for holder attribute values, vault openings and key material.
  - `d1.test.ts`: schema init + full issue/verify/replay/revoke flow through a D1-shaped driver backed by SQLite.
  - `compliance.test.ts` (7 tests): pure evaluator baseline statuses/counts; owner continuity and API-key hygiene flags; issuer key custody/lifecycle/algorithm statuses (including `not_applicable`); verification outcome aggregation and audit-action evidence; framework filtering, alias normalization and `UNKNOWN_FRAMEWORK`; service integration over the full issue → verify → replay → revoke flow asserting report inventory/outcomes, honest `not_met` controls, `audit.read` RBAC (developer `403`, auditor allowed, scoped key allowed, `org.read`-only key `403`) and absence of owner emails, attribute names/values, vaults and holder key material in the serialized report.
- **`scripts/enterprise-smoke.mjs` — 43 HTTP checks** against the production Next build: signup, cookies (`HttpOnly`, `SameSite=Lax`), no-store/noindex, issuer registration, secp256k1 public key format, policy lifecycle, verifier binding, issuance, status-list token, valid verification with only `age_over_18` disclosed, no DOB echo, replay `409`, wrong nonce `409`, tampered value rejected, CSRF `403`, scoped API key allow/deny/revoke, revocation, audit contents and privacy, compliance report (200 self-assessment with 13 controls/6 frameworks, evidence accuracy after revocation, no email/attribute/key leakage, `?framework=GDPR`, alias/multi-framework normalization, unknown framework `422 UNKNOWN_FRAMEWORK`, unauthenticated `401`, unsupported method `405`, developer role-ceiling `403`, auditor `audit.read` key `200`, revoked key `401`), login/logout, and a raw SQLite-file scan for attribute values, vault content and holder private key.
- **`scripts/enterprise-ui-smoke.mjs` — 26 browser checks** in headless Chromium: unauthenticated gate, signup, issuer key display, policy publish, verifier binding, in-browser holder key generation, issuance one-time vault, verification accept, result card excludes DOB, revocation + rejected verification (`credential_revoked`), audit log content/filter, **compliance dashboard (disclaimer, 13 controls, framework coverage, gaps, rejection reasons, evidence/persistence, no DOB/owner email)**, invitation link generation, invited auditor activation, auditor read-only enforcement (including viewing compliance without a not-permitted state), sign-out, and zero uncaught page errors.
- **Benchmarks**: see `benchmarks/` and the status report in `project/FINAL_REPORT.md` for measured timings and their method.

## Gaps and audit-readiness plan

Before an external audit or production use, the following are recommended (mapped to status in `project/FINAL_REPORT.md`):

1. **Independent security review** of `enterprise/`, the Next.js integration and the protocol core, plus a penetration test of the deployed staging environment.
2. **External KMS/HSM** (or per-tenant envelope encryption with rotation and re-wrap tooling) for issuer keys; remove software-only signing from production scope or formally accept the risk.
3. **Verified persistence path**: exercise D1 live or provide a managed SQL driver, with backups, restore drills and multi-replica challenge-atomicity tests against the real database.
4. **Tamper-evident audit**: hash-chained audit records, streaming export (e.g. append-only object storage/SIEM) and retention policy.
5. **Account protections**: MFA/WebAuthn for owners/admins, login lockout/backoff, session inventory and admin revocation, SSO/SAML/OIDC, invite email delivery.
6. **Privacy hardening**: formal review of status-list correlation (random bit index is partial mitigation), credential revocation timing, rate-limit tuning with shared Redis/WAF, and log/PII scrubbing tests.
7. **Data protection**: DPA, retention/deletion workflow (including org off-boarding), data residency, incident response runbook and security contact in the console/legal surface.
8. **Assurance**: reproducible builds/provenance, SBOM, third-party dependency review, and a published security whitepaper with audit results before any "audited" claim is made.

## Responsible disclosure

Report vulnerabilities privately through the repository's security policy (`SECURITY.md`) or the security contact listed there. Do not open public issues for exploitable findings. Include the affected endpoint or module, reproduction steps against a staging/test environment, and impact. Do not test against other customers' organisations or data.
