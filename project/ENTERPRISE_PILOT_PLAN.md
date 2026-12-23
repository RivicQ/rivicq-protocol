# RivicQ Enterprise — 8-Week Pilot Plan

**Status:** draft for prospective pilot discussions. No pilot is scheduled, sold or contracted. Dates and terms are proposals. Product capabilities and limits must be represented accurately per `project/FINAL_REPORT.md`.

**Offer:** fixed-fee $7,500, 8 weeks, 1 organisation, 2 issuers, 2 verifiers, 25,000 verifications and 1,000 credential issuances included, staging + local deployment, weekly reviews. Fee is credited toward the first annual Team/Business agreement if the pilot converts.

---

## 1. Objectives

1. Prove a **real verification workflow** end-to-end with the customer's own policy and a synthetic credential: issuer registration → credential issuance → selective-disclosure presentation → verification → revocation.
2. Measure **time-to-value**, integration effort, usability and operational requirements.
3. Produce a **joint evidence pack** (smoke/UI test results, benchmark report, audit samples, security assessment, deployment notes) to support a go/no-go decision.
4. Identify compliance and deployment blockers early (audit, KMS, SSO, DPA, hosting) and agree whether an annual plan makes sense.

**Explicit non-goals:** real identity proofing; production personal data; guarantee of audit/compliance; production SLA; custom cryptography; on-chain integration; HSM-backed keys; SSO/MFA (not in current build); changes that weaken the privacy boundary.

---

## 2. Pilot scope

**Included**

- Local/self-hosted deployment of the current production build (SQLite) in the customer's cloud or RivicQ-managed staging (subject to cloud access/approval). **Live hosted Cloudflare staging is dependent on Cloudflare account access and security sign-off; it is not yet deployed.** If unavailable, the pilot runs locally on a customer or RivicQ-controlled machine using the documented Node deployment.
- One organisation, one trust policy, up to 2 issuers and 2 verifiers, 3–5 attributes (e.g. eligibility predicates such as `age_over_18`, region, tier), synthetic holder data only.
- Console walkthrough, API integration (credentials issue/revoke, challenge/verify, audit pull, scoped API keys), and one integration session with the customer's engineer.
- Weekly 45-minute review; shared issue log; final findings and recommendation.
- Benchmark and smoke evidence from the pilot environment.

**Excluded / requires separate agreement or later phase**

- Production traffic, personal identity data, or an availability SLA.
- External KMS/HSM, SSO/SAML/OIDC, email delivery, MFA, password reset, SIEM streaming, tamper-evident audit (all not implemented).
- Independent security audit or certifications — none exist today.
- Custom development, bespoke claims/predicates, mobile SDKs, identity proofing. Any custom work is scoped separately and must not delay the standard pilot.

---

## 3. Success criteria (agree measurable targets in week 0)

Suggested default criteria; the customer and RivicQ should tailor and sign these off before kickoff:

| # | Criterion | Target | Evidence |
| --- | --- | --- | --- |
| 1 | First end-to-end flow (issue → disclose → verify) in pilot environment | By end of week 2 | Demo + audit log excerpt |
| 2 | Customer's chosen policy configured (issuer allowlist, required attributes, status list) | By week 3 | Console screenshot/exports |
| 3 | Integration: at least one programmatic issue, one verify, one revoke using API key with scopes | By week 5 | Test script/customer code snippet |
| 4 | Privacy check: DB/log review confirms no holder attribute values, vaults or private keys stored; verification result discloses only selected attribute names | By week 4 and final | Canary test/scan + audit sample |
| 5 | Replay/wrong-nonce/tampered presentation rejected as specified | By week 4 | Smoke output |
| 6 | Operational runbook walked through: backup/restore, login/logout, member roles, audit review, API-key rotation | By week 6 | Signed checklist |
| 7 | Performance measured in the pilot environment (challenge, verify p50/p95, concurrency race exactly-one-winner) | By week 6 | Benchmark report |
| 8 | Joint go/no-go decision recorded with agreed next steps and commercial proposal | Week 8 | Decision memo |

If the customer's environment prevents a hosted deployment, criteria are evaluated against the local/self-hosted build and remaining hosted items are logged as dependencies.

---

## 4. Roles

| Role | Customer | RivicQ |
| --- | --- | --- |
| Sponsor / decision maker | Approves scope, success criteria, go/no-go | Shares findings honestly, no overclaims |
| Product / use-case owner | Defines policy, attributes, workflows | Configures policy, facilitates sessions |
| Integration engineer | Implements API calls/test script | Provides API walkthrough, answers integration questions, documents limitations |
| Security / compliance reviewer | Reviews threat model, DPA/NDA, evidence | Provides docs (`ENTERPRISE_SECURITY`, `ENTERPRISE_DEPLOYMENT`), fixes urgent issues |
| Operations (if self-hosted) | Hosts environment or accepts RivicQ-managed host | Deployment checklist, smoke run |
| RivicQ pilot lead | Single point of contact | Schedule, issue log, weekly review, final report |

---

## 5. Timeline (8 weeks)

| Week | Focus | Activities | Exit artifact |
| --- | --- | --- | --- |
| 0 (pre-kickoff) | Contract & setup | NDA, pilot agreement, security addendum; agree scope, success criteria, environment, synthetic data set; identify owners | Signed pilot brief |
| 1 | Kickoff & deploy | Kickoff; deploy local/staging (or begin Cloudflare staging if approved); run health checks + smoke; console tour; confirm policy/attributes | Running environment; smoke log |
| 2 | First workflow | Register issuer(s); configure trust policy; publish; add verifier; issue synthetic credential; verify selective disclosure; revoke and re-verify rejected | Demo; audit excerpt |
| 3 | Customer policy | Tailor policy/rules; role setup (owner, issuer admin, verifier/dev, auditor); API-key scopes; invite second member; review RBAC | Configured org |
| 4 | Integration | Customer engineer uses `/api/enterprise/v1` (or UI) for challenge → present → verify, issue, revoke; test replay/wrong nonce/tamper; privacy review of DB/logs | Integration test + privacy checklist |
| 5 | Hardening & feedback | Tune rate limit (`RIVICQ_RATE_LIMIT_PER_MINUTE`, Redis if multi-instance), quotas, backup/restore drill; triage issues; capture UX feedback | Updated risk/issue log |
| 6 | Operations & performance | Run enterprise benchmark in pilot environment; walk runbook (rollback, secret rotation, disable issuer/member, audit review); incident tabletop (revoke key/credential) | Benchmark + ops checklist |
| 7 | Evaluation | Review success criteria evidence; security review discussion; identify gaps (KMS/SSO/audit) and timeline; draft proposal | Evidence pack draft |
| 8 | Decision | Joint go/no-go; final readout; decide annual plan (self-hosted or hosted pending approval) or no-go; agree handover/cleanup | Decision memo; final pilot report |

Weekly: 45-minute review + written status (done/next/blockers/issues).

---

## 6. Onboarding checklist

**Week 0–1**

- [ ] NDA and pilot agreement signed; synthetic data only confirmed in writing
- [ ] Success criteria and scope signed off
- [ ] Environment agreed (local Node host vs approved staging); owner for host/secrets
- [ ] Secrets generated (`RIVICQ_ENTERPRISE_SESSION_SECRET` ≥24 chars, `RIVICQ_ENTERPRISE_MASTER_KEY` ≥16 chars; use `openssl rand -hex 32`), stored in customer-approved secret store — never in email/chat/repo
- [ ] `RIVICQ_ENTERPRISE_SIGNUP=disabled` decided; invite policy agreed
- [ ] Rate limits and quotas agreed (`RIVICQ_RATE_LIMIT_PER_MINUTE`)
- [ ] Placeholder issuer names/policy attributes agreed (e.g. `age_over_18`, `region`, `tier`)
- [ ] Roles and named users confirmed

**Week 1–2**

- [ ] Build/deploy verified (`npm ci && npm run build && npm run start` or approved image)
- [ ] `/api/v1/health` 200; `/api/enterprise/v1/auth/session` returns 401 (store healthy)
- [ ] Smoke script passed (no real data)
- [ ] Owner account created; invites delivered securely
- [ ] Issuer registered and compressed public key captured; key-custody note shared
- [ ] Policy rules reviewed and published; verifier created
- [ ] First credential issued; vault stored only in test holder browser; verify accepted

**Week 3–8**

- [ ] Integration code/test uses scoped API keys; keys revoked after test
- [ ] Audit log reviewed for action coverage and absence of values
- [ ] Backup/restore completed (DB + master key stored separately)
- [ ] Runbook drilled (disable issuer, revoke credential, rotate session secret consequences)
- [ ] Feedback log completed; final decision recorded

---

## 7. Data handling and privacy rules

- **Synthetic-only data during the pilot.** Do not enter real identity documents, real dates of birth, government IDs or customer personal data. The build is pre-audit and not approved for production personal data.
- Holder attribute vaults and private keys are generated/stored in the browser during the demo; they are never sent to the server. Losing a vault cannot be recovered by RivicQ.
- Logs contain request metadata only (no bodies, attributes, tokens or emails); still treat pilot logs as confidential.
- Database backups contain credential metadata, user emails and audit events (no attribute values or private keys). Protect DB and master key separately; share only with named pilot contacts.
- At pilot end: export/record agreed evidence, then delete pilot database and secrets per customer instruction; RivicQ retains only anonymised/aggregate feedback unless the customer agrees otherwise.

---

## 8. Evidence pack (delivered in week 7–8)

1. Completed success-criteria table with evidence.
2. `scripts/enterprise-smoke.mjs` output (no values/keys; DB canary result) and `scripts/enterprise-ui-smoke.mjs` summary from the pilot environment.
3. `benchmarks/reports/enterprise-latest.{json,md}` from the pilot host (pilot-run copy) plus baseline reference.
4. `docs/ENTERPRISE_SECURITY.md`, `project/SECURITY_ASSESSMENT.md`, `docs/ENTERPRISE_DEPLOYMENT.md`.
5. Config summary (versions, env var names, rate-limit/quota settings — never secrets).
6. Issue log, feedback themes, backlog with priorities/estimates (no binding commitments unless separately agreed).
7. Decision memo: go/no-go, remaining blockers (e.g. independent audit, KMS/HSM, SSO, live D1 verification, DPA/legal), commercial proposal.

---

## 9. Commercial terms summary (proposal)

- Fee: **$7,500** fixed, invoiced at kickoff; credited in full against the first annual Team/Business subscription if signed within 60 days of pilot end.
- Capacity: 1 org, 2 issuers, 2 verifiers, 25,000 verifications, 1,000 issuances during the pilot (daily caps ~1,200 / 50 / 1,500 verification/issuance/challenge).
- Term: 8 weeks from kickoff; extension by written agreement (e.g. additional 4 weeks at cost or credited).
- Licence: evaluation under `enterprise/LICENSE` + pilot agreement; no production use or hosted-service provision.
- Confidentiality: mutual NDA; security-contact channel; vulnerability disclosure immediately to RivicQ.
- Termination: either party on 10 business days' written notice; fees non-refundable except credit toward conversion; cleanup obligations survive.
- Conversion: annual Team ($24,000/yr) or Business ($60,000/yr) per `docs/ENTERPRISE_PRICING.md`, subject to required approvals and delivery of any gated capabilities.

---

## 10. Risks and mitigations

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| Hosted Cloudflare staging not ready (no cloud access/approval) | High | Run local/self-hosted pilot on agreed host; list hosted items as dependencies |
| Customer expects production-grade compliance | Medium | Pre-kickoff honesty about pre-audit status; share security assessment; no production data |
| Integration takes longer than planned | Medium | Provide API walkthrough/curl examples in week 1–2; simplify to UI flow for demo; schedule engineer time early |
| Scope creep (new predicates, KMS, SSO) | Medium | Written scope + change control; roadmap items recorded, not committed in pilot |
| Entity/legal contracting not ready (GmbH i.G., Impressum draft, DPA) | Medium | Complete legal templates/counsel early; NDA + pilot agreement review before kickoff |
| Key/secrets handling mistakes | Low–Medium | Checklist, generated secrets, secret store only, synthetic data, rotate/revoke test keys at end |
| Poor performance on tiny host | Low | Baseline benchmarks; run pilot-host benchmark; right-size host/rate limit |
| Pilot succeeds but buyer cannot convert for budget/compliance | Medium | Identify procurement path in week 0; align success criteria with buyer's decision criteria; offer design-partner pricing if appropriate |

---

## 11. Exit / handover

- **Go:** proposal for self-hosted or hosted annual plan; conversion credit applied; onboarding to production gates (independent audit plan, KMS/SSO decisions, DPA, deployment approvals).
- **No-go:** written finding summary; delete pilot data/secrets; optional feedback session; contact maintained for future updates when audit/features land.
- **Undecided:** extend once by agreement or pause; environment torn down unless extended in writing.

---

## 12. Internal readiness before recruiting pilot #1

- [ ] Cloudflare staging deploy attempted with real credentials and documented (currently **BLOCKED** — no credentials in this environment)
- [ ] Live D1 smoke or confirmed decision to pilot self-hosted only
- [ ] Legal: entity/address in Impressum, pilot agreement, NDA, DPA template reviewed by counsel
- [ ] Support capacity defined and week-8 evidence pack template prepared
- [ ] Pricing validated with at least 3 discovery interviews (not yet done)
- [ ] Git branch merged/PR reviewed so pilot uses a tagged revision
