---
name: Integration Request
about: Request, scope or report an external integration (identity, standards, Web3, infrastructure, auth, payments, etc.)
title: '[Integration] '
labels: integration
assignees: ''
---

**Integration target**
<!-- Which standard, protocol, service or platform? Include version/edition and link to its documentation. -->

**Category**
- [ ] Identity / DID / eIDAS / BSI
- [ ] Web3 (TON, Notcoin, other)
- [ ] Confidential compute / MPC
- [ ] Enterprise auth (OIDC, SAML, SSO, SCIM) or KMS/HSM
- [ ] Database / storage / messaging / webhooks
- [ ] Cloud hosting / deployment / observability
- [ ] Other:

**Direction and lifecycle**
- [ ] Inbound authentication or verification
- [ ] Outbound read-only query
- [ ] Outbound write / state-changing action
- [ ] Local-only validation or policy mapping
- [ ] Expected status label: `implemented` / `experimental` / `planned`

**Data and trust boundary**
<!-- What data crosses the boundary? Does it include secrets, credentials, witness or personal data? Who operates the external service? What happens if it is unavailable or misconfigured? -->

**Auth, rate limits and compliance**
<!-- Required credentials, OAuth/OIDC scopes, quotas, DPA/legal basis, regional requirements, audit/logging needs. -->

**Proposed behavior**
<!-- Desired endpoint/UI/config and fail-closed behavior when unconfigured. Is read-only observation sufficient, or is ownership/authority proof required? -->

**External dependencies**
<!-- Contract, account, paid plan, certificate/trust list, SLA, vendor onboarding. -->

**Testing and evidence plan**
<!-- How will this be tested offline, against a mock, and live? What evidence is required before changing its status? -->

**Documentation impact**
<!-- Update docs/INTEGRATIONS.md, .env.example, deployment docs, README and feature matrix. Do not include real secrets in this issue. -->
