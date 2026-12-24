# RivicQ Protocol

<p align="center">
  <img src="apps/web/public/brand/rivicq-logo.svg" alt="RivicQ" width="96" height="96" />
</p>

<p align="center">
  <strong>Privacy-preserving verification with real cryptography.</strong><br />
  Prove a statement. Disclose only what is required. Let any verifier check it independently.
</p>

<p align="center">
  <a href="https://rivicq.github.io/rivicq-protocol/"><strong>Documentation site</strong></a>
  &nbsp;·&nbsp;
  <a href="https://rivicq.github.io/rivicq-protocol/docs/PRODUCT_OVERVIEW.html"><strong>Product overview</strong></a>
  &nbsp;·&nbsp;
  <a href="https://rivicq.github.io/rivicq-protocol/docs/REPOSITORY_STRUCTURE.html"><strong>Repository structure</strong></a>
  &nbsp;·&nbsp;
  <a href="https://rivicq.github.io/rivicq-protocol/docs/INTEGRATIONS.html"><strong>Integrations map</strong></a>
  &nbsp;·&nbsp;
  <a href="https://rivicq.github.io/rivicq-protocol/docs/index.html"><strong>All 27 documents</strong></a>
</p>

<p align="center">
  <a href="https://rivicq.github.io/rivicq-protocol/architecture/privacy-passport.html"><strong>Privacy Passport diagram</strong></a>
  &nbsp;·&nbsp;
  <a href="https://rivicq.github.io/rivicq-protocol/architecture/zkp-core-idea.html"><strong>ZKP diagram</strong></a>
</p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/version-0.2.0--pilot.1-blue" />
  <img alt="Status" src="https://img.shields.io/badge/status-controlled%20pilot-orange" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-green" />
  <img alt="Audit" src="https://img.shields.io/badge/audit-none%20yet-critical" />
</p>

> **Honest status:** `v0.2.0-pilot.1` Controlled Pilot. No independent third-party audit. No post-quantum security. No Groth16. Demo credentials and issuers are not identity. Session wallets are in-memory only. See [Known Limitations](https://rivicq.github.io/rivicq-protocol/docs/KNOWN_LIMITATIONS.html) and the [Go-live Checklist](https://rivicq.github.io/rivicq-protocol/docs/GO_LIVE_CHECKLIST.html).

## Table of contents

- [About this project](#about-this-project)
- [System overview](#system-overview)
- [Capabilities and status](#capabilities-and-status)
- [Quick start](#quick-start)
- [Product surface](#product-surface)
- [API v1](#api-v1)
- [SDK](#sdk)
- [Documentation](#documentation)
- [Architecture diagrams](#architecture-diagrams)
- [Security and limitations](#security-and-limitations)
- [Deployment and operations](#deployment-and-operations)
- [CI/CD and quality checks](#cicd-and-quality-checks)
- [Repository layout](#repository-layout)
- [Legacy prototype warning](#legacy-prototype-warning)
- [Contributing](#contributing)
- [Licensing](#licensing)
- [Versioning and contacts](#versioning-and-contacts)

## About this project

RivicQ Protocol is a standalone privacy-preserving verification product. A holder constructs a cryptographic artifact from private witness in the browser. An independent verifier checks only public artifacts through a stateless HTTP API or the shared TypeScript engine, without receiving the private witness.

The repository ships the product web app, the cryptographic protocol core, a source-only TypeScript SDK, the versioned verification API, the architecture and security documentation, and a static documentation site published to GitHub Pages.

It is **not** a blockchain, a token, a compliance certification, an identity provider, a production key-management system, or a fork of the legacy prototype. It is deliberately separate from RivicQ CSPM and EaaS.

| Item | Current state |
| --- | --- |
| Version | Platform `0.2.0-pilot.1`; release `v0.2.0-pilot.1` |
| Status | Controlled Pilot — guided evaluation, integration and benchmark evidence |
| Cryptography | Implemented in TypeScript for scoped statements; not independently audited |
| API | Stateless `/api/v1`; core demo endpoints public, external-service routes optionally gated |
| Persistence | None for artifacts; only transient in-memory verification challenges and per-instance envelope replay cache |
| Documentation | 27 documents + 2 interactive diagrams on [GitHub Pages](https://rivicq.github.io/rivicq-protocol/) |
| Runtime | Node.js `>=20.9`, Next.js 16, React 19, TypeScript 5 |
| License | MIT for the platform; `enterprise/` is source-available under `enterprise/LICENSE`; legacy `crosschain-hub/` remains proprietary |

New to the cryptography? Start with [Zero-knowledge, explained simply](https://rivicq.github.io/rivicq-protocol/docs/ZKP_CORE_IDEA.html), then follow the proof through [Proof lifecycle](https://rivicq.github.io/rivicq-protocol/docs/PROOF_LIFECYCLE.html).

## System overview

```
Holder browser                          Independent verifier
┌──────────────────────────┐            ┌──────────────────────────┐
│ private witness          │            │ API v1                   │
│ key / value / vault      │            │ schema + rate limit      │
│        │                 │            │        │                 │
│        ▼                 │  public    │        ▼                 │
│ protocol core            │  artifact  │ protocol core            │
│ generate + self-verify   │ ─────────► │ strict verify            │
└──────────────────────────┘            └──────────────────────────┘
        witness never sent                    verdict + requestId
```

- **Witness locality:** private keys, values, blindings and credential vaults stay in the browser. The proof-verification API accepts only public artifacts.
- **Independent verification:** the verifier re-parses encodings, recomputes challenges and checks the algebraic equations; it does not trust a frontend-generated `valid` flag.
- **Experimental confidential compute:** a sealed envelope encrypts the witness to the enclave key before transmission; the simulation decrypts and evaluates inside the server boundary without returning or logging the witness.
- **Stateless service:** no persistence, no server-side session store and no analytics scripts.

## Capabilities and status

| Capability | Algorithm | Status |
| --- | --- | --- |
| Proof of knowledge | Schnorr over secp256k1, SHA-256 Fiat–Shamir | **Implemented** |
| Range proof | Pedersen commitments + CDS94 OR proofs, 1–16 bits | **Implemented** |
| Commitments | Pedersen secp256k1; Poseidon BN254 | **Implemented** |
| Merkle inclusion | Poseidon BN254, up to 4096 leaves in core | **Implemented** |
| Envelope encryption | ECIES P-256 + HKDF-SHA-256 + AES-256-GCM | **Implemented** |
| DID identity binding | `did:key` secp256k1, DID documents, holder DID in signed credential | **Implemented** |
| Selective disclosure | Merkleized attributes, ECDSA issuer, Schnorr holder proof | **Experimental** |
| Privacy passport | Levels 0–3, issuer attestations, issuer-bound range predicates, quorum | **Experimental** |
| Confidential compute (research) | Arcium-style sealed envelopes, predicate evaluation, execution receipts | **Experimental** |
| eIDAS connector | Configurable external QTSP validation proxy | **Experimental** |
| BSI TR-02102 mapping | Algorithm policy checker, not certification | **Experimental** |
| TON / Notcoin | Address validation, read-only account/jetton observation | **Experimental** |
| Session credential wallet | In-memory holder keys, credentials, vaults, selections | **Implemented** |
| Verification challenges | Server-issued single-use nonces for credential/passport API verification (per-instance store) | **Implemented** |
| Benchmarks | Node core microbenchmarks + real-browser harness + committed reports | **Implemented** |
| MiMC permutation | RivicQ MiMC-7-style, not circomlib-compatible | **Experimental** |
| Groth16 / zk-SNARK circuits | — | **Planned** |
| On-chain verification | — | **Legacy prototype only, unsupported** |
| Enterprise control plane | Organisations, RBAC, issuer registry with sealed keys, policies, verifiers, credentials, selective disclosure, single-use verification, status lists, audit, **self-assessed compliance report** (6 framework mappings, 13 evidence-backed controls, explicit gaps), API keys, quotas, console and API (`/enterprise`, `/api/enterprise/v1`) | **Implemented (pilot)** |

Every shipped capability is mapped to code, API routes, tests and evidence in the [Feature Implementation Matrix](https://rivicq.github.io/rivicq-protocol/docs/FEATURE_IMPLEMENTATION_MATRIX.html). Experimental capabilities are clearly labelled and excluded from the default proof surface.

## Quick start

### Requirements

- Node.js `>=20.9` (CI uses Node 22)
- npm (workspace lockfile; use `npm ci` for reproducible installs)
- No account, API key, cloud service or database is required for local demo use.

### Run locally

```bash
git clone https://github.com/RivicQ/rivicq-protocol.git
cd rivicq-protocol
npm install
npm run dev
```

Open <http://localhost:3000>.

```bash
curl -s http://localhost:3000/api/v1/health | jq
curl -s http://localhost:3000/api/v1/protocol | jq '.algorithms[] | {id, status}'
```

### Build and verify

```bash
npm ci
npm run typecheck
npm run test:all
npm run lint
npm run build
npm run start
```

`npm run build` runs the docs sync step first, copying `docs/*.md` into the web app's static documentation bundle.

### Benchmarks

```bash
npm run bench:core                              # Node core microbenchmarks
npm run build && npm run bench:browser          # Headless Chrome run against the production build
```

The generated reports live under `benchmarks/reports/` and are rendered on `/benchmarks` with their methodology and limitations. They are single-machine microbenchmark evidence, not a capacity guarantee.

### Optional environment variables

The local demo requires no environment variables. For configurable issuer trust, external services, authentication, rate limiting and confidential-compute keys, see [Protocol Deployment](https://rivicq.github.io/rivicq-protocol/docs/PROTOCOL_DEPLOYMENT.html). Common settings include:

| Variable | Purpose |
| --- | --- |
| `RIVICQ_TRUSTED_ISSUER_KEYS` | Comma-separated trusted credential/passport issuer public keys; otherwise the public demo issuer is used |
| `RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL` | Require API-key/OIDC auth on eIDAS and TON routes |
| `RIVICQ_API_KEYS`, `RIVICQ_OIDC_*` | Optional authentication configuration for external routes |
| `RIVICQ_REDIS_URL` | Optional Redis/Valkey shared rate limiter |
| `RIVICQ_RATE_LIMIT_PER_MINUTE` | Per-client rate limit (default 60, range 10–6000) |
| `RIVICQ_EIDAS_*`, `RIVICQ_TON_*`, `RIVICQ_NOTCOIN_JETTON_MASTER` | External eIDAS/QTSP and read-only TON observation settings |
| `RIVICQ_ENCLAVE_PRIVATE_JWK`, `RIVICQ_ENCLAVE_SIGNING_KEY` | Experimental confidential-compute enclave key overrides |

The annotated reference for every runtime setting (including the enterprise control plane) is [`.env.example`](.env.example). Copy values into `apps/web/.env.local` for local Next.js development or inject them as process/host secrets; all application variables are server-side and there are no `NEXT_PUBLIC_*` variables. Never commit `.env`, `.env.local` or `.env.*` files. GitHub Actions secrets are separate and listed in [`.github/SECRETS.md`](.github/SECRETS.md).

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js web app and API routes |
| `npm run build` | Production build (syncs docs first) |
| `npm run start` | Serve the production build |
| `npm run typecheck` | Typecheck all workspaces |
| `npm run test:all` | Run all workspace tests (core, web, enterprise) |
| `npm run test:enterprise` | Run enterprise service/store/crypto/security/D1-adapter/compliance tests |
| `npm test` | Run the protocol core test suite |
| `npm run lint` | Lint the web app |
| `npm run bench:core` | Run core microbenchmarks and write `benchmarks/reports/latest.{json,md}` |
| `npm run bench:browser` | Drive headless Chrome against a production build and write `benchmarks/reports/browser-latest.{json,md}` |
| `npm run cf:build --workspace @rivicq/web` | Build the Cloudflare Workers bundle with OpenNext |
| `npm run cf:preview --workspace @rivicq/web` | Preview the Worker locally with Wrangler |
| `npm run cf:deploy:staging --workspace @rivicq/web` | Build and deploy the staging Worker |
| `npm run cf:deploy:production --workspace @rivicq/web` | Build and deploy the production Worker |
| `npm run cloudflare:audit` | Run the Cloudflare edge-hardening audit script |
| `node scripts/build-github-pages.mjs` | Build the static GitHub Pages docs site and validate registry parity |

## Product surface

| Route | Purpose |
| --- | --- |
| `/` | Controlled-pilot overview, capabilities, workflows, use cases, developer ecosystem and live status |
| `/architecture` | Interactive system and trust-boundary explorer |
| `/studio` | Proof Studio: generate, inspect and tamper with proof artifacts |
| `/explorer` | Verification explorer: raw API envelopes and verdicts |
| `/merkle` | Merkle tree builder, inclusion proofs and tamper tests |
| `/credentials` | Credential Manager: five templates, editable attributes, session wallet, public JSON download |
| `/disclosure` | Selective Disclosure workspace with explicit disclosed/hidden preview |
| `/identity` | Demo credential issue, present and verify flow with in-memory wallet |
| `/passport` | Eight-step guided Privacy Passport workflow with scenarios, preflight checks and authoritative verdict |
| `/use-cases` | Seven evidence-labelled workflows mapped to implemented, experimental and planned capabilities |
| `/benchmarks` | Core and browser benchmark reports, methodology, limits and live browser harness |
| `/settings` | Theme, reduced motion, local storage inventory and session-wallet controls |
| `/confidential` | Arcium Lab: sealed predicates, receipts and threshold shares |
| `/standards` | DID, eIDAS, BSI and TON/Notcoin interop surface |
| `/enterprise` | Enterprise console: signup/login, overview, issuers, policies, verifiers, credentials, verify, audit, compliance report, API keys, team, settings |
| `/pricing` | Proposed enterprise editions, pilot terms, add-ons and licensing |
| `/demo` | Guided demo workflows |
| `/playground` | Live API console with sample requests |
| `/docs` | All 27 documents rendered from this repository |
| `/security` | Security model, threat model, limitations and disclosure |
| `/account` | Local-only inventory and activity |
| `/api` | API route reference |
| `/legal` | Licensing and attribution map |

The hosted [GitHub Pages site](https://rivicq.github.io/rivicq-protocol/) provides the static documentation and interactive architecture diagrams; it does not host the application API.

## API v1

```
GET  /api/v1/health
GET  /api/v1/protocol
POST /api/v1/verify/knowledge
POST /api/v1/verify/range
POST /api/v1/commitments/verify
POST /api/v1/merkle/build
POST /api/v1/merkle/verify
POST /api/v1/credentials/issue-demo
POST /api/v1/credentials/verify
POST /api/v1/passport/issue-demo
POST /api/v1/passport/verify
POST /api/v1/challenges
GET  /api/v1/confidential/key
POST /api/v1/confidential/verify
POST /api/v1/confidential/receipt/verify
GET  /api/v1/standards
POST /api/v1/standards/bsi/check
POST /api/v1/standards/eidas/validate
GET  /api/v1/web3/ton/account
```

- 96 KiB request-body cap; 60 requests/minute default per client key, configurable and optionally shared through Redis/Valkey.
- Consistent error envelope with `requestId`; responses include rate-limit and request-correlation headers.
- Witness-safe structured logs: no request bodies, headers, keys, values or proofs are logged.
- Core demo and verification endpoints are public; external-service routes support optional API-key/OIDC authentication and refuse or degrade honestly when unconfigured.
- `POST /api/v1/challenges` issues a single-use nonce + `challengeId`; credential and passport verification accept the optional `challengeId` and reject unknown, expired, wrong-purpose, mismatched or reused challenges with `409 CHALLENGE_INVALID`. Challenge records are per-instance in-memory.
- No persistence. Demo issuance returns sensitive vault material in its response; use TLS and do not log response bodies.
- The eIDAS and TON routes depend on external services and are not available without configuration.

Full request/response schemas and error codes: [API Reference](https://rivicq.github.io/rivicq-protocol/docs/API_REFERENCE.html).

### Enterprise API (`/api/enterprise/v1`)

The commercial control plane exposes a separate session/API-key authenticated JSON API alongside the public `/api/v1` surface: stateless `POST /api/enterprise/v1/verify` (challenge → selective-disclosure presentation → verdict), signup/login/session/invite, organisation, members, projects, issuers (including signed status lists), verifiers, policies, credentials, challenges, audit, `GET /compliance` (an evidence-backed **self-assessment** mapped to NIST CSF, DORA, NIS2, GDPR, SOC 2 and ISO/IEC 27001 — explicitly not a certification), API keys, usage and quotas. Mutations from cookie sessions require the `x-rivicq-csrf` header; scoped API keys use `x-api-key`. Responses are `no-store`/`noindex`; credentials and API keys are shown once.

See [Enterprise platform](https://rivicq.github.io/rivicq-protocol/docs/ENTERPRISE_PLATFORM.html) for the endpoint table, role/permission matrix, data model and verification pipeline, [Enterprise security](https://rivicq.github.io/rivicq-protocol/docs/ENTERPRISE_SECURITY.html), [Enterprise deployment](https://rivicq.github.io/rivicq-protocol/docs/ENTERPRISE_DEPLOYMENT.html) and [Enterprise pricing](https://rivicq.github.io/rivicq-protocol/docs/ENTERPRISE_PRICING.html).

## SDK

`@rivicq/protocol-sdk` is a small typed client over `/api/v1`. It wraps fetch, timeouts and JSON handling, and maps API errors to `RivicQApiError`. It does **not** generate proofs, hold private keys or retry automatically. It is source-only in this release and is not published to npm.

```ts
import { RivicQClient } from '@rivicq/protocol-sdk';

const client = new RivicQClient({
  baseUrl: 'http://localhost:3000',
  timeoutMs: 15_000,
});

const health = await client.getHealth();
console.log(health.status, health.version);
```

Proof and credential generation live in `@rivicq/protocol-core`:

```ts
import { createKnowledgeProof } from '@rivicq/protocol-core';

const proof = createKnowledgeProof(privateKey, 'controlled pilot');
```

See [SDK Guide](https://rivicq.github.io/rivicq-protocol/docs/SDK_GUIDE.html) for all methods, options and integration patterns, and [Demo Guide](https://rivicq.github.io/rivicq-protocol/docs/DEMO_GUIDE.html) for the UI workflows.

## Documentation

The canonical documentation site is **<https://rivicq.github.io/rivicq-protocol/>**, generated at build time from the Markdown files in [`docs/`](docs). Every hosted page links back to the site index, the repository and the interactive diagrams.

### Complete document index (27 documents)

| Area | Document | What it covers |
| --- | --- | --- |
| Overview | [Product overview](https://rivicq.github.io/rivicq-protocol/docs/PRODUCT_OVERVIEW.html) | Scope, personas, non-goals, core principles and release posture |
| Overview | [Repository structure & frontend/backend split](https://rivicq.github.io/rivicq-protocol/docs/REPOSITORY_STRUCTURE.html) | Top-level layout, frontend/backend layers and boundaries, route inventory, data boundaries, change map and legacy quarantine |
| Overview | [Zero-knowledge, explained simply](https://rivicq.github.io/rivicq-protocol/docs/ZKP_CORE_IDEA.html) | Commit–challenge–respond in plain language, with the real Schnorr, range, Merkle and passport mappings |
| Protocol | [Protocol architecture](https://rivicq.github.io/rivicq-protocol/docs/PROTOCOL_ARCHITECTURE.html) | Layers, witness boundary, generation and verification paths, deployment topology |
| Protocol | [Standards & Web3 integration](https://rivicq.github.io/rivicq-protocol/docs/STANDARDS_INTEGRATION.html) | DID support, eIDAS QTSP connector, BSI TR-02102 mapping, read-only TON/Notcoin checks |
| Protocol | [Integrations overview](https://rivicq.github.io/rivicq-protocol/docs/INTEGRATIONS.html) | Existing, config-gated, wired, planned and explicitly absent integrations, env summary and integration rules |
| Protocol | [Proof lifecycle](https://rivicq.github.io/rivicq-protocol/docs/PROOF_LIFECYCLE.html) | Statement selection, witness handling, artifact assembly, verification and tamper rejection |
| Protocol | [Feature implementation matrix](https://rivicq.github.io/rivicq-protocol/docs/FEATURE_IMPLEMENTATION_MATRIX.html) | Every claimed capability mapped to code, API, tests and status |
| Protocol | [Privacy passport](https://rivicq.github.io/rivicq-protocol/docs/PRIVACY_PASSPORT.html) | Levels 0–3, issuer attestations, selective disclosure, issuer-bound predicates, quorum |
| Protocol | [Confidential compute (research)](https://rivicq.github.io/rivicq-protocol/docs/ARCIUM_CONFIDENTIAL_COMPUTE.html) | Sealed envelopes, confidential predicate evaluation, execution receipts, threshold shares and limits |
| Security | [Security hardening & cloud deployment](https://rivicq.github.io/rivicq-protocol/docs/SECURITY_HARDENING_ANALYSIS.html) | OpenShift/Red Hat, Keycloak, Valkey, Vault, cosign, Cloudflare controls, evidence and residual risks |
| Security | [Security model](https://rivicq.github.io/rivicq-protocol/docs/SECURITY_MODEL.html) | Trust boundaries, cryptographic assumptions, issuer trust, privacy properties and non-goals |
| Security | [Threat model](https://rivicq.github.io/rivicq-protocol/docs/THREAT_MODEL.html) | Adversaries, assets, attack surfaces, mitigations and accepted residual risks |
| Security | [Internal security review](https://rivicq.github.io/rivicq-protocol/docs/SECURITY_REVIEW.html) | Internal review scope, methodology, findings, fixes and remaining items — not a third-party audit |
| Security | [Known limitations](https://rivicq.github.io/rivicq-protocol/docs/KNOWN_LIMITATIONS.html) | The honest list: missing audit, no post-quantum security, demo issuer, JS timing, partial auth, no revocation |
| Security | [Protocol audit](https://rivicq.github.io/rivicq-protocol/docs/PROTOCOL_AUDIT.html) | Audit of the repository as received: legacy prototype findings, provenance and remediation decisions |
| Developers | [API reference](https://rivicq.github.io/rivicq-protocol/docs/API_REFERENCE.html) | Versioned HTTP surface, request/response schemas, headers, errors and rate-limit behaviour |
| Developers | [SDK guide](https://rivicq.github.io/rivicq-protocol/docs/SDK_GUIDE.html) | TypeScript SDK installation, client construction, methods, errors and integration patterns |
| Developers | [Demo guide](https://rivicq.github.io/rivicq-protocol/docs/DEMO_GUIDE.html) | Guided walkthrough of all product flows and what each demo proves — and does not prove |
| Operations | [Deployment guide](https://rivicq.github.io/rivicq-protocol/docs/PROTOCOL_DEPLOYMENT.html) | Build, containerisation, environment configuration, hosting, rate limiting and isolation |
| Operations | [Go-live checklist](https://rivicq.github.io/rivicq-protocol/docs/GO_LIVE_CHECKLIST.html) | Production gate, current status and blocking items |
| Overview | [Enterprise platform](https://rivicq.github.io/rivicq-protocol/docs/ENTERPRISE_PLATFORM.html) | Commercial control plane, API and console: architecture, RBAC, issuers, policies, selective disclosure, verification, audit and quotas |
| Overview | [Enterprise pricing & packaging](https://rivicq.github.io/rivicq-protocol/docs/ENTERPRISE_PRICING.html) | Proposed editions, pilot terms, usage allowances, add-ons, licensing and unit-economics assumptions — not an offer |
| Security | [Enterprise security & threat model](https://rivicq.github.io/rivicq-protocol/docs/ENTERPRISE_SECURITY.html) | Assets, trust boundaries, threats, implemented controls, verification evidence, gaps and audit-readiness plan |
| Operations | [Enterprise deployment & operations](https://rivicq.github.io/rivicq-protocol/docs/ENTERPRISE_DEPLOYMENT.html) | Self-hosted Node and Cloudflare Workers/D1 configuration, secrets, backup, monitoring, approval gates and rollback |
| Release | [Product roadmap](https://rivicq.github.io/rivicq-protocol/docs/PRODUCT_ROADMAP.html) | Sequencing for audit, production hardening, accounts, Groth16, revocation and post-quantum research |
| Release | [Release notes](https://rivicq.github.io/rivicq-protocol/docs/RELEASE_NOTES.html) | `v0.2.0-pilot.1` controlled pilot contents, changes, known issues and legacy history |

The source of truth for every page is the matching Markdown file in [`docs/`](docs). When adding a document, register it in [`apps/web/src/content/docs.ts`](apps/web/src/content/docs.ts) and add the Markdown file to `docs/`; the GitHub Pages build validates that the registry and files match.

Start with [Repository structure & frontend/backend split](https://rivicq.github.io/rivicq-protocol/docs/REPOSITORY_STRUCTURE.html) for where UI, API routes, server adapters, domain packages and deployment assets live, and [Integrations overview](https://rivicq.github.io/rivicq-protocol/docs/INTEGRATIONS.html) for what is integrated today versus planned or explicitly absent.

### Architecture diagrams

The documentation site includes two self-contained interactive Archify diagrams:

- [Privacy Passport — the entire system](https://rivicq.github.io/rivicq-protocol/architecture/privacy-passport.html): holder, browser witness boundary, issue and verify routes, demo issuers, local enclave runtime, passport core and crypto primitives.
- [Zero-knowledge core idea — Schnorr in one exchange](https://rivicq.github.io/rivicq-protocol/architecture/zkp-core-idea.html): commit, challenge, respond and check, with what the verifier learns and what never leaves the holder.

## Security and limitations

- Report vulnerabilities privately through GitHub private vulnerability reporting or the security contact published at [rivicq.com](https://rivicq.com). Do not open a public issue for suspected vulnerabilities. See [`SECURITY.md`](SECURITY.md).
- Read [Security Model](https://rivicq.github.io/rivicq-protocol/docs/SECURITY_MODEL.html), [Threat Model](https://rivicq.github.io/rivicq-protocol/docs/THREAT_MODEL.html), [Known Limitations](https://rivicq.github.io/rivicq-protocol/docs/KNOWN_LIMITATIONS.html) and [Go-live Checklist](https://rivicq.github.io/rivicq-protocol/docs/GO_LIVE_CHECKLIST.html) before integrating.
- The internal review documents real fixes and real gaps: [Internal Security Review](https://rivicq.github.io/rivicq-protocol/docs/SECURITY_REVIEW.html) and [Security Hardening Analysis](https://rivicq.github.io/rivicq-protocol/docs/SECURITY_HARDENING_ANALYSIS.html).
- **Not independently audited.** Not production-ready for trust decisions. Demo credentials and demo issuer keys are public and confer no identity assurance.
- **Public core API only:** no post-quantum security, no Groth16, no production issuer or key management, no revocation, and no persistence. Public single-use verification challenges and confidential-envelope replay protection are per-instance memory caches; use a shared store before multi-replica reliance. Confidential compute is a local research simulation, not the Arcium network. The enterprise control plane adds persistent SQLite/D1 storage, credential revocation, RBAC and an append-only audit trail.
- **Enterprise pilot scope:** the `/api/enterprise/v1` control plane persists to SQLite (Node) or D1 (Cloudflare, implemented but not live-verified here) and enforces RBAC, single-use challenges, issuer status lists, audit and quotas. Its compliance report is an automated self-assessment derived from stored state with explicit gaps — not an independent audit, certification or legal opinion. Issuer keys are software-sealed with an environment master key — no HSM/external KMS, SSO, tamper-evident audit or independent audit yet. Cloudflare staging/production deployment is not performed in this repository environment; see the Enterprise security and deployment documents.
- External-route authentication is optional; core demo API endpoints are public. No HSTS/CSP claim overrides the need for proxy and platform hardening.

## Deployment and operations

- **Local production:** `npm ci && npm run build && npm run start`.
- **Container:** multi-stage root [`Dockerfile`](Dockerfile) builds the web app only; it runs as a non-root user and exposes port 3000 with a health check. The legacy Rust image is preserved as `Dockerfile.legacy` and must not be used.
- **Cloudflare Workers:** OpenNext build through `apps/web/wrangler.jsonc` defines `development`, `staging` and `production` Workers. The manual/tag workflow [`.github/workflows/deploy-cloudflare.yml`](.github/workflows/deploy-cloudflare.yml) requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets. `protocol.rivicq.com` is not attached by default.
- **GitHub Pages:** [`.github/workflows/pages.yml`](.github/workflows/pages.yml) runs `scripts/build-github-pages.mjs`, publishes the generated static site to the `gh-pages` branch and requests a Pages build. It runs on relevant `main` pushes or manually. The site is documentation and diagrams only.
- **Hardening:** production security headers (CSP, HSTS, COOP/CORP), optional API-key/OIDC gate, Redis/Valkey shared rate limiting, UBI/OpenShift manifests, Vault/ESO, OSSM mTLS, cosign/SBOM/provenance artifacts and a Cloudflare edge-hardening checklist are documented in the [Deployment Guide](https://rivicq.github.io/rivicq-protocol/docs/PROTOCOL_DEPLOYMENT.html) and [Security Hardening Analysis](https://rivicq.github.io/rivicq-protocol/docs/SECURITY_HARDENING_ANALYSIS.html). Staging and production operator accounts are not provisioned by this repository.
- **Data handling:** no database, no migrations, no session store, no analytics or third-party scripts. Platform access logs must be configured not to capture request/response bodies or sensitive headers.

## CI/CD and quality checks

| Workflow | Trigger | Checks / output |
| --- | --- | --- |
| [`CI`](.github/workflows/ci.yml) | Push/PR to `main`, manual | Install, typecheck, all workspace tests, lint, production build, docs-sync verification, GitHub Pages registry validation/build |
| [`Security`](.github/workflows/security.yml) | Push/PR to `main`, weekly, manual | `npm audit --omit=dev`, CodeQL (security-extended), Gitleaks secret scan, container build/scan and SPDX SBOM |
| [`OpenSSF Scorecard`](.github/workflows/scorecard.yml) | Push to `main`, branch protection changes, weekly, manual | Scorecard SARIF upload and artifact |
| [`Deploy GitHub Pages`](.github/workflows/pages.yml) | Documentation/site/workflow changes on `main`, manual | Builds `_site` with 27 docs + 2 diagrams; publishes to `gh-pages` and requests Pages build |
| [`Deploy Cloudflare Worker`](.github/workflows/deploy-cloudflare.yml) | Version tag or manual | Builds and deploys the selected environment Worker (requires Cloudflare secrets) |
| [`CD`](.github/workflows/cd.yml), [`Release`](.github/workflows/release.yml) | Manual / version tag | Image promotion and release supply-chain workflows; see the deployment guide |

Before proposing a change, run the local verification sequence:

```bash
npm ci
npm run typecheck
npm run test:all
npm run lint
npm run build
node scripts/build-github-pages.mjs
```

The documentation-site build validates that every registry entry in `apps/web/src/content/docs.ts` has a matching `docs/<slug>.md` file and that the counts agree. Unit tests cover the core cryptographic and negative paths, web auth/rate-limit/challenge behavior, passport preflight checks and documentation link rewriting for the in-app docs renderer. Benchmark reports are reproducible evidence, not pass/fail tests.

Repository-side workflow, template, Dependabot, CODEOWNERS and secret-reference files are in place. Remote GitHub settings that cannot be changed from this repository (branch protection, environment protection/approval gates, Pages source, Actions permissions and security features) are listed in [`.github/GITHUB_SETUP.md`](.github/GITHUB_SETUP.md); workflow secrets are documented in [`.github/SECRETS.md`](.github/SECRETS.md). `.github/environments.yml` was a legacy pseudo-configuration not recognized by GitHub and has been removed.

## Repository layout

```text
apps/web/                 Next.js frontend pages/components + backend API route handlers
apps/web/src/app/         Public UI pages and /enterprise console (frontend)
apps/web/src/app/api/     Backend routes: 19 public /api/v1 + 26 enterprise /api/enterprise/v1
apps/web/src/lib/         Browser helpers (client/) and server-only adapters (server/)
apps/web/src/app/docs/    In-app documentation routes
packages/core/            Cryptographic protocol engine and tests
packages/sdk/             Typed API client (source-only)
enterprise/               @rivicq/enterprise control plane (source-available; own LICENSE)
docs/                     Source-of-truth documentation (27 Markdown files)
site/                     GitHub Pages stylesheet and hosted diagram copies
scripts/                  GitHub Pages builder, Cloudflare audit and enterprise API/UI smoke scripts
benchmarks/               Core/browser/enterprise benchmark harnesses, cases and committed reports
deploy/                   Experimental Cloudflare notes, OpenShift/UBI manifests, Kyverno policy
.github/                  Workflows, issue/PR templates, CODEOWNERS, Dependabot, setup and secrets docs
Dockerfile, Dockerfile.ubi Current web images (Node and UBI/OpenShift; UBI experimental)
Dockerfile.legacy         Legacy Rust prototype image — do not use
crosschain-hub/           Legacy prototype — unsupported, proprietary terms
helm/, terraform/         Legacy infrastructure — not part of this product
```

See [Repository structure & frontend/backend split](https://rivicq.github.io/rivicq-protocol/docs/REPOSITORY_STRUCTURE.html) for the detailed layer and boundary rules, and [Integrations overview](https://rivicq.github.io/rivicq-protocol/docs/INTEGRATIONS.html) for the integration status matrix.

## Legacy prototype warning

Do **not** deploy `crosschain-hub/`, `helm/`, `terraform/`, `Dockerfile.enterprise`, `Dockerfile.legacy`, `build.sh`, `INFRASTRUCTURE_README.md` or the legacy `docker-compose.yml` with this product. Those files describe a previous prototype with simulated cryptography and conflicting licensing; they are retained only for provenance and are documented in the [Protocol Audit](https://rivicq.github.io/rivicq-protocol/docs/PROTOCOL_AUDIT.html).

## Contributing

- Full guide: [`CONTRIBUTING.md`](CONTRIBUTING.md) — setup, frontend/backend boundaries, integration rules, verification checklist and documentation workflow.
- Bug reports, feature requests and integration requests: use the GitHub issue templates. Security reports: follow [`SECURITY.md`](SECURITY.md); do not disclose vulnerabilities publicly.
- Keep claims tied to implementation evidence, label status honestly (`implemented`, `experimental`, `planned`, `legacy`), update the relevant document and registry entry when behavior changes, and never commit secrets, real credentials or witness material.
- Repository setup and maintainer actions: [`.github/GITHUB_SETUP.md`](.github/GITHUB_SETUP.md) and [`.github/SECRETS.md`](.github/SECRETS.md).

## Licensing

| Component | License |
| --- | --- |
| Platform (`apps/`, `packages/`, root docs and configuration) | MIT — see [`LICENSE`](LICENSE) |
| Enterprise control plane (`enterprise/`, `@rivicq/enterprise`) | Source-available evaluation licence — commercial use in production or as a hosted service requires an agreement; see [`enterprise/LICENSE`](enterprise/LICENSE) |
| Legacy prototype (`crosschain-hub/`) | Proprietary — see [`LICENSE-ENTERPRISE`](LICENSE-ENTERPRISE) |
| Third-party dependencies | See [`LICENSE-NOTICE`](LICENSE-NOTICE) |

The root MIT license does not apply to `enterprise/` or `crosschain-hub/`. The RivicQ name and logo are trademarks of RivicQ Inc.; no trademark license is granted.

## Versioning and contacts

- Platform version: `0.2.0-pilot.1` (root `package.json`).
- Release: `v0.2.0-pilot.1` controlled pilot; algorithm and artifact versions are independent of the platform version.
- API version: path-based (`/api/v1`).
- Security reports: private vulnerability reporting or the security contact at [rivicq.com](https://rivicq.com).
- General and licensing: [rivicq.com](https://rivicq.com) · [GitHub repository](https://github.com/RivicQ/rivicq-protocol).

---

Copyright © 2026 RivicQ Inc. Platform code is MIT-licensed. The enterprise package is source-available under `enterprise/LICENSE`; legacy prototype remains proprietary.
