# Integrations Overview

**Applies to:** v0.2.0-pilot.1
**Purpose:** one canonical map of integrations that exist, integrations that are optional/config-gated, infrastructure that is wired but not live-verified, and capabilities that are explicitly not integrated.
**Related:** [Repository structure](REPOSITORY_STRUCTURE.md), [Standards & Web3 integration](STANDARDS_INTEGRATION.md), [Enterprise deployment](ENTERPRISE_DEPLOYMENT.md), [Protocol deployment](PROTOCOL_DEPLOYMENT.md), [Feature implementation matrix](FEATURE_IMPLEMENTATION_MATRIX.md).

## 1. Status vocabulary

| Status | Meaning |
| --- | --- |
| **Implemented** | Real code with tests exercised in this repository |
| **Experimental** | Implemented but not recommended for production reliance; limits documented |
| **Config-gated** | Works only when the named environment variables/bindings or external service are supplied; fails closed or returns an explicit unconfigured error |
| **Wired, not live-verified** | Workflow/manifest/adapter exists and was checked locally where noted, but no real account/cluster/D1 run is evidenced |
| **Planned** | Directional only; not built |
| **Not implemented** | No integration code exists; do not imply support |

No integration changes the protocol's core non-claims: no independent audit, no post-quantum security, no Groth16, no production identity assurance. Passing an external check never means certification or legal validity.

## 2. Existing integrations

### 2.1 Identity, standards and access control

| Integration | Direction / purpose | Status | Code / endpoint | Configuration | Evidence / limit |
| --- | --- | --- | --- | --- | --- |
| DID `did:key` (secp256k1) | Local DID derivation, resolution, documents and holder binding | Implemented | `packages/core/src/did.ts`, `credentials.ts`, `GET /api/v1/standards` | None | Positive/tamper tests incl. `holderDid` signed binding |
| DID `did:web` documents | Local DID document construction | Experimental | `packages/core/src/did.ts` | None | Construction only; no HTTP resolver, registry or hosting |
| eIDAS / QTSP validation connector | Outbound proxy to a configured QTSP validation service | Experimental, config-gated | `apps/web/src/lib/server/standards.ts`, `POST /api/v1/standards/eidas/validate` | `RIVICQ_EIDAS_VALIDATION_URL`, `RIVICQ_EIDAS_API_KEY`, `RIVICQ_EIDAS_TIMEOUT_MS` | Returns `503 EIDAS_NOT_CONFIGURED` when unset; RivicQ does not evaluate trust lists, certificate chains or qualified status |
| BSI TR-02102-1 algorithm mapping | Local algorithm policy check | Experimental | `packages/core/src/bsi.ts`, `POST /api/v1/standards/bsi/check` | None | Mapping only; secp256k1 algorithms produce warnings; not BSI certification |
| API-key auth for external routes | Inbound access control for eIDAS and TON routes | Implemented, optional | `apps/web/src/lib/server/auth.ts` | `RIVICQ_API_KEYS` (comma-separated, each ≥16 chars), `RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL` | Keys hashed/compared in constant time; unset gate = required automatically when credentials are configured; core demo API remains public |
| OIDC bearer auth (e.g., Red Hat build of Keycloak) | Inbound JWT validation for external routes | Implemented, optional | `apps/web/src/lib/server/auth.ts`; optional realm in `deploy/openshift/optional/keycloak-realm.json` | `RIVICQ_OIDC_ISSUER`, `RIVICQ_OIDC_AUDIENCE`, optional `RIVICQ_OIDC_JWKS_URL`, `RIVICQ_OIDC_REQUIRED_SCOPE`, `RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL` | Issuer/JWKS must be HTTPS; unit/header tests exist; not tested against a live Keycloak |
| Enterprise sessions, RBAC and scoped API keys | Inbound control-plane auth and authorisation | Implemented (pilot) | `enterprise/src/{service,rbac,crypto}.ts`, `apps/web/src/lib/server/enterprise-http.ts` | `RIVICQ_ENTERPRISE_SESSION_SECRET`, `RIVICQ_ENTERPRISE_MASTER_KEY`, `RIVICQ_ENTERPRISE_SIGNUP` | Password sessions + CSRF for cookie mutations; scoped/expiring API keys; no SSO/MFA/SCIM/email |
| Compliance framework reporting (NIST CSF, DORA, NIS2, GDPR, SOC 2, ISO/IEC 27001) | Internal evidence-backed self-assessment | Implemented (pilot) | `enterprise/src/compliance.ts`, `GET /api/enterprise/v1/compliance`, `/enterprise/compliance` | None | Derived from stored org state and audit aggregates; explicitly `assurance: "self-assessment"` with gaps; not an external audit, certification or legal opinion |

### 2.2 Web3 and external observations

| Integration | Direction / purpose | Status | Code / endpoint | Configuration | Evidence / limit |
| --- | --- | --- | --- | --- | --- |
| TON address validation | Local parsing/checksum/workchain validation | Implemented | `packages/core/src/ton.ts`, `GET /api/v1/web3/ton/account` | None | Positive/tamper tests for friendly and raw forms |
| TON account observation | Outbound read-only request to a TON API | Experimental | `apps/web/src/lib/server/standards.ts`, `GET /api/v1/web3/ton/account` | `RIVICQ_TON_API_URL` (default `https://toncenter.com/api/v3`), `RIVICQ_TON_API_KEY`; optional auth gate | Reports `ownershipProven: false`; public endpoint is rate-limited and not an SLA-backed dependency |
| Notcoin jetton observation | Outbound read-only TON API query | Experimental, config-gated | `apps/web/src/lib/server/standards.ts` | `RIVICQ_NOTCOIN_JETTON_MASTER` plus TON settings | Requires jetton master; read-only balance observation, no claim eligibility |
| TON Connect, ownership proofs, signing, payments, Notcoin claims | — | Not implemented | — | — | Do not release funds/tokens/entitlements from read-only observation |

### 2.3 Confidential compute (research)

| Integration | Direction / purpose | Status | Code / endpoint | Configuration | Evidence / limit |
| --- | --- | --- | --- | --- | --- |
| Arcium-style sealed envelopes, predicate evaluation, receipts and threshold shares | In-app local research simulation | Experimental | `packages/core/src/arcium.ts`, `apps/web/src/lib/server/enclave.ts`, `/api/v1/confidential/*`, `/confidential` | `RIVICQ_ENCLAVE_PRIVATE_JWK`, `RIVICQ_ENCLAVE_SIGNING_KEY` | Envelope/receipt tests and replay checks; not the Arcium network, not hardware-backed, per-instance replay cache |
| Arcium network / MPC cluster | — | Not implemented | — | — | No external MPC or on-chain integration exists |

### 2.4 Persistence, runtime and platform

| Integration | Direction / purpose | Status | Code / artifacts | Configuration | Evidence / limit |
| --- | --- | --- | --- | --- | --- |
| SQLite (`node:sqlite`) | Enterprise control-plane persistence on Node | Implemented (pilot) | `enterprise/src/db.ts`, `store.ts`, `apps/web/src/lib/server/enterprise.ts` | `RIVICQ_ENTERPRISE_STORE=sqlite`, `RIVICQ_ENTERPRISE_DB_PATH` | WAL, single writer; path required in production; not HA |
| Cloudflare D1 adapter | Enterprise persistence on Workers | Implemented adapter, wired, not live-verified | `enterprise/src/db.ts` (`createD1Driver`), `apps/web/wrangler.jsonc` comments | `RIVICQ_ENTERPRISE_STORE=d1`, `ENTERPRISE_DB` binding (not bound yet) | Schema init tested through SQLite-shaped fake; no real D1 run in this environment |
| Redis / Valkey shared rate limiter | Outbound shared token bucket for Node/OpenShift | Implemented for Node; local Redis verified, not live-verified in deployment | `apps/web/src/lib/server/rate-limit.ts`, `deploy/openshift/optional/valkey.yaml` | `RIVICQ_REDIS_URL`, `RIVICQ_RATE_LIMIT_PER_MINUTE` | Lua atomic refill/consume with in-memory fallback; not used on Cloudflare Workers |
| Cloudflare Workers via OpenNext | Hosting target for the web app | Build verified; deployment wired, not live-verified | `apps/web/open-next.config.ts`, `apps/web/wrangler.jsonc`, `.github/workflows/deploy-cloudflare.yml` | GitHub secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`; runtime secrets via `wrangler secret put` | `npm run cf:build` passes; no staging/production Worker deploy; custom domain not attached; D1 binding pending |
| Cloudflare zone hardening | Edge TLS/HSTS/security settings and WAF checklist | Script + workflow; dry-run verified, not applied | `scripts/cloudflare-harden.mjs`, `.github/workflows/cloudflare-security.yml`, `deploy/cloudflare/README.md` | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ZONE_ID` (workflow secrets) | WAF/Access/Logpush rules remain manual dashboard/API work |
| OpenShift / UBI deployment bundle | Self-hosted container platform manifests | Experimental; manifests render, not applied to a live cluster | `Dockerfile.ubi`, `deploy/openshift/`, `deploy/policy/kyverno.yaml` | Namespace, secrets, optional operators | Optional Keycloak realm (OIDC provider for external routes), Valkey, Vault/External Secrets, OSSM mTLS, ServiceMonitor, Kyverno; none live-verified |
| Container image (`Dockerfile`) | OCI packaging of the web app | Wired; not built in verification environment | `Dockerfile`, `.dockerignore`, `Dockerfile.ubi` | Build args/env at runtime | Docker/Podman unavailable locally; workflow builds/scans image |
| GitHub Actions static docs site | Documentation publishing to GitHub Pages | Wired; Pages build verified locally | `scripts/build-github-pages.mjs`, `.github/workflows/pages.yml`, `site/` | GitHub Pages configured from `gh-pages` branch | Local build emits 27 docs, landing/about/404 and 2 diagrams; owner must set Pages source in GitHub |

### 2.5 Supply chain and delivery automation

| Integration | Purpose | Status | Artifacts | Notes |
| --- | --- | --- | --- | --- |
| GitHub Actions CI | Typecheck, tests, lint, build and Pages validation | Wired | `.github/workflows/ci.yml` | Node 22; no live cloud services required |
| GitHub Security workflow | npm audit (production), CodeQL, Gitleaks, container Trivy scan, CycloneDX SBOM | Wired | `.github/workflows/security.yml`, `.gitleaks.toml` | SARIF upload requires GitHub code scanning availability |
| OpenSSF Scorecard | Supply-chain posture checks | Wired | `.github/workflows/scorecard.yml` | Weekly/branch-protection trigger; SARIF + artifact |
| Release workflow | Build, Trivy scan, SPDX SBOM, GHCR push, keyless cosign signature/attestations, build provenance, GitHub Release | Wired, not executed | `.github/workflows/release.yml` | Trigger on `v*` tag or manual; uses automatic `GITHUB_TOKEN` for GHCR |
| CD image promotion | Verify signature/attestation and retag existing image | Wired, not executed | `.github/workflows/cd.yml` | Manual dispatch; no cloud deployment performed by this workflow |
| Cloudflare Worker deploy | Build and deploy selected Worker environment | Wired, not executed | `.github/workflows/deploy-cloudflare.yml` | Manual or `v*` tag; requires Cloudflare secrets and environments |
| Legacy CI | Manual-only Rust checks | Unsupported, isolated | `.github/workflows/legacy-ci.yml` | Not part of the product pipeline |
| Dependabot | Weekly npm, GitHub Actions and Docker updates | Wired | `.github/dependabot.yml` | Open PRs require owner review; major updates ignored by config |

### 2.6 Client, SDK and user-facing integrations

| Integration | Status | Notes |
| --- | --- | --- |
| TypeScript SDK (`@rivicq/protocol-sdk`) | Implemented, source-only | Wraps public `/api/v1`; not published to npm; no proof generation |
| Enterprise console browser client | Implemented (pilot) | Calls `/api/enterprise/v1` same-origin; holder keys/vaults in browser memory |
| External webhooks / event subscriptions | Not implemented | No outbound webhook delivery |
| Billing / payments / subscriptions | Not implemented | `/pricing` is proposed packaging only; no Stripe or invoicing integration |
| Email delivery / notifications | Not implemented | Invitations are copied manual links; no SMTP/Slack/Discord integration |
| Analytics / third-party scripts | Not implemented | No analytics scripts; privacy-preserving local activity only |
| Mobile / native / browser extension | Not implemented | Web app and local SDK source only |

## 3. External-service configuration summary

Runtime variables are server-side only. The full annotated list is in `.env.example`; deployment details are in [Protocol deployment](PROTOCOL_DEPLOYMENT.md) and [Enterprise deployment](ENTERPRISE_DEPLOYMENT.md).

| Area | Variables | Default behaviour when unset |
| --- | --- | --- |
| Trusted issuer keys | `RIVICQ_TRUSTED_ISSUER_KEYS` | Public demo issuers are trusted; not production trust |
| External-route auth | `RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL`, `RIVICQ_API_KEYS`, `RIVICQ_OIDC_ISSUER`, `RIVICQ_OIDC_AUDIENCE`, `RIVICQ_OIDC_JWKS_URL`, `RIVICQ_OIDC_REQUIRED_SCOPE` | Auth is optional; if enabled or configured, routes fail closed when credentials are missing/invalid |
| Rate limiting | `RIVICQ_RATE_LIMIT_PER_MINUTE`, `RIVICQ_REDIS_URL` | 60/min per instance in memory; Redis/Valkey shared limiter only when URL is set |
| eIDAS / QTSP | `RIVICQ_EIDAS_VALIDATION_URL`, `RIVICQ_EIDAS_API_KEY`, `RIVICQ_EIDAS_TIMEOUT_MS` | eIDAS endpoint returns `503 EIDAS_NOT_CONFIGURED` |
| TON / Notcoin | `RIVICQ_TON_API_URL`, `RIVICQ_TON_API_KEY`, `RIVICQ_NOTCOIN_JETTON_MASTER` | TON defaults to public Toncenter; Notcoin observation stays unavailable until jetton master is set |
| Confidential compute | `RIVICQ_ENCLAVE_PRIVATE_JWK`, `RIVICQ_ENCLAVE_SIGNING_KEY` | The public deterministic demo enclave is used; not operator-custodied keys |
| Enterprise persistence and auth | `RIVICQ_ENTERPRISE_STORE`, `RIVICQ_ENTERPRISE_DB_PATH`, `RIVICQ_ENTERPRISE_SESSION_SECRET`, `RIVICQ_ENTERPRISE_MASTER_KEY`, `RIVICQ_ENTERPRISE_SIGNUP` | Production without session secret/DB path fails closed; issuer registration requires master key |
| Enterprise limits/TTLs | `RIVICQ_ENTERPRISE_SESSION_HOURS`, `RIVICQ_ENTERPRISE_STATUS_LIST_BITS`, `RIVICQ_ENTERPRISE_CHALLENGE_TTL_SECONDS`, `RIVICQ_ENTERPRISE_CREDENTIAL_TTL_DAYS`, `RIVICQ_ENTERPRISE_QUOTA_*` | Documented defaults in `docs/ENTERPRISE_DEPLOYMENT.md` |

Workflow secrets are separate and listed in `.github/SECRETS.md`. There are no AWS, Docker Hub, Slack, Discord, crates.io or Codecov integrations in the current workflows.

## 4. Planned, research or explicitly absent integrations

| Area | Status | Notes |
| --- | --- | --- |
| TON ownership proof / TON Connect / transaction signing | Not implemented | Read-only observation is not ownership |
| Production QTSP contract, trust-list validation, qualified-status evaluation | Not implemented | Connector only proxies to an operator-supplied service |
| External KMS/HSM, master-key rotation/re-wrap, per-tenant envelope keys | Planned / not implemented | Software-sealed issuer keys only; external signer requests return `501 EXTERNAL_SIGNER_REQUIRED` |
| SSO/SAML/OIDC for enterprise console, MFA, SCIM, login lockout, password reset | Planned / not implemented | Password-only pilot console; OIDC bearer gate is only for public external-service routes |
| Email delivery and notifications | Not implemented | Manual invite links |
| Billing, Stripe/payment processing, invoicing | Not implemented | Pricing page is a proposal |
| Webhooks and event export | Not implemented | Audit API is manual read; no SIEM export/hash chain |
| PostgreSQL or other managed database / HA / backup automation | Not implemented | SQLite single-writer or D1 adapter only |
| External APM/SIEM/Logpush automation | Not implemented | Structured stdout logs; Cloudflare observability flag only |
| npm publication of SDK, mobile/native clients | Planned / not implemented | Source-only SDK |
| Groth16/PLONK circuits, post-quantum signatures, public protocol revocation, on-chain verification | Planned / legacy | See [Product roadmap](PRODUCT_ROADMAP.md); legacy `crosschain-hub` is unsupported |
| External audits or certifications (SOC 2, ISO 27001, BSI, eIDAS, FIPS) | Not obtained | Compliance report is self-assessment; do not describe it as certification |
| AWS ECS, Helm/Terraform, Slack/Discord, Docker Hub publishing, crates.io publishing | Not present in current product | Legacy prototype references only; removed from current GitHub secret/setup docs |

## 5. Integration engineering rules

1. **Classify first.** State the direction (inbound/outbound/local), whether data is read-only or mutating, and the intended status. Never label an integration "implemented" without tests and evidence.
2. **Keep secrets server-side.** External calls that need credentials belong in `apps/web/src/lib/server/**`; browser code calls same-origin `/api/v1/*`. Never put secrets in client bundles, logs, docs examples or Git.
3. **Fail closed and bounded.** Validate config at startup/request, enforce HTTPS where credentials are used, set timeouts and response-size caps, treat upstream responses as untrusted, and return explicit unconfigured/degraded errors (for example `503 EIDAS_NOT_CONFIGURED`).
4. **Gate external routes.** Add or reuse optional API-key/OIDC auth and rate limiting; document whether the integration is public or gated. Do not expose witness or attribute values to external services without explicit encrypted-envelope design.
5. **Test both paths.** Unit-test offline validation/mapping; test mocked upstream success/failure and the unconfigured state; add HTTP smoke coverage when routes are added. Live third-party tests remain manual and must be labelled as not run.
6. **Update the map.** Add the integration here, in `.env.example`, in the relevant deployment doc, and in [Feature implementation matrix](FEATURE_IMPLEMENTATION_MATRIX.md). Add a compliance control only if the evidence actually supports it.
7. **Respect boundaries.** Do not import legacy `crosschain-hub/` code; do not add a new cloud secret to GitHub without updating `.github/SECRETS.md`, `.github/GITHUB_SETUP.md` and the workflow itself.
