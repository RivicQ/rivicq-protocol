# RivicQ Enterprise — Business Model & Pricing

**Date:** 2026-12-22
**Status:** Planning document. All prices and financial figures are **hypotheses for pilot discussions**, not offers, forecasts or commitments. No customers, letters of intent, paid pilots or revenue exist. Product capabilities are described with their true status; nothing here should be sold before it is delivered and verified.

Companion documents: `docs/ENTERPRISE_PRICING.md` (public pricing page source), `project/ENTERPRISE_PILOT_PLAN.md`, `project/FINAL_REPORT.md`.

---

## 1. Product and value proposition

**RivicQ Protocol** is a privacy-preserving verification platform: a holder proves a statement from a credential in the browser (Schnorr proofs, Pedersen commitments, Poseidon Merkle selective disclosure, range and passport proofs) and an independent verifier checks only what is disclosed. **RivicQ Enterprise** adds the operational control plane an organisation needs to actually run this:

- issuer registry with sealed signing keys and signed status lists (revocation),
- trust policies (allowed issuers/schemas, required attributes, status-list requirement) and verifiers,
- credential issuance and a single-use challenge → presentation → verify API,
- RBAC (owner/admin/security/issuer/verifier/developer/auditor), scoped API keys, org/project isolation,
- audit log, quotas and usage reporting, and a console for all of it.

**What customers buy (hypothesis):** reduced disclosure risk and a defensible audit trail for verification flows — proving eligibility/attributes without collecting raw documents or building a honeypot database of personal data — plus commercial support, hosted capacity and compliance artifacts as they mature.

**What is real today vs roadmap (be precise in every sales conversation):**

| Area | Today | Roadmap |
| --- | --- | --- |
| Core proofs, selective disclosure, range proofs, privacy passport | Implemented, tested, not independently audited | Audit, Groth16, post-quantum research |
| Enterprise control plane + console + API | Implemented in repo, 28 enterprise tests, 31 API smoke checks, 23 UI browser checks | — |
| Persistence | SQLite on Node (verified locally); Cloudflare D1 adapter (tested via fake D1 only) | Live D1 deployment verification; managed Postgres if needed |
| Issuer key custody | Software-sealed AES-256-GCM with env master key | External KMS/HSM (returns `501 EXTERNAL_SIGNER_REQUIRED` today) |
| Identity/accounts | Password (PBKDF2 310k), sessions, invites as manual links | SSO (OIDC/SAML), MFA, email delivery, password reset |
| Audit | Application audit API/table | Tamper-evident/hash-chained log, SIEM export |
| Hosted service | Not deployed publicly; no Cloudflare credentials used | Staging → production after approval gates |
| Certifications | None; no independent audit | Pen-test, SOC 2 / ISO 27001 if demanded |

---

## 2. Target market and ideal customer profile (ICP)

Planning hypotheses to validate in discovery, not researched market facts:

1. **Regulated or trust-sensitive digital services** that verify eligibility or attributes and want data minimisation: financial onboarding, age/eligibility gating, workforce/vendor credentialing, public-sector service access, telco/utility onboarding. Buyer: Head of Product / CISO / Head of Identity or Compliance.
2. **Verification platforms and marketplaces** needing a privacy-preserving credential rail embedded via API/SDK. Buyer: CTO / platform engineering.
3. **Consortium/issuer programmes** (industry bodies, associations, universities) that issue attestations and let members verify them selectively. Buyer: programme director + CIO.
4. **Regulated identity/KYC vendors** adding selective-disclosure capabilities without building cryptography in-house (OEM/embedded licensing).

**Qualification signals:** a real verification flow with sensitive attributes; a desire to avoid storing raw PII; willingness to run an 8-week pilot; a named owner and integration engineer; realistic expectation that RivicQ is pre-audit.

**Anti-ICP for now:** teams needing certified/hardware-backed keys, public-sector procurement with mandatory SOC 2/ISO today, very high-volume consumer verification (> millions/day on day one), or anyone needing identity proofing/document authenticity (not offered).

---

## 3. Business model

**Open-core with usage-priced enterprise subscription.**

- **MIT core stays free:** `packages/core`, `packages/sdk`, public `/api/v1` routes and docs. This builds adoption, trust and integrations, and lets developers evaluate the cryptography without a sales call.
- **Paid enterprise control plane:** source-available evaluation licence (`enterprise/LICENSE`) converts to a commercial licence on paid plans. Commercial use, production use or hosting it as a service requires an agreement.
- **Pricing metric:** **successful verifications** (observable via usage counters and quotas), with packaging axes of organisations, issuers and verifiers. Team members are unlimited to avoid penalising security/compliance stakeholders.
- **Land:** paid, fixed-fee 8-week pilot credited toward an annual plan.
- **Expand:** higher verification allowance, more issuers/verifiers/organisations, environments, add-ons (SSO, KMS/HSM, SIEM export), support tier.

**Revenue streams (sequenced):**

1. Pilot fees (cash now, credited later).
2. Annual Team/Business subscriptions (when hosting/support is approved).
3. Usage overage above included verifications.
4. Add-ons (SSO, external KMS/HSM, audit export, premium support) — only once delivered.
5. Optional professional services (onboarding/integration workshops).
6. Later: OEM/embedded licensing and Scale/custom agreements.

---

## 4. Editions and price points (proposed)

| | MIT Core | Pilot (8 weeks) | Team | Business | Scale / custom |
| --- | --- | --- | --- | --- | --- |
| Price | Free | **$7,500 fixed** (credited to first annual term) | **$24,000 / year** | **$60,000 / year** | From **$150,000 / year** |
| Licence | MIT | Evaluation + pilot agreement | Commercial | Commercial | Commercial |
| Organisations | — | 1 | 1 | Up to 5 | Custom |
| Issuers / verifiers | — | 2 / 2 | 5 / 10 | 20 / 40 | Custom |
| Included verifications | — | 25,000 total | 50,000 / month | 250,000 / month | Committed volume |
| Overage per verification | — | — (stop or extend) | $0.008 | $0.005 | Volume band |
| Included issuances | — | 1,000 total | 2,000 / month | 10,000 / month | Committed volume |
| Environments | Self-hosted | Staging + local | Single production region | Staging + production | Multi-region / dedicated |
| Support | Community | Onboarding + weekly pilot review | Business hours, next business day | 24×5 + P1 bridge | 24×7, named contact |
| SLA | None | None (pilot plan) | Best effort | 99.5% target* | 99.9% target*, custom |
| Security docs / DPA | Community | Mutual NDA, security doc | Security doc + DPA | DPA + annual review | Custom + audit support |

\*Targets are aspirations, credit-backed only once a production environment is operated and measured.

**Suggested daily quota settings** (quota engine enforces daily caps; monthly allowance ÷ ~30 with retry headroom):

| Plan | Verification/day | Issuance/day | Challenge/day |
| --- | ---: | ---: | ---: |
| Pilot | 1,200 | 50 | 1,500 |
| Team | 1,700 | 70 | 2,100 |
| Business | 8,500 | 350 | 10,000 |
| Scale | Negotiated | Negotiated | Negotiated |

Development defaults (`1000`/`500`/`5000` per day) are not plan limits.

### Add-ons (indicative; sell only when delivered)

| Add-on | Price | Status today |
| --- | --- | --- |
| Onboarding / integration workshop | $5,000 one-off | Available (manual) |
| Additional issuer pack (5 issuers) | $3,000 / year | Available as capacity add-on |
| SSO (OIDC/SAML) | $6,000 / year | **Planned — not implemented** |
| External KMS/HSM signer | $18,000 / year | **Planned — not implemented** (`501 EXTERNAL_SIGNER_REQUIRED`) |
| Audit-log export / SIEM streaming | $9,000 / year | **Planned — not implemented** (API pull only) |
| Dedicated environment / residency | Custom | **Planned** |
| Premium support (24×7, 1-hour P1) | 20% of subscription | **Planned** (must be staffed first) |

### Discounts and commercial terms (proposed)

- Annual prepay: 10% discount; 2-year prepay: 15%.
- Nonprofit / education / public-interest research: up to 30% (approval required).
- Design-partner cohort (first 3–5 customers): up to 50% off first annual Team/Business for case-study participation and product feedback.
- Net 30 invoicing; annual upfront. Monthly billing available on Team at +10%.
- Overage billed monthly in arrears from usage counters; hard daily quota caps available on request.
- Data export on exit: organisation, policies, issuers metadata, audit log JSON; **holder vaults cannot be exported** because they are never stored.

**Packaging rationale:** $24k anchors a single-programme team against the cost of building RBAC/audit/key custody themselves; $60k fits multi-programme buyers needing environments and support. The $7.5k pilot is low enough to approve without a full procurement cycle, high enough to filter for seriousness, and credited to remove friction. Overage rates ($0.005–$0.008) are well above estimated marginal cost while small relative to the value of a verified decision.

---

## 5. Unit economics — assumptions to validate

All figures are planning assumptions. Reproducible local benchmark data supports the order of magnitude but hosted costs, support load and conversion are unmeasured.

### 5.1 Cost drivers

- **Compute:** verification (secp256k1/Schnorr + Poseidon) and issuance; measured locally at **~5.3 ms median per accepted verification** server-side and **~2.8 ms per issuance** in-process with SQLite (Node v26, Apple M1, `benchmarks/reports/enterprise-latest.json`). At 250k verifications/month that is ~22 minutes of pure single-core compute — negligible versus fixed hosting. Network/edge/queueing and HTTP overhead are not measured.
- **Database:** every verification consumes a challenge and writes an audit row; audit grows with API activity. SQLite locally; hosted likely D1 or managed Postgres (not costed live). Storage and write units are the main variable cost to measure in a hosted pilot.
- **Rate limiting/edge:** shared Redis/Valkey when configured; WAF/Workers requests.
- **Support and compliance:** the dominant cost at low volume (on-call, security questionnaires, DPA/legal review, future audits).
- **Key management:** external KMS/HSM adds cost once implemented.

### 5.2 Illustrative gross-margin picture (Business plan, single region)

| Line | Monthly assumption | Notes |
| --- | ---: | --- |
| Subscription revenue | $5,000 | $60k / 12 |
| Hosted infrastructure (compute + DB + Redis + logs + edge) | ~$200–$1,000 | **Assumption** pending live deployment measurement; benchmark suggests compute is minor at 250k verifications |
| Support allocation (fractional, shared) | ~$600–$1,200 | Depends on staffing; not measured |
| Gross margin (before S&M and R&D) | ~70–85% | **Hypothesis**; validate with hosted telemetry |

- **Overage:** $0.005/verification vs assumed marginal cost well under $0.001 at modest volume (database/audit writes dominate; compute tiny) → high contribution margin. Revisit if verification volume is extreme, status lists grow, or audit retention is long.
- **Team plan** ($24k/yr base, 50k verifications/mo): lower absolute margin but lower support surface; pilot-to-Team conversion is the key metric.
- **Pilot:** $7,500 for 8 weeks covers hands-on onboarding; treat as services-like margin (roughly break-even to positive depending on engineering time) and a sales funnel investment.

### 5.3 Break-even arithmetic (illustrative, not a forecast)

If operating costs (founder/engineering time excluded, tools + hosting + part-time support) were ~$10k/month, roughly **3 Business plans** or **6 Team plans** (or a mix with pilots) would cover them on a cash basis. Include team salaries and the number rises substantially; the model only works with repeatable pilot conversion and low-touch onboarding.

---

## 6. Funnel, motion and conversion hypothesis

1. **Developer adoption (MIT core):** docs, examples, benchmarks, browser demos → identify teams with real verification problems.
2. **Discovery call:** qualify use case, data sensitivity, timeline, buyer, compliance needs; give honest capability status.
3. **Paid 8-week pilot ($7,500):** one organisation, two issuers, two verifiers, staging/local deployment, weekly reviews, success criteria agreed up front (see `project/ENTERPRISE_PILOT_PLAN.md`).
4. **Convert to annual Team or Business:** pilot fee credited; conversion contingent on agreed criteria and approval gates for hosted operation.
5. **Expand:** more issuers/verifiers, volumes, add-ons, second programme.

**Hypothesised conversion:** 30–50% of paid pilots convert to annual (assumption to validate; no data yet). Primary risk is that hosted deployment + audit requirements delay conversion; mitigate with **self-hosted Team licence** availability for pilot customers who accept documented risks and sign the commercial agreement.

---

## 7. Three illustrative scenarios (12-month, hypothetical)

No revenue forecast should be inferred; these exist to test pricing logic and are built from explicit assumptions.

| Scenario | Assumptions | Illustrative annualised run-rate |
| --- | --- | --- |
| **Conservative** | 3 paid pilots, 1 converts to Team, pilot fees $22.5k | ~$46.5k (incl. $24k subscription) |
| **Base** | 8 pilots, 3 convert (2 Team, 1 Business), some overage/add-ons | ~$60k pilots + ~$108k–$130k subscriptions/overage → ~$170k–$190k |
| **Upside** | 15 pilots, 6 convert (3 Team, 2 Business, 1 Scale), add-ons (SSO/KMS after delivery) | ~$112k pilots + ~$430k+ subscriptions/add-ons → ~$540k+ |

Even the upside is small-company scale; the strategic bet is that privacy-preserving verification becomes a required infrastructure layer and that RivicQ owns the enterprise control plane on top of an open protocol. Do not present these as forecasts.

---

## 8. Key performance indicators to instrument

- **Funnel:** qualified discoveries → paid pilots → converted customers; pilot cycle time; pilot-to-annual conversion rate.
- **Time-to-value:** days from pilot kickoff to first end-to-end issued credential + selective-disclosure verification in staging.
- **Product:** verifications per active organisation per month; issuer/verifier counts; credential revocation rate; audit/API errors; challenge replay rejections.
- **Commercial:** ACV by edition; overage revenue share; add-on attach rate; gross revenue retention; pilot credit redemption.
- **Reliability:** verification API latency/error rate, DB write latency, quota-limit hits — only measurable once hosted staging exists.
- **Security/compliance:** open audit findings, dependency alerts, secret-scan results, time to patch.

---

## 9. Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Pre-audit cryptography and no compliance certifications | Long sales cycles, security review failure | Be explicit; commission independent review; offer design-partner pricing; keep data minimisation as the story |
| No HSM/KMS for issuer keys | Regulated buyers reject | Roadmap external signer; allow customer-supplied signer integration post-delivery; document software-seal threat model |
| Hosted service not yet deployed / D1 unverified | Cannot deliver managed offering | Complete staging deployment and D1 tests; offer self-hosted Team as bridge |
| Pricing metric misaligned (verification volumes small or very large) | Low ACV or margin erosion | Test per-credential/active-holder alternatives in discovery; revisit overage above volume bands |
| Open-core cannibalisation | Buyers self-host MIT core without control plane | Enterprise-only capabilities (audit/RBAC/status lists/console) + support/compliance value; licence boundary clear |
| Support burden at low ACV | Negative margin | Onboarding fee, docs, guardrails, limit pilot scope; build shared runbooks |
| Legal/entity readiness (GmbH i.G., Impressum draft, DPA) | Cannot contract or invoice | Complete incorporation/legal templates with counsel before signing first paid agreement |
| Email/invite/product gaps | Friction in onboarding | Manual onboarding during pilot; email delivery + SSO on roadmap |
| Big-tech/standards alternatives | Market risk | Focus on selective-disclosure + issuer trust + open core; partner rather than compete on identity proofing |

---

## 10. Licensing strategy

| Component | Licence | Commercial intent |
| --- | --- | --- |
| `packages/core`, `packages/sdk`, apps, public docs | MIT | Adoption, credibility, ecosystem |
| `enterprise/` (`@rivicq/enterprise`) | Source-available evaluation (`enterprise/LICENSE`) | Evaluation/pilot free of charge; production, commercial or hosted service requires agreement |
| Legacy `crosschain-hub/` | Proprietary (`LICENSE-ENTERPRISE`) | Not part of this product; do not deploy |
| Trademarks | No licence granted | Protect RivicQ name/logo |

Keep the MIT enterprise boundary clean: no enterprise-only code in `packages/`; enterprise package depends on MIT core, not vice versa.

---

## 11. 90-day commercial plan (draft)

1. **Weeks 1–2:** legal/entity setup, DPA + pilot agreement templates, fix Impressum details; Cloudflare staging deploy with approval; live D1 smoke; hosted cost baseline.
2. **Weeks 3–6:** recruit 3–5 design-partner prospects from networks; run discovery; sign first paid pilot(s); onboard with runbook.
3. **Weeks 5–10:** deliver pilots, measure time-to-value and usage; collect willingness-to-pay on add-ons (SSO/KMS) explicitly; publish case study if permitted.
4. **Weeks 8–12:** convert pilots to annual; decide build order (SSO vs KMS vs email/MFA); commission independent security review; reprice if discovery contradicts assumptions.

**Go/no-go before selling an annual hosted plan:** staging verified on Cloudflare (or managed host), DPA/terms ready, at least one pilot completed with documented success, and support capacity defined.
