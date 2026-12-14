# RivicQ Protocol

<p align="center">
  <img src="apps/web/public/brand/rivicq-logo.svg" alt="RivicQ" width="96" height="96" />
</p>

<p align="center">
  <strong>Privacy-preserving verification with real cryptography.</strong><br />
  Prove a statement. Disclose only what is required. Let any verifier check it independently.
</p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/version-0.1.0--rc.1-blue" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-green" />
  <img alt="Status" src="https://img.shields.io/badge/status-release%20candidate-orange" />
  <img alt="Audit" src="https://img.shields.io/badge/audit-none%20yet-critical" />
</p>

> **Honest status:** v0.1.0 Release Candidate. No independent third-party audit. No post-quantum security. No Groth16. Demo credentials are not identity. See [Known Limitations](docs/KNOWN_LIMITATIONS.md).

## What this is

RivicQ Protocol is a standalone privacy verification product. Holders generate proofs in the browser from private witness; verifiers check public artifacts through a stateless HTTP API. The same TypeScript engine powers both sides.

It is not a blockchain, a token, a compliance certification, an identity provider or a fork of the previous prototype. It is deliberately separate from RivicQ CSPM and EaaS.

New to the cryptography? Start with [Zero-knowledge, explained simply](docs/ZKP_CORE_IDEA.md), then follow the proof through [Proof lifecycle](docs/PROOF_LIFECYCLE.md).

## What works today

| Capability | Algorithm | Status |
| --- | --- | --- |
| Proof of knowledge | Schnorr over secp256k1, SHA-256 Fiat–Shamir | **Implemented** |
| Range proof | Pedersen commitments + CDS94 OR proofs, 1–16 bits | **Implemented** |
| Commitments | Pedersen secp256k1; Poseidon BN254 | **Implemented** |
| Merkle inclusion | Poseidon BN254, up to 4096 leaves in core | **Implemented** |
| Envelope encryption | ECIES P-256 + HKDF-SHA-256 + AES-256-GCM | **Implemented** |
| Selective disclosure | Merkleized attributes, ECDSA issuer, Schnorr holder proof | **Experimental** |
| Privacy passport | Levels 0–3, issuer attestations, issuer-bound range predicates, quorum | **Experimental** |
| Confidential compute (research) | Arcium-style sealed envelopes, predicate evaluation, execution receipts | **Experimental** |
| DID identity binding | did:key secp256k1, DID documents, holder DID in signed credential | **Implemented** |
| eIDAS connector | Configurable external QTSP validation proxy | **Experimental** |
| BSI TR-02102 mapping | Algorithm policy checker, not certification | **Experimental** |
| TON / Notcoin | Address validation, read-only account/jetton observation | **Experimental** |
| MiMC permutation | RivicQ MiMC-7-style, not circomlib-compatible | **Experimental** |
| Groth16 / zk-SNARK circuits | — | **Planned** |
| On-chain verification | — | **Legacy prototype only, unsupported** |

Witness (private keys, values, blindings, credential vaults) never goes to the proof-verification API. Generation is client-side. For the experimental confidential-compute path, the witness is encrypted to the enclave key; the simulation decrypts inside the server enclave boundary. See [Proof Lifecycle](docs/PROOF_LIFECYCLE.md).

## Quick start

```bash
git clone https://github.com/RivicQ/rivicq-protocol.git
cd rivicq-protocol
npm install
npm run dev
```

Open `http://localhost:3000`. No accounts, keys or cloud services required.

```bash
curl -s http://localhost:3000/api/v1/health | jq
curl -s http://localhost:3000/api/v1/protocol | jq '.algorithms[] | {id, status}'
```

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the web app |
| `npm run build` | Production build (syncs docs first) |
| `npm run start` | Serve the production build |
| `npm run typecheck` | Typecheck all workspaces |
| `npm run test:all` | Run all workspace tests |
| `npm run lint` | Lint the web app |
| `npm run cf:build --workspace @rivicq/web` | Build the Cloudflare Workers bundle via OpenNext |
| `npm run cf:preview --workspace @rivicq/web` | Preview the Worker locally |

## Product surface

- `/` — overview, live health, algorithm status
- `/architecture` — interactive system explorer
- `/studio` — generate, inspect and tamper with proofs
- `/explorer` — raw API envelopes and verdicts
- `/merkle` — build trees and inclusion proofs
- `/identity` — demo credential issue/present/verify
- `/passport` — leveled privacy passport issue/present/verify
- `/confidential` — Arcium Lab: sealed predicates, receipts, threshold shares
- `/standards` — DID, eIDAS, BSI, TON/Notcoin interop
- `/demo` — four guided workflows
- `/playground` — live API console with samples
- `/docs` — 21 documents, rendered from this repository
- `/security` — model, threats, limitations, disclosure
- `/account` — local-only inventory and activity
- `/api` — endpoint reference
- `/legal` — licensing map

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
GET  /api/v1/confidential/key
POST /api/v1/confidential/verify
POST /api/v1/confidential/receipt/verify
GET  /api/v1/standards
POST /api/v1/standards/bsi/check
POST /api/v1/standards/eidas/validate
GET  /api/v1/web3/ton/account
```

- 96 KiB body cap, 60 requests/minute default per client key; optional shared Redis/Valkey limiter.
- Consistent error envelope with `requestId`.
- External-service routes support optional API-key/OIDC auth; core demo endpoints remain public.
- CSP, HSTS, COOP/CORP and strict security headers in production.
- No persistence. Nothing is stored server-side.
- eIDAS and TON routes depend on external services and refuse or degrade honestly when unconfigured.

Full schemas: [docs/API_REFERENCE.md](docs/API_REFERENCE.md). Typed client: `@rivicq/protocol-sdk`.

## Repository layout

```
apps/web                 Next.js app, API routes and UI
packages/core            Cryptographic engine and verifiers
packages/sdk             Typed API client
docs                     Source-of-truth documentation
crosschain-hub           Legacy prototype — unsupported, enterprise-licensed
helm, terraform, ...     Legacy infrastructure — do not use for this product
```

Do not deploy `crosschain-hub/`, `helm/`, `terraform/`, `Dockerfile.enterprise`, `build.sh` or the legacy compose file with this product. See [Legacy Protocol Audit](docs/PROTOCOL_AUDIT.md).

## Security

- Report vulnerabilities privately to `security@rivicq.com`.
- Read [Security Model](docs/SECURITY_MODEL.md), [Threat Model](docs/THREAT_MODEL.md) and [Known Limitations](docs/KNOWN_LIMITATIONS.md) before integrating.
- The internal review documents real fixes and real gaps: [Security Review](docs/SECURITY_REVIEW.md).
- Hardening and cloud controls, with evidence and residual risks: [Security Hardening Analysis](docs/SECURITY_HARDENING_ANALYSIS.md).
- Not audited. Not production-ready for trust decisions.

## Documentation

Browse the full documentation with interactive architecture diagrams at **<https://rivicq.github.io/rivicq-protocol/>**.

| Start here | Details |
| --- | --- |
| [Product overview](docs/PRODUCT_OVERVIEW.md) | Scope, personas, non-goals |
| [Zero-knowledge core idea](docs/ZKP_CORE_IDEA.md) | Commit–challenge–respond, range proofs, Merkle disclosure |
| [Architecture](docs/PROTOCOL_ARCHITECTURE.md) | Layers, trust boundaries, failure modes |
| [Proof lifecycle](docs/PROOF_LIFECYCLE.md) | Witness handling and tamper behaviour |
| [Feature matrix](docs/FEATURE_IMPLEMENTATION_MATRIX.md) | Every capability and its status |
| [Privacy passport](docs/PRIVACY_PASSPORT.md) | Levels, predicates, quorum, verification |
| [Confidential compute](docs/ARCIUM_CONFIDENTIAL_COMPUTE.md) | Sealed envelopes, receipts, limits |
| [API reference](docs/API_REFERENCE.md) | Request/response schemas |
| [SDK guide](docs/SDK_GUIDE.md) | TypeScript integration |
| [Demo guide](docs/DEMO_GUIDE.md) | What each demo proves |
| [Deployment](docs/PROTOCOL_DEPLOYMENT.md) | Build, hosting, isolation |
| [Go-live checklist](docs/GO_LIVE_CHECKLIST.md) | Production gate and blockers |
| [Roadmap](docs/PRODUCT_ROADMAP.md) | Sequencing and research |
| [Release notes](docs/RELEASE_NOTES.md) | v0.1.0-rc.1 contents |

## Licensing

| Component | License |
| --- | --- |
| New platform (`apps/`, `packages/`, root docs) | MIT — see [LICENSE](LICENSE) |
| Legacy prototype (`crosschain-hub/`) | Proprietary — see [LICENSE-ENTERPRISE](LICENSE-ENTERPRISE) |
| Third-party dependencies | See [LICENSE-NOTICE](LICENSE-NOTICE) |

The root MIT license does not apply to `crosschain-hub/`. The RivicQ name and logo are trademarks of RivicQ Inc.; no trademark license is granted.

## Versioning

Platform `0.1.0`; release `v0.1.0-rc.1`. Algorithm and artifact versions are independent of the platform version. API version is in the path (`/api/v1`).

---

Copyright © 2026 RivicQ Inc. Platform code is MIT-licensed. Legacy prototype remains proprietary.
