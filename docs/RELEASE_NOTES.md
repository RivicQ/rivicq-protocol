# Release Notes — v0.2.0-pilot.1

**Date:** 2026-12-15
**Platform version:** 0.2.0-pilot.1
**Stage:** Controlled Pilot
**License:** MIT (new platform); legacy `crosschain-hub/` remains enterprise-licensed

## 1. Summary

This controlled pilot turns the v0.1 verification surface into a guided evaluation workspace. It adds a redesigned application shell, guided credential and Privacy Passport workflows, an in-memory session wallet, reproducible benchmark evidence, optional single-use server verification challenges, and a rewritten product overview.

**This remains a pre-release.** No independent third-party audit has been completed. Demo issuers are public, session wallets are memory-only, verification challenges are per-instance, and confidential compute is a local research simulation. Do not rely on this release for production trust decisions.

## 2. Highlights

- Redesigned application shell with 15-item core navigation, secondary navigation, mobile drawer, theme toggle, footer and explicit controlled-pilot labels.
- Light, dark and system theme preferences plus reduced-motion support; preferences are local to the browser.
- Rewritten homepage covering capabilities, Privacy Passport workflow, use cases, developer surface, trust boundaries, live status and proof-system evidence.
- Eight-step guided Privacy Passport workflow with four scenarios, privacy preview, issuer issuance, minimal disclosure, predicates, nonce-bound presentation, structural preflight checks and a separate authoritative verifier verdict.
- Credential Manager with five templates, editable attributes, session wallet, public credential/vault downloads and links into selective disclosure.
- Selective Disclosure workspace with explicit disclosed/hidden preview, verifier presets, local/API verification and tamper controls.
- In-memory session wallet for holder keys, credentials and vaults. It is intentionally not persisted to localStorage, cookies, IndexedDB or the server.
- New `/credentials`, `/disclosure`, `/use-cases`, `/benchmarks` and `/settings` routes.
- Committed Node core microbenchmark report and real-browser benchmark harness with methodology, environment and interpretation limits on `/benchmarks`.
- `POST /api/v1/challenges` issues single-use nonces; credential and passport verification accept an optional `challengeId`. Unknown, expired, wrong-purpose, mismatched and reused challenges return `409 CHALLENGE_INVALID`.
- Theme-aware UI primitives, readable light-theme overrides, consistent focus/error/success states and reduced-motion handling.
- Version surfaces updated to `v0.2.0-pilot.1`; algorithm and artifact versions remain independent.

## 3. Product surface changes

| Route | Change |
| --- | --- |
| `/` | Rewritten controlled-pilot overview with capability status, workflows, use cases and evidence |
| `/credentials` | New Credential Manager |
| `/disclosure` | New selective-disclosure workspace |
| `/use-cases` | New seven-workflow evidence catalogue |
| `/benchmarks` | New benchmark evidence page and browser harness |
| `/settings` | New local preferences, storage inventory and wallet controls |
| `/passport` | Rewritten eight-step guided workflow |
| `/identity` | Rebuilt around the in-memory session wallet and API challenge support |
| All routes | New application shell, navigation, theme and reduced-motion support |

Existing routes remain available, including `/studio`, `/explorer`, `/merkle`, `/confidential`, `/standards`, `/demo`, `/playground`, `/developers`, `/docs`, `/api`, `/security`, `/account` and `/legal`.

## 4. API v1

The v1 path remains stable. Additions:

- `POST /api/v1/challenges`
- Optional `challengeId` on `POST /api/v1/credentials/verify` and `POST /api/v1/passport/verify`
- `409 CHALLENGE_INVALID` error code

Existing request shapes remain valid. The new endpoint and field are additive.

Endpoint list:

- `GET /api/v1/health`
- `GET /api/v1/protocol`
- `POST /api/v1/verify/knowledge`
- `POST /api/v1/verify/range`
- `POST /api/v1/commitments/verify`
- `POST /api/v1/merkle/build`
- `POST /api/v1/merkle/verify`
- `POST /api/v1/credentials/issue-demo`
- `POST /api/v1/credentials/verify`
- `POST /api/v1/passport/issue-demo`
- `POST /api/v1/passport/verify`
- `POST /api/v1/challenges`
- `GET /api/v1/confidential/key`
- `POST /api/v1/confidential/verify`
- `POST /api/v1/confidential/receipt/verify`
- `GET /api/v1/standards`
- `POST /api/v1/standards/bsi/check`
- `POST /api/v1/standards/eidas/validate`
- `GET /api/v1/web3/ton/account`

Characteristics:

- Core demo and verification endpoints remain public; eIDAS and TON can require API-key/OIDC auth.
- 96 KiB body cap, 60 requests/minute default per client key, structured witness-safe logs and consistent request IDs.
- Single-use challenges are held in per-instance memory for five minutes and are consumed on the first verification attempt, including failures.
- The challenge store is not shared across replicas or restarts. Require a shared store or sticky routing before relying on challenge freshness at scale.

## 5. Benchmarks

- `npm run bench:core` runs the Node core microbenchmark suite and writes `benchmarks/reports/latest.{json,md}`.
- `npm run build && npm run bench:browser` drives headless Chrome through the production `/benchmarks` page and writes `benchmarks/reports/browser-latest.{json,md}`.
- Reports include the runtime, CPU, sample counts, warm-up policy, timing clock, git commit and explicit limitations.
- Benchmarks are single-machine runtime evidence. They are not a security proof, SLA, capacity guarantee or production throughput measurement.
- Browser timings are interactive client-side measurements and vary with device, power state and background load.

## 6. Verification evidence

Local checks for this controlled pilot:

```bash
npm run typecheck
npm run test:all
npm run lint
npm run build
npm run bench:core
npm run bench:browser
node scripts/build-github-pages.mjs
```

Automated tests cover core cryptography and negative paths, web auth/rate limiting, challenge lifecycle, passport preflight checks and documentation links. Reports from the benchmark commands are committed as evidence. No independent audit, penetration test, formal verification or accessibility certification is claimed.

## 7. Security posture

- Witnesses remain client-side for proof and credential flows; verification endpoints accept public artifacts.
- Demo issuance is the one endpoint that returns private vault material; it is clearly labelled and uses a public deterministic key.
- Credential and passport verification enforce issuer allowlists and nonce binding.
- Single-use server challenges add replay resistance when verifiers opt in; they are per-instance and do not replace a shared replay service.
- Session wallet material is memory-only and disappears on refresh. It is not secure memory and cannot be reliably zeroized.
- External-service routes have an optional API-key/OIDC gate; core demo endpoints remain public. No RBAC or tenant isolation.
- CSP/HSTS and related headers are emitted in production; CSP still allows inline scripts (documented residual risk).
- No post-quantum claim, no Groth16 claim, no production issuer lifecycle and no revocation.

Read `SECURITY_MODEL.md`, `THREAT_MODEL.md` and `KNOWN_LIMITATIONS.md` before integrating.

## 8. Known issues

- No independent third-party audit or formal verification.
- Demo issuers are public; anyone can mint demo credentials and passports.
- Challenge and confidential-envelope replay stores are per-instance memory; multi-replica deployments need a shared store.
- Session wallet is in-memory only and is not hardware-backed secure storage.
- No persistence, revocation, production issuer onboarding, RBAC or tenant isolation.
- Browser benchmarks are local runtime samples, not fleet capacity measurements.
- CSP allows inline scripts; no WAF/DDoS rules are applied by the repository.
- Cloudflare and OpenShift artifacts are not provisioned or live-tested from this repository.
- The legacy `crosschain-hub/` prototype remains present, unsupported and unsafe to deploy.

## 9. Previous release — v0.1.0-rc.1

v0.1.0-rc.1 introduced the standalone platform: real Schnorr, Pedersen/CDS94 range proofs, Poseidon Merkle trees, ECIES, selective-disclosure credentials, experimental Privacy Passport and Arcium-style confidential compute, the stateless `/api/v1` surface, documentation, internal review and deployment manifests. See the v0.1.0-rc.1 release history in Git for its full change list.

## 10. Licensing and support

- New platform: MIT (`LICENSE`).
- Legacy prototype: enterprise terms (`LICENSE-ENTERPRISE`).
- Third-party notices: `LICENSE-NOTICE`.
- The RivicQ name and logo remain trademarks of RivicQ Inc.; no trademark licence is granted.
- Security reports: `security@rivicq.com` or GitHub private vulnerability reporting.
- General and licensing: `rivicq.com`.
