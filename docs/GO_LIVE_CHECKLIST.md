# Go-Live Checklist

**Applies to:** v0.1.0-rc.1
**Rule:** A checked box requires evidence. Do not check boxes based on intent.

## 1. Release candidate gate

| Item | Status | Evidence required |
| --- | --- | --- |
| Core cryptography implemented (no mocks) | ✅ Done | `packages/core/src/*`, `SECURITY_REVIEW.md` |
| Negative/tamper tests | ✅ Done | 26 Vitest tests |
| Web typecheck | ✅ Done | `npx tsc -p apps/web --noEmit` |
| Full workspace typecheck | ✅ Done | `npm run typecheck` passes |
| Full test run | ✅ Done | `npm run test:all`, 26 passing |
| ESLint | ✅ Done | `npm run lint` passes (ESLint 10 flat config) |
| Production build | ✅ Done | Next.js 16.5.1, 32 routes |
| Container build | ⏳ Pending | Docker daemon unavailable in release environment |
| Docs completeness | ✅ Done | 16 docs synced into `public/docs` during build |
| README and licensing | ✅ Done | Files present; legacy split documented |
| CI workflows for Node | ✅ Done | Node CI, release, promotion, security, manual legacy workflow |
| Honesty sweep (no audit/PQ/Groth16 claims) | ✅ Done | Manual sweep; all hits negative, planned or legacy-labelled |
| Commit and push | ⚠️ Blocked | Local commit created; GitHub rejected push: account email unverified |

## 2. Honesty and content review

- [x] Search for `audit`, `audited`, `certified`, `Groth16`, `post-quantum`, `quantum-safe`, `GDPR`, `eIDAS`, `BaFin`, `production-ready`.
- [x] Every hit is accurate, negated, or clearly labelled as legacy/planned.
- [x] No fabricated usage, customer or performance metrics.
- [x] Every feature shows implemented/experimental/planned/legacy.
- [x] Demo issuer warning visible in UI, docs and API response.
- [x] Limitations linked from the overview, security page and docs.
- [x] Version shown consistently as `0.1.0` / `v0.1.0-rc.1`.
- [x] Legacy `crosschain-hub` clearly marked unsupported wherever mentioned.
- [x] No CSPM/EaaS module, copy or asset present.

## 3. Security gate (release candidate)

- [x] Strict parsing and canonical checks for points, scalars and field elements.
- [x] Witness boundary: no witness-accepting verification endpoint.
- [x] Body cap and schema bounds.
- [x] Rate limiter with bounded memory.
- [x] Structured logs without bodies.
- [x] Security headers (nosniff, frame denial, referrer, permissions, COOP).
- [x] Issuer allowlist with demo default.
- [x] Nonce binding for credential presentations.
- [x] No secrets committed.
- [x] `npm audit --omit=dev --audit-level=high` reports 0 vulnerabilities.
- [ ] Dependency lockfile committed (present, pending release commit).
- [ ] Container scan and image signing.
- [ ] CSP and HSTS configured at the deployment edge.
- [ ] Auth design accepted for the deployment audience.

## 4. Production gate (not yet met)

Do not describe the product as production-ready until all items are complete:

- [ ] Independent third-party security audit of core and API.
- [ ] Audit findings triaged and remediated or accepted in writing.
- [ ] Authentication and authorisation appropriate to the audience.
- [ ] Tenant isolation if multi-customer.
- [ ] Production issuer onboarding, key custody (HSM/KMS), rotation and revocation.
- [ ] Credential revocation/expiry policy and implementation.
- [ ] Shared rate limiting and trusted-proxy validation.
- [ ] CSP, HSTS, WAF/DDoS posture.
- [ ] Persistent, privacy-reviewed audit logging with retention.
- [ ] Monitoring, alerting, on-call and runbooks.
- [ ] Incident response and key-compromise procedures.
- [ ] Backup/restore and data-retention policy (platform logs/configuration).
- [ ] Load testing at expected concurrency and body sizes.
- [ ] Browser matrix and accessibility review.
- [ ] Legal review of licensing, privacy notice and claims.
- [ ] Staging deployment and rollback rehearsal.
- [ ] Demo issuance disabled in production.
- [ ] `RIVICQ_TRUSTED_ISSUER_KEYS` set to production issuers only.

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
- [ ] No secrets in client bundles or logs.
- [ ] Demo issuance blocked or gated as intended.
- [ ] Trusted proxy overwrites forwarding headers.
- [ ] TLS chain valid; HSTS active.
- [ ] Rollback to previous image succeeds.

## 6. Commands to run

```bash
npm ci
npm run typecheck
npm run test:all
npm run lint
npm run build
docker build -t rivicq-protocol:0.1.0 .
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
| No third-party audit | Cannot claim audited or production trust | Security |
| No auth/RBAC | Cannot expose beyond controlled audiences | Platform |
| No revocation | Stale credentials remain valid | Protocol |
| No persistence | No audit trail or replay cache | Platform |
| GitHub account email unverified (SSH key rejected on push) | Release not yet published | Account owner |
| No staging/prod credentials | Deployment not executed | Operations |
| No production issuer | Only demo credentials exist | Identity |

## 8. Sign-off

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Engineering | — | Pending release verification | — |
| Security | — | Pending audit | — |
| Product | — | Pending | — |
| Legal | — | Pending licensing review | — |

This table must not be filled with placeholder approvals. Leave blank until real sign-off occurs.
