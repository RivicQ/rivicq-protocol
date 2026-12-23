# Repository Structure & Frontend/Backend Split

**Applies to:** v0.2.0-pilot.1
**Purpose:** explain where the frontend, backend/API, protocol core, enterprise control plane, integrations, deployment assets and legacy files live, and which boundaries must not be crossed.
**Related:** [Integrations overview](INTEGRATIONS.md), [Product overview](PRODUCT_OVERVIEW.md), [API reference](API_REFERENCE.md), [Protocol architecture](PROTOCOL_ARCHITECTURE.md).

## 1. One app, two logical layers

RivicQ Protocol is a single Next.js 16 App Router application (`apps/web`, package `@rivicq/web`) plus TypeScript workspace packages. The frontend and backend are **separate code and trust layers inside one deployable unit**, not two independently deployed services:

- The frontend is static/React UI rendered in the browser and built by Next.js.
- The backend is the set of Next.js Route Handlers (`apps/web/src/app/api/**/route.ts`) and server-only libraries (`apps/web/src/lib/server/**`).
- The same web app can run with `next start` on Node.js or as a Cloudflare Worker built with OpenNext. On Workers, persistence for the enterprise control plane must use Cloudflare D1; on Node it uses SQLite.

There is no separate backend server, database service or external API gateway in this repository.

## 2. Top-level map

| Path | Workspace / role | Runtime use |
| --- | --- | --- |
| `apps/web/` | `@rivicq/web` — Next.js UI pages, API route handlers, console, docs renderer | Builds to the Node production server or OpenNext Worker |
| `packages/core/` | `@rivicq/protocol-core` — MIT cryptographic protocol engine | Imported by server handlers, UI local generation and SDK |
| `packages/sdk/` | `@rivicq/protocol-sdk` — MIT source-only typed client for public `/api/v1` | Not published to npm in this release |
| `enterprise/` | `@rivicq/enterprise` — source-available control plane (domain service, RBAC, SQLite/D1 store, crypto, compliance) | Imported only by backend route handlers, tests and benchmarks |
| `docs/` | Canonical Markdown documentation (27 files) | Synced into `apps/web/public/docs` at web build; rendered in-app and on GitHub Pages |
| `scripts/` | GitHub Pages builder, Cloudflare hardening script, enterprise HTTP/UI smoke scripts | Local/CI tooling; not shipped in the app |
| `benchmarks/` | Core, browser and enterprise benchmark harnesses and committed reports | Local benchmark runs and `/benchmarks` data |
| `deploy/` | Cloudflare hardening notes, OpenShift/UBI Kustomize manifests, optional Keycloak/Valkey/Vault/OSSM/Kyverno assets | Experimental deployment assets; not applied by the app |
| `site/` | Static stylesheet and hosted Archify diagrams for GitHub Pages | GitHub Pages build input only |
| `project/` | Delivery reports, plans, pricing model and exported artifacts | Internal project evidence; not part of the runtime |
| `.github/` | Workflows, Dependabot, issue/PR templates, CODEOWNERS, secrets and setup references | GitHub automation and repository configuration |

### Legacy quarantine — do not build or deploy

`crosschain-hub/`, `helm/`, `terraform/`, `build.sh`, `INFRASTRUCTURE_README.md`, `Dockerfile.enterprise`, `Dockerfile.legacy` and `docker-compose.yml` belong to the earlier prototype. They use simulated cryptography, conflicting licensing and an unrelated AWS/Kubernetes/Docker Hub stack. The main CI pipeline does not build them; `.github/workflows/legacy-ci.yml` is manual-only and unsupported. New code must not import from `crosschain-hub/` and new documentation must not present it as part of the product.

`Dockerfile.ubi` **is** part of the current experimental OpenShift bundle described in `deploy/openshift/README.md`.

## 3. Frontend layer

| Path | Responsibility |
| --- | --- |
| `apps/web/src/app/**/page.tsx` | 25 public pages (including `/docs/[slug]`, `/standards`, `/pricing`, `/legal`, `/imprint`) plus the `/enterprise` catch-all console route |
| `apps/web/src/app/layout.tsx`, `globals.css` | Root shell, theme bootstrap, global styling |
| `apps/web/src/components/**` | Feature-grouped React components: shell/home/marketing, studio, verifier flows, credentials, passport, merkle, confidentiality, benchmarks, standards, enterprise console sections and shared UI primitives |
| `apps/web/src/content/**` | Static content and metadata: docs registry (`docs.ts`), API samples and protocol/architecture/use-case content |
| `apps/web/src/lib/client/**` | Browser helpers: fetch client, activity log, demo data, API samples, theme/motion preferences |
| `apps/web/public/**` | Brand assets, hosted manifest/docs copies and static files |

Frontend boundaries:

- Holder private keys, credential vaults, passports, selections and other witness material live in browser memory and never leave the browser unencrypted. The only encrypted-witness path is the experimental confidential-compute envelope (ECIES to the enclave key), documented in [Confidential compute](ARCIUM_CONFIDENTIAL_COMPUTE.md).
- The only client-side persisted values are non-sensitive preferences and the local activity log in `localStorage` (no keys, values, proofs or messages).
- Client components call same-origin `/api/v1/*` or `/api/enterprise/v1/*`; they never call third-party eIDAS/TON services directly.
- Server-only configuration that the UI needs is read in a Server Component and reduced to non-secret flags before being passed as props. For example, `/standards` receives booleans for "configured" and "has API key", not the key. API keys, OIDC settings, Redis URLs, enterprise session/master keys and enclave keys are never exposed to client components.
- There are no `NEXT_PUBLIC_*` variables in the application. Every runtime setting is server-side (see [`.env.example`](../.env.example) in the repository root).

## 4. Backend layer

| Path | Responsibility |
| --- | --- |
| `apps/web/src/app/api/v1/**/route.ts` | 19 public HTTP route handlers (verification, demo issuance, standards, confidential research) |
| `apps/web/src/app/api/enterprise/v1/**/route.ts` | 26 authenticated enterprise route handlers (control plane and verification) |
| `apps/web/src/lib/server/http.ts` | Public API wrapper: request IDs, JSON parsing, 96 KiB body cap, error envelopes, no-store/noindex, rate limiting |
| `apps/web/src/lib/server/auth.ts` | Optional API-key and OIDC bearer gate for external-service routes (eIDAS, TON) |
| `apps/web/src/lib/server/challenges.ts`, `replay.ts` | Per-instance in-memory single-use challenge and confidential-envelope replay caches |
| `apps/web/src/lib/server/rate-limit.ts` | In-memory token bucket with optional shared Redis/Valkey backend |
| `apps/web/src/lib/server/config.ts`, `standards.ts`, `enclave.ts` | Trusted issuer keys, external-service configuration/proxies, research enclave key handling |
| `apps/web/src/lib/server/logger.ts` | Structured request logs without bodies or witness data |
| `apps/web/src/lib/server/enterprise.ts` | Enterprise config parsing, production fail-closed checks, SQLite/D1 driver selection and service singleton |
| `apps/web/src/lib/server/enterprise-http.ts` | Enterprise session/CSRF/API-key auth, permissions, quotas, request wrapper, validation errors |
| `packages/core/src/` | Framework-free protocol primitives and formats: Schnorr, Pedersen, range proofs, Poseidon/MiMC, Merkle, ECIES, Arcium-style simulation, DID, BSI, TON, credentials/passports |
| `enterprise/src/` | Control-plane domain logic and persistence: service, RBAC, crypto sealing, SQLite/D1 drivers, compliance evaluator |

Backend boundaries:

- Route handlers are the only HTTP entry points. They parse and validate untrusted input, apply limits, call server libraries/domain packages and return consistent JSON envelopes.
- `packages/core` performs no network, filesystem or environment access. External calls exist only in server adapters (`standards.ts`, `auth.ts` JWKS fetch) and enterprise routes.
- Public `/api/v1` is stateless for artifacts; its challenges, replay cache and default rate limiter are per-instance memory. The enterprise control plane persists organisation, issuer, policy, credential metadata, audit, API-key hashes and usage data in SQLite or D1.
- The witness boundary applies to the backend too: public verification accepts only public artifacts. The confidential-compute simulation decrypts the encrypted witness inside the server boundary for evaluation and does not log or return it.

### Request flow

```text
Browser UI / SDK / external verifier
        │
        ├── /api/v1/* ──────────► Route handler ─► lib/server/http ─► packages/core
        │                          (rate limit, validation, stateless verdict; optional API-key/OIDC for eIDAS/TON)
        │
        └── /api/enterprise/v1/* ─► Route handler ─► enterprise-http ─► EnterpriseService ─► store
                                   (session/CSRF or scoped API key, RBAC, quotas)                  ├─ SQLite file (Node)
                                                                                                  └─ D1 binding (Workers)
```

## 5. Route inventory

### Public API (`/api/v1`, 19 handlers)

| Area | Endpoints | Notes |
| --- | --- | --- |
| Service | `GET /health`, `GET /protocol` | Liveness/version and algorithm status list |
| Challenges | `POST /challenges` | Single-use nonce, per-instance memory, 5-minute TTL |
| Proofs | `POST /verify/knowledge`, `POST /verify/range` | Public artifact verification |
| Commitments | `POST /commitments/verify` | Pedersen opening verification |
| Merkle | `POST /merkle/build`, `POST /merkle/verify` | Poseidon BN254 build and inclusion verification |
| Credentials | `POST /credentials/issue-demo`, `POST /credentials/verify` | Demo issuer; selective-disclosure presentation verification |
| Passports | `POST /passport/issue-demo`, `POST /passport/verify` | Experimental levels 0–3, predicates and quorum |
| Confidential research | `GET /confidential/key`, `POST /confidential/verify`, `POST /confidential/receipt/verify` | Experimental Arcium-style local simulation |
| Standards | `GET /standards`, `POST /standards/bsi/check`, `POST /standards/eidas/validate` | Config/status, BSI policy mapping, external QTSP proxy (optional auth gate) |
| Web3 | `GET /web3/ton/account` | Read-only TON/Notcoin observation (optional auth gate) |

### Enterprise API (`/api/enterprise/v1`, 26 handlers)

| Area | Endpoints | Notes |
| --- | --- | --- |
| Auth | `/auth/signup`, `/auth/login`, `/auth/logout`, `/auth/session`, `/auth/accept-invite` | Cookie session + CSRF for mutations |
| Organisation | `/org` | Current organisation details/settings |
| Members | `/members`, `/members/[id]` | Invite, role, enable/disable; last-owner guard |
| Projects | `/projects` | Project records |
| Issuers | `/issuers`, `/issuers/[id]`, `/issuers/[id]/status-list` | Sealed issuer keys, rotation, signed status list |
| Policies | `/policies`, `/policies/[id]` | Draft/publish lifecycle |
| Verifiers | `/verifiers`, `/verifiers/[id]` | Verifier registration and policy binding |
| Credentials | `/credentials`, `/credentials/[id]` | Issue, list and revoke |
| Challenges | `/challenges` | Persistent single-use enterprise challenges |
| Verification | `/verify` | Selective-disclosure presentation verification |
| Audit | `/audit` | Filtered, privacy-sanitised audit rows |
| Compliance | `/compliance` | Evidence-backed self-assessment; `audit.read` permission |
| API keys | `/api-keys`, `/api-keys/[id]` | Scoped, expiring keys shown once |
| Usage / quotas | `/usage`, `/quotas` | Daily counters and quota configuration |

## 6. Data and persistence boundaries

| Data | Location | Lifetime / persistence |
| --- | --- | --- |
| Holder private keys, credential vaults, passports, selections, witness | Browser memory | Cleared on refresh; never written to cookies or `localStorage` |
| Theme, reduced-motion preference, local activity log | Browser `localStorage` | Local only; non-sensitive |
| Verification artifacts and demo credential responses | HTTP request/response | Not persisted by public API; no-store responses |
| Public challenges, envelope replay cache, default rate-limit buckets | Process memory (per instance) | TTL; shared Redis/Valkey only for rate limiting; no shared challenge/replay store |
| Enterprise organisations, users, sessions, issuers (sealed keys), policies, verifiers, credentials metadata, audit, API-key hashes, usage, quotas | SQLite file (`RIVICQ_ENTERPRISE_DB_PATH`) on Node, or D1 binding `ENTERPRISE_DB` on Workers | Persistent; master key required for issuer keys; SQLite single-writer pilot scope |
| Structured logs | Process stdout/platform logs | No request bodies, keys or witness data; platform retention controls |
| Documentation and Pages site | `docs/`, generated `_site/`, `apps/web/public/docs/` | Source Markdown committed; generated outputs ignored |

## 7. Where to change what

| Task | Primary files | Also update |
| --- | --- | --- |
| Add or edit a UI page | `apps/web/src/app/<route>/page.tsx`, `apps/web/src/components/<feature>/*` | Navigation, docs/screenshots if user-facing, browser smoke when flows change |
| Add a public API endpoint | `apps/web/src/app/api/v1/<area>/route.ts`, `apps/web/src/lib/server/http.ts`, `packages/core` if cryptographic | `packages/sdk/src/index.ts`, `docs/API_REFERENCE.md`, `docs/FEATURE_IMPLEMENTATION_MATRIX.md`, tests/smoke |
| Add an enterprise capability | `enterprise/src/{types,service,store,rbac,compliance}.ts`, new route under `apps/web/src/app/api/enterprise/v1/`, `enterprise-http.ts` wrapper | Console section under `components/enterprise/sections/`, RBAC/privilege tests, HTTP/UI smoke, enterprise security/compliance docs |
| Add an external integration | Offline logic in `packages/core`; network adapter in `apps/web/src/lib/server/`; route under `/api/v1/*` | `.env.example`, deployment docs, [Integrations overview](INTEGRATIONS.md), auth/rate-limit gates, mocked/unconfigured tests |
| Add or rename a document | `docs/<SLUG>.md` + metadata in `apps/web/src/content/docs.ts` | README doc index/count, related doc links, `node scripts/build-github-pages.mjs` |
| Add deployment asset | `deploy/`, `Dockerfile*`, `.github/workflows/` | Deployment runbook, `.github/GITHUB_SETUP.md`, `.github/SECRETS.md` for new GitHub secrets |

## 8. Guardrails

- Never import `apps/web/src/lib/server/**` or `enterprise/src/**` from client components. Server code may be imported by Server Components only to derive non-secret props.
- Never add third-party network calls in browser code when they need credentials, and never log or return witness material.
- Never place secrets in `NEXT_PUBLIC_*`, client bundles, `wrangler.jsonc` vars, `deploy/` example files or tests.
- Keep the legacy directories quarantined; do not import or deploy them.
- Status labels (`implemented`, `experimental`, `planned`, `legacy`) must match code and tests. The canonical capability map is [Feature implementation matrix](FEATURE_IMPLEMENTATION_MATRIX.md); the integration map is [Integrations overview](INTEGRATIONS.md).
- Run `npm run typecheck`, `npm run test:all`, `npm run lint`, `npm run build` and `node scripts/build-github-pages.mjs` before proposing changes. Docker and live Cloudflare/OpenShift deployment are not exercised by this repository environment.
