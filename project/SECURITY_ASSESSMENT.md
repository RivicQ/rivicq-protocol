# RivicQ Enterprise — Internal Security Assessment

**Date:** 2026-12-22
**Assessor:** Internal engineering review (same team that built the feature)
**Scope:** `enterprise/` (`@rivicq/enterprise`), `apps/web/src/lib/server/enterprise.ts`, `enterprise-http.ts`, 26 routes under `/api/enterprise/v1`, console under `/enterprise`, the evidence-backed compliance report (`enterprise/src/compliance.ts`, `GET /api/enterprise/v1/compliance`), deployment config (`wrangler.jsonc`, environment variables), and docs/claims about the above. The MIT protocol core was reviewed in earlier documents (`docs/SECURITY_REVIEW.md`, `docs/PROTOCOL_AUDIT.md`); its crypto was not re-audited here.

> **This is not an independent audit or penetration test.** It is an internal design/code/test review. No third party has validated the cryptography, the enterprise control plane or any deployment. Do not represent this document as an audit.

---

## 1. Method

1. **Threat model and trust-boundary review** across browser ↔ API ↔ service ↔ store ↔ operator secrets (`docs/ENTERPRISE_SECURITY.md`).
2. **Code walkthrough** of RBAC, session/CSRF/API-key auth, tenant scoping, issuer key sealing, challenge consumption, verification pipeline, quotas/audit and error handling.
3. **Automated tests:** 35 enterprise tests (RBAC 6, issuer/verification 9, security 11, D1 adapter 1, compliance 7) plus existing core/web tests.
4. **Black-box HTTP testing:** 43-check enterprise smoke against the production Next build (`scripts/enterprise-smoke.mjs`), including CSRF, replay, tamper, scoped keys, revocation, audit privacy, the compliance report (auth/RBAC, framework filters/aliases, unknown-framework `422`, method `405`, evidence accuracy and PII non-leakage) and a raw SQLite-file canary scan.
5. **Browser testing:** 26-check headless Chromium walkthrough (`scripts/enterprise-ui-smoke.mjs`), including role-based UI read-only checks, compliance dashboard evidence/gap rendering and page-error capture.
6. **Concurrency testing/benchmark:** two services sharing SQLite, 8 concurrent attempts per challenge over 20 trials → exactly one acceptance per trial (140 `CHALLENGE_CONSUMED`, 0 unexpected).
7. **Configuration review:** production fail-closed secrets and DB path, D1 binding, cookies (`Secure` behind HTTPS), rate limiting, body cap, headers (`no-store`, `noindex`).
8. **Documentation accuracy review:** cross-checked claims against implementation; corrected overstatements (see findings).

---

## 2. Summary of results

**Implemented and verified controls**

- Tenant isolation on every store query by `orgId`; cross-org entity IDs return not-found; verifier cannot attach a foreign policy.
- RBAC with role ceiling (`ROLE_RANK`), owner-only granting of owner, admins cannot manage owners, self-disable blocked, **last active owner protected (`409 LAST_OWNER`)**, scoped API keys intersect role permissions and never widen them.
- Password hashing PBKDF2-SHA256 310,000 iterations with per-user salt and constant-time verification; generic login error; session revocation on logout; disabled users/orgs fail session validation; single-use invite tokens (hashed, 72h expiry, ≥12-char password); JWT-free opaque HMAC session tokens (`<id>.<mac>`).
- Session CSRF defense via double-submit cookie + `x-rivicq-csrf` header on all session-authenticated non-safe methods; missing header → `403 CSRF_FAILED`; API-key requests are not cookie-authenticated and bypass CSRF.
- API keys shown once, stored as SHA-256 hash + prefix, optional scopes, role ceiling, expiry, revocation, last-used timestamp.
- Issuer private keys sealed with AES-256-GCM using HKDF-SHA256-derived per-key context (`orgId:issuerId:keyId`), random IV; never logged or returned (only registration/rotation returns private key once with `x-rivicq-sensitive` response header); rotation preserves verification of older credentials; disabled issuers rejected for new operations; rotation transactional.
- Single-use challenges: 32 random bytes nonce, stored as SHA-256 hash, TTL, conditional atomic UPDATE; replay rejected `409 CHALLENGE_CONSUMED` and audited `verification.replay_rejected`; wrong nonce `409 NONCE_MISMATCH`; cross-org challenge rejected.
- Verification pipeline: protocol-core presentation verification, issuer trust + status, policy rules (allowed issuers/schemas, required attributes, status-list requirement), revocation/expiry, disclosed-attribute names only.
- Holder attribute vaults, witness values and private keys never persisted server-side (unit canary across all tables + raw SQLite file scan in HTTP smoke).
- Request hardening: 96 KiB body cap (`413`), Zod validation (`422`), structured error envelope with request ID, `Cache-Control: no-store`, `X-Robots-Tag: noindex`, `x-request-id`, PII-free structured logs (no bodies/tokens/emails/attributes; only hashed IP/UA in DB), sanitised audit reason (quoted values stripped), rate limiting and daily quotas (`429`).
- Store/config fail-closed: production requires `RIVICQ_ENTERPRISE_SESSION_SECRET` ≥24 chars and (`RIVICQ_ENTERPRISE_STORE=d1` with `ENTERPRISE_DB`, or explicit SQLite path); D1 schema initialised at startup with contained `503 ENTERPRISE_STORE_UNAVAILABLE` errors.
- Compliance report (`GET /api/enterprise/v1/compliance`): read-only evaluation derived from organisation-scoped stored state (members, issuers/keys, policies, verifiers, credentials, API keys, audit aggregates and `verification.completed` outcomes by reason); requires `audit.read`; no state mutation and no new audit events; response carries only counters/flags/statuses — never emails, names, attribute values/names, vaults, holder keys, API tokens or audit metadata. Explicitly labelled `assurance: "self-assessment"` with disclaimer/limitations; controls report `met`/`partial`/`not_met`/`not_applicable` with concrete evidence and gaps; overall is `gaps_identified` for the pilot because `ACC-02`, `CRY-01`, `PRV-03`, `AUD-02`, `AST-01` and `RES-01` are not met. Unknown framework ids fail closed with `422 UNKNOWN_FRAMEWORK`; aliases and repeatable/comma filters normalize to a fixed canonical order. Framework mappings are indicative, not legal advice or certification.

**Not implemented / residual gaps** — see §4. The most material are: no independent audit, no HSM/external KMS, no MFA/SSO, non-tamper-evident audit, unverified live D1/Cloudflare deployment, in-memory rate limiter unless Redis configured, SQLite single-writer, status-list privacy residual.

---

## 3. Findings

Severity reflects practical risk in the current pilot posture (pre-production, synthetic data, no live hosted deployment). Status values: `Fixed`, `Accepted (pilot)`, `Open`, `Blocked`.

| ID | Severity | Finding | Evidence / impact | Status |
| --- | --- | --- | --- | --- |
| F-01 | **High** | D1 driver path did not initialise the schema | On Workers with `ENTERPRISE_DB`, first query would fail (missing tables) or behave unpredictably. Found during review of `createD1Driver` usage. | **Fixed** — `createDriver()` calls idempotent `ensureSchema` after `createD1Driver` and maps failure to `503 ENTERPRISE_STORE_UNAVAILABLE`; D1-shaped adapter test covers schema + issue/verify/replay/revoke. Live D1 still unverified. |
| F-02 | **High** | Last active owner could be demoted or disabled | A sole owner could self-demote to a non-owner role or be left with no active owner, locking organisation administration (availability/governance). | **Fixed** — `assertNotLastOwner` → `409 LAST_OWNER` on role change from owner or disabling an active owner; tests cover self-demotion block and handover with second owner. |
| F-03 | Medium | Overstated documentation claims | `ENTERPRISE_PLATFORM.md` described a `rqsl_` token prefix (actual format `<base64url>.<sig>`) and claimed sessions were revoked on disable and a last-owner guard existed before it was implemented. Misleading security docs are a governance risk. | **Fixed** — docs corrected (token format + `verifyStatusListToken`; disabled users' sessions rejected at validation, rows not deleted; last-owner guard now real and tested). |
| F-04 | Medium | Default rate limit (60/min per IP) too low for console/API usage and tests | Normal browser/API bursts return `429`, causing availability failures during onboarding/pilots. | **Accepted / documented** — smoke/UI runs use `RIVICQ_RATE_LIMIT_PER_MINUTE=600`; deployment docs explain tuning and WAF rules. No adaptive limiter implemented. |
| F-05 | Medium | No external KMS/HSM; master key compromise exposes issuer keys | Anyone with DB + `RIVICQ_ENTERPRISE_MASTER_KEY` can unseal issuer signing keys; no key rotation/re-wrap tooling for master key; external signer path returns `501 EXTERNAL_SIGNER_REQUIRED`. | **Open (roadmap)** — documented in security/deployment docs; approval gate before production; KMS add-on planned. |
| F-06 | Medium | No MFA, SSO, login lockout, email verification, password reset or session inventory | Password-only owner/admin accounts; no email delivery for invites; no way to list/revoke other sessions; brute-force limited mainly by per-IP rate limit (per-process unless Redis). | **Open (roadmap)** — pilot accounts should use strong generated passwords; SSO/MFA on roadmap; docs list as gaps. |
| F-07 | Medium | Audit log is append-only in application, not tamper-evident | A DB administrator or compromised app can alter/delete `audit_events`; no hash chain, WORM storage or streaming export. | **Open (roadmap)** — SIEM/hash-chain export planned; not sold as tamper-proof. |
| F-08 | Medium | Live Cloudflare D1/Workers deployment not verified | D1 behaviour (batch semantics, limits, binding availability in OpenNext) is tested only through a D1-shaped fake over SQLite. A deployment-time failure is plausible. | **Blocked** — no Cloudflare credentials/account access; `wrangler.jsonc` has commented instructions only; staging smoke checklist in deployment doc. |
| F-09 | Low–Medium | Rate-limit fallback is per-process memory | Multiple replicas/Isolates can each allow the limit; default 60/min per IP can also create a shared-IP DoS against legitimate users. | **Accepted** — docs require `RIVICQ_REDIS_URL` for multi-replica and edge WAF rules; quotas add a second bound. |
| F-10 | Low–Medium | SQLite single-writer and local-disk durability | Concurrent writes serialize; no HA/failover; backup is operator responsibility. Multi-replica challenges are atomic via conditional UPDATE, but throughput is bounded by one writer. | **Accepted (pilot)** — documented; D1 or managed Postgres for scale/hosted. |
| F-11 | Low | Status-list privacy residual | Random bit index reduces but does not eliminate correlation leakage; a signed status-list token per issuer reveals list freshness/size to verifiers. | **Accepted** — documented; policy can disable status-list requirement for low-risk cases; larger list sizes configurable. |
| F-12 | Low | Invitations delivered manually as bearer links | No email delivery; link must be transmitted securely; 72h single-use + hashed storage limit exposure. | **Accepted (pilot)** — manual delivery documented; email delivery planned. |
| F-13 | Low | CSRF token cookie is readable by JavaScript by design | Required for double-submit; XSS would defeat CSRF. Mitigated by React escaping, no raw HTML injection from user data (audit/display review), strict CSP in `next.config.mjs`, and short-lived sessions. | **Accepted** — standard double-submit trade-off; no XSS found in review/tests. |
| F-14 | Low | No dedicated enterprise readiness/health endpoint | Operators can probe `/api/enterprise/v1/auth/session` (401 = healthy, 503 = store/config failure) but no dedicated endpoint exposes config/D1 status. | **Accepted** — documented workaround; health route optional improvement. |
| F-15 | Low | No per-account lockout / velocity checks | Password and invite endpoints rely on IP rate limiting; distributed guessing is partially bounded by PBKDF2 cost (310k) and rate limit. | **Accepted (pilot)** — strong passwords + Redis/WAF in production; monitor `401` spikes. |
| F-16 | Info | Session tokens not rotated on role change | Role is read from the user row on every request, so privilege reductions take effect immediately; session ID stays the same. Logout/expiry/disable revoke access. | **Accepted** — no rotation needed for correctness; session inventory/rotation is roadmap. |
| F-17 | Info | Software-sealed issuer key briefly in process memory | Necessary for signing with software provider; no zeroisation guarantee in JS. | **Accepted** — KMS/HSM roadmap removes this class. |
| F-18 | Low | `crosschain-hub/target/` build artifacts untracked in working tree | Risk of accidental commit of build output; no security impact. | **Fixed** — `/crosschain-hub/target/` added to `.gitignore`; build output excluded from commits. |
| F-19 | Low | Compliance report initially mapped raw audit totals under the wrong snapshot key and the console did not display rejection reasons | `audit.totalEvents` was undefined so `AUD-01` evaluated `not_met` despite audit events; typecheck also rejected optional `undefined` evidence fields in `not_applicable` branches. UI summary lacked the `credential_revoked` evidence shown in the API. Caught by typecheck/unit tests during implementation. | **Fixed** — service maps `{ totalEvents: audit.total, byAction }`, evidence branches provide concrete values, console lists `rejectionReasons`; unit/HTTP/UI smokes assert accuracy. |

---

## 4. Control-to-code map (updated)

| Control | Implementation |
| --- | --- |
| Permissions and scope narrowing | `enterprise/src/rbac.ts` |
| Password/session/API-key/invite hashing; AES-GCM sealing; detached signatures | `enterprise/src/crypto.ts` |
| Tenant scoping, atomic challenge consumption, optimistic status list, D1/SQLite drivers, `ensureSchema` | `enterprise/src/store.ts`, `enterprise/src/db.ts` |
| Verification ordering, policy evaluation, replay audit, last-owner guard, audit sanitisation, compliance report authorization/snapshot | `enterprise/src/service.ts` (`verifyPresentation`, `assertNotLastOwner`, `sanitizeAuditReason`, `complianceReport`) |
| Compliance evaluator, framework catalog/aliases, control evidence and gaps; audit/outcome aggregates | `enterprise/src/compliance.ts`; `enterprise/src/store.ts` (`auditTotals`, `verificationOutcomes`) |
| HTTP auth modes, CSRF, body cap, rate limit, headers, logging, error mapping | `apps/web/src/lib/server/enterprise-http.ts` |
| Fail-closed config, D1 schema init, singleton cache | `apps/web/src/lib/server/enterprise.ts` |
| Role-gated UI | `apps/web/src/components/enterprise/**` |
| WAF checklist/rules | `scripts/cloudflare-harden.mjs` |
| Deployment gates/runbook/docs | `docs/ENTERPRISE_DEPLOYMENT.md`, `project/DEPLOYMENT_RUNBOOK.md` |

---

## 5. Test evidence summary

| Suite | Result |
| --- | --- |
| `npm run test:all` | 50 core + 35 enterprise + 21 web = 106 PASS |
| `scripts/enterprise-smoke.mjs` (prod build, fresh SQLite) | 43/43 PASS including compliance auth/RBAC/filter/privacy checks and DB canary |
| `scripts/enterprise-ui-smoke.mjs` (headless Chromium) | 26/26 PASS (incl. compliance dashboard and auditor read-only), 0 page errors |
| Concurrency test (`issuer-verification.test.ts`) and benchmark | Exactly one winner under concurrent replay; all others `CHALLENGE_CONSUMED`; 0 unexpected |
| Static checks | `typecheck`, `lint`, `build`, Pages build (27 docs) PASS |
| Benchmarks | core 17 cases, browser 7 cases, enterprise 8 cases + concurrency; see reports |

---

## 6. Open items by priority

**P0 — before any production customer or real personal data**
1. Independent security review/penetration test of `enterprise/`, API/console and deployment.
2. Live staging deployment (Cloudflare or approved managed host), D1/Postgres verification, backup/restore drill and load test.
3. External KMS/HSM (or formal risk acceptance) for issuer signing keys; master-key rotation procedure.
4. Legal/DPA/terms/Impressum completion and incident-response contacts.

**P1 — before hosted Business tier**
5. MFA/WebAuthn for owners/admins, login backoff, session inventory/revocation, SSO (OIDC/SAML).
6. Tamper-evident audit (hash chain) and SIEM export/retention.
7. Shared Redis rate limiter + edge WAF rules applied and tested.
8. Dedicated enterprise readiness check and structured alerting.

**P2 — hardening/roadmap**
9. Email delivery for invites and password reset.
10. Status-list privacy analysis with real verifier caching model; consider larger bit lengths/threshold policies.
11. Provenance/SBOM for enterprise package; dependency review; reproducible builds.
12. Add per-account anomaly detection and API-key rotation reminders.
13. Legal review of the compliance report's framework mappings, disclaimer and any customer-facing use; keep it labelled self-assessment and never as a certification or audit opinion.

---

## 7. Conclusion

For a pilot using synthetic data in a controlled environment, the enterprise layer now has a coherent, tested security baseline: real tenant isolation, RBAC with last-owner protection, single-use challenges verified under concurrency, sealed issuer keys, browser-only vaults, CSRF/API-key controls, audit and privacy canaries. The **absence of an independent audit, hardware-backed keys, MFA/SSO and verified hosted deployment** keeps the overall assurance at **pre-audit pilot**, not production. The status report (`project/FINAL_REPORT.md`) and public docs reflect this accurately.
