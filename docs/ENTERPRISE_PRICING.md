# Enterprise pricing & packaging (proposed)

> **Status: proposal for pilot discussions — not an offer, price list or commitment.** No customers, LOIs, paid pilots or revenue exist today. All figures below are planning hypotheses to be tested in discovery. Public license terms are in `LICENSE` (MIT core), `enterprise/LICENSE` (source-available evaluation) and `LICENSE-NOTICE`.

## Packaging principles

- **Open core stays MIT.** `packages/core`, `packages/sdk`, the protocol, docs and existing platform remain free for everyone. Enterprise pricing sells the **control plane**, operational assurance, quotas/audit/RBAC, support and hosted operation — not the cryptography.
- **Pilot-first.** A paid, time-boxed pilot with explicit success criteria precedes annual contracts. Pilot fees are credited toward the first annual term.
- **Value metric: successful verifications.** It aligns price with value, is observable in the quota/usage engine (`GET /api/enterprise/v1/usage`), and scales with the customer's adoption. Seats are unlimited within an organisation; organisations, issuers and verifiers are the packaging axes.
- **Source-available evaluation.** `@rivicq/enterprise` may be evaluated under `enterprise/LICENSE`; production or hosted use requires a commercial agreement. Self-hosting the MIT core remains unrestricted.

## Proposed editions

| | **MIT Core** | **Pilot (8 weeks)** | **Team** | **Business** | **Scale / custom** |
| --- | --- | --- | --- | --- | --- |
| Price (indicative) | Free | **$7,500** fixed, credited to annual | **$24,000 / year** | **$60,000 / year** | From **$150,000 / year** |
| Licence | MIT | Evaluation + pilot agreement | Commercial | Commercial | Commercial |
| Organisations | n/a (no console) | 1 | 1 | Up to 5 | Custom |
| Issuers / verifiers | n/a | 2 / 2 | 5 / 10 | 20 / 40 | Custom |
| Included verifications | n/a | 25,000 total | 50,000 / month | 250,000 / month | Committed volume |
| Overage (after included) | n/a | n/a (stop or extend) | $0.008 / verification | $0.005 / verification | Volume band |
| Included credential issuances | n/a | 1,000 total | 2,000 / month | 10,000 / month | Committed volume |
| Environments | Self-hosted | Staging + local | Single production region | Staging + production | Multi-region / dedicated |
| Support | Community (GitHub) | Onboarding + weekly pilot review | Business hours, next business day | 24×5 with P1 bridge | 24×7, named contact |
| SLA | None | None (pilot plan) | Best effort | 99.5% target (credit-backed once operated) | 99.9% target, custom |
| Security review / DPA | Community only | Mutual NDA, security doc | Security doc + DPA | DPA + annual review | Custom + audit support |

### Suggested daily quota settings (the quota engine enforces daily limits)

Monthly allowances are converted to daily caps in the service (`setQuota`) at roughly `monthly ÷ 30`, leaving headroom on challenge quota for retries:

| Plan | Verification / day | Issuance / day | Challenge / day |
| --- | --- | --- | --- |
| Pilot | 1,200 | 50 | 1,500 |
| Team | 1,700 | 70 | 2,100 |
| Business | 8,500 | 350 | 10,000 |
| Scale | Negotiated | Negotiated | Negotiated |

The default environment quotas (`1000` verification, `500` issuance, `5000` challenge per day per organisation) are development defaults and must be set per contract in production.

## Add-ons and services (roadmap-gated)

Only sell once the capability is delivered and verified; list price indicative:

| Add-on | Price (indicative) | Availability |
| --- | --- | --- |
| Onboarding / integration workshop | $5,000 one-off | Available (manual) |
| Additional issuer pack (5 issuers) | $3,000 / year | Available |
| SSO (OIDC/SAML) | $6,000 / year | **Planned** — not implemented |
| External KMS/HSM signer | $18,000 / year | **Planned** — not implemented (`501 EXTERNAL_SIGNER_REQUIRED` today) |
| Audit-log export / SIEM streaming | $9,000 / year | **Planned** — not implemented (API pull only) |
| Dedicated environment / data residency | Custom | **Planned** |
| Premium support (24×7, 1-hour P1 response) | 20% of subscription | Negotiable |

## Discounts and terms (proposed)

- Annual prepay: 10% discount; 2-year prepay: 15%.
- Nonprofit / education / public-interest research: up to 30% (approval required).
- Design-partner pilot cohort (first 3–5 customers): up to 50% off first-year Team/Business in exchange for case-study participation and product feedback.
- Net 30 invoicing; annual plans billed upfront; monthly billing available at +10% for Team (not Pilot).
- Overage billed monthly in arrears from usage counters; hard quota enforcement available on request.
- Termination for convenience at renewal; data export (JSON of organisation, policies, issuers metadata, audit log; **vaults are holder-held and cannot be exported**).

## What is not included

- Identity proofing (document/selfie), wallet apps, or end-user holder support — out of scope for the control plane; partner or roadmap.
- Legal/compliance certification (SOC 2, ISO 27001), independent penetration-test reports, or an HSM-backed key ceremony — none exist today and none should be claimed or sold until delivered.
- Source code of `enterprise/` beyond the evaluation licence; redistribution or hosting the enterprise package as a service requires a commercial agreement.
- Uptime credits until a production environment is operated and measured.

## Licensing summary

| Component | Licence | Commercial use |
| --- | --- | --- |
| `packages/core`, `packages/sdk`, existing platform/docs | MIT | Free |
| `enterprise/` (`@rivicq/enterprise`) | Source-available evaluation (`enterprise/LICENSE`) | Evaluation / pilot only; production or hosted use needs a commercial licence |
| Legacy `LICENSE-ENTERPRISE` (crosschain hub) | Legacy, applies only to crosschain-hub | Not part of this platform |

## Unit economics assumptions (to validate)

These are planning assumptions, not measured financials. Reproduce and update with `benchmarks/enterprise-*.{json,md}` evidence:

- **Cost to serve drivers:** CPU for secp256k1 verification/issuance and Poseidon hashing; database writes per verification (challenge consume, credential/status update, audit event); audit storage growth (one event per API mutation); support and hosting baseline.
- **Assumption:** at 250k verifications/month the hosted infrastructure cost (single-region Worker/D1 or small Node instance + Redis + logs) is expected to stay well below $1,000/month, implying >80% gross margin at the Business list price before support. **Not yet measured on live infrastructure** — local benchmark latency is recorded in `project/FINAL_REPORT.md`, and a hosted cost pilot is required to confirm.
- **Sensitivity:** the $0.005–$0.008 overage must exceed marginal cost per verification (assumed <$0.001 database/compute at modest volume, excluding support). If status lists grow or verification volume per customer is very high, revisit overage and status-list sizing (`RIVICQ_ENTERPRISE_STATUS_LIST_BITS`).
- **Land-and-expand:** start with a single policy/verifier in a pilot, expand to issuers/verifiers and environments on annual plans.

## Open pricing questions for discovery

1. Who budgets for this (product, security, compliance, operations) and is verification priced per successful verification, per credential, or per active holder?
2. Is self-hosting the control plane required (then price as software licence + support) or is hosted preferred (usage + subscription)?
3. Which compliance artifacts are gating (pen-test letter, DPA, SOC 2 roadmap, HSM-backed keys) and what is willingness to pay for them?
4. Is an issuer/verifier marketplace or per-verifier pricing expected?
5. What pilot success criteria justify conversion (time-to-first-verification, integration effort, audit completeness)?
