# RivicQ Protocol — Product Overview

**Version:** 0.2.0-pilot.1 (controlled pilot)
**Status:** Not independently audited. Evaluation and integration release.
**Repository:** <https://github.com/RivicQ/rivicq-protocol>
**Product URL:** this deployment.

## What this product is

RivicQ Protocol is a privacy-preserving verification platform. It lets a holder construct a cryptographic artifact that proves a **precisely scoped statement** — knowledge of a key, inclusion of a value in a set, a number inside a range, or a signature over a selectively disclosed credential — and lets an independent verifier check that artifact without receiving the private witness.

The repository ships:

| Component | Package / path | Status |
| --- | --- | --- |
| Cryptographic protocol core | `packages/core` (`@rivicq/protocol-core`) | Implemented, tested |
| Web product | `apps/web` (`@rivicq/web`) | Implemented |
| Verification API v1 | `apps/web/src/app/api/v1` | Implemented |
| TypeScript SDK | `packages/sdk` (`@rivicq/protocol-sdk`) | Experimental, source-only |
| Documentation | `docs/` and `/docs` | Implemented |
| Benchmarks | `benchmarks/` and `/benchmarks` | Implemented, local evidence |
| Legacy prototype | `crosschain-hub/` | Legacy, not verified, not deployed |

## What works today

- **Schnorr proof of knowledge** over secp256k1 with SHA-256 Fiat–Shamir. Proves possession of the private key behind a stated public key for a stated message.
- **Pedersen range proof** using bit decomposition and CDS94 OR proofs, for 1–16 bit ranges. Proves that a commitment opens to a value in `[0, 2^bits)`.
- **Pedersen commitments** over secp256k1 with an independently derived H generator, plus Poseidon commitments over BN254.
- **Poseidon Merkle trees** over BN254 with inclusion proofs, tree visualisation, and tamper rejection.
- **Selective-disclosure credentials** with demo issuance, Merkleized attributes, ECDSA issuer signatures, a nonce-bound Schnorr holder proof and did:key holder binding.
- **Experimental Privacy Passport** with levels 0–3, issuer attestations over a Merkleized claims root, issuer-bound range predicates, multi-issuer quorum and sealed-claims references.
- **Experimental Arcium-style confidential compute**: ECIES sealed envelopes, in-process predicate evaluation, signed execution receipts and Feldman VSS threshold shares. Local research simulation only.
- **ECIES envelope encryption** using P-256 ECDH, HKDF-SHA-256 and AES-256-GCM via WebCrypto.
- **Versioned verification API** with schema validation, body limits, configurable shared or per-instance rate limiting, request IDs, witness-safe logging and optional single-use verification challenges.
- **Deployment hardening**: CSP/HSTS, optional API-key/OIDC gate, Redis/Valkey shared limits, UBI/OpenShift manifests, Vault/ESO, OSSM mTLS, cosign/SBOM/provenance and Cloudflare edge controls.
- **A standards and Web3 interop surface**: did:key and DID documents, a configurable external eIDAS/QTSP connector, BSI TR-02102 algorithm mapping, and read-only TON/Notcoin observation.
- **A guided controlled-pilot experience**: redesigned shell, light/dark/system themes, reduced motion, homepage, use-case catalogue, Credential Manager, Selective Disclosure workspace, eight-step Privacy Passport workflow, settings and benchmark evidence, alongside Proof Studio, verification explorer, Merkle explorer, Arcium Lab, standards, guided demo, developer portal, API playground, security centre, documentation and licensing.
- **In-memory session wallet** for holder keys, credentials and vaults. It is intentionally ephemeral and never persisted to browser storage or the server.
- **Reproducible benchmarks** for the Node core and a real browser harness, with committed reports, environment metadata and explicit interpretation limits.

Everything marked implemented above executes real algorithms, not placeholders. Negative paths are covered by tests and by tamper controls in the UI.

## What this product is not

- **Not audited.** No independent third-party security audit has been completed. Internal review and automated tests are not a substitute.
- **Not post-quantum.** secp256k1 and P-256 are classical elliptic curves. The “quantum era” framing in RivicQ communications is a roadmap position, not a property of this release.
- **Not Groth16.** There is no zk-SNARK circuit proving, no trusted setup and no on-chain verifier in this release.
- **Not an identity authority.** Credential and passport demos use public deterministic issuer keys. Anyone can mint demo artifacts. They demonstrate selective disclosure and leveled predicates, not KYC or eIDAS compliance. DID binding identifies a key, not a legal person.
- **Not the Arcium network.** The confidential-compute module is a local simulation with no MPC cluster, hardware enclave or third-party attestation; demo enclave keys are public.
- **Not an eIDAS certification, TON custodian or payment processor.** eIDAS results come only from a configured QTSP; TON is read-only observation.
- **Not a production key-management system.** No HSM, revocation, issuer registry, RBAC or tenant isolation exists; external-service routes can require API-key/OIDC auth, but the core demo API is public.
- **Not the legacy prototype.** `crosschain-hub/` contains simulated proofs and placeholder verification. It is retained for historical reference only.

## Who it is for

- **Protocol engineers** evaluating Schnorr, Pedersen range proofs, Poseidon Merkle commitments and selective disclosure in a readable TypeScript implementation.
- **Application teams** that want an independent verification endpoint and a witness-local generation flow they can inspect end to end.
- **Security reviewers** who need explicit assumptions, negative tests and an honest limitations list.
- **Technical stakeholders** who prefer live artifacts over architecture slideware.

Typical evaluation questions this product supports:

| Question | Where to start |
| --- | --- |
| What does the system actually implement? | `/architecture`, `/security`, `FEATURE_IMPLEMENTATION_MATRIX.md` |
| Can I see a real proof and verify it myself? | `/studio`, `/explorer` |
| How are credentials selectively disclosed? | `/credentials`, `/disclosure`, `/identity` |
| How do leveled passports and bound predicates work? | `/passport`, `PRIVACY_PASSPORT.md` |
| How does verification bind a fresh server nonce? | `/identity`, `/passport`, `API_REFERENCE.md` |
| What runtime evidence exists? | `/benchmarks`, `benchmarks/README.md` |
| Which workflows are implemented, experimental or planned? | `/use-cases` |
| What does the confidential-compute simulation do? | `/confidential`, `ARCIUM_CONFIDENTIAL_COMPUTE.md` |
| How does a Merkle inclusion proof behave under tampering? | `/merkle` |
| Can I call the API without reading the SDK? | `/playground` |
| What is missing before production? | `GO_LIVE_CHECKLIST.md`, `KNOWN_LIMITATIONS.md` |

## Core design principles

1. **Witness locality.** Private keys, values, blindings and credential vaults are created and used in the browser. The proof-verification API accepts only public artifacts. The experimental confidential-compute route accepts a witness only inside an encrypted envelope addressed to the enclave key; the decrypted witness is not returned or logged.
2. **Independent verification.** The verifier does not trust a frontend-generated “valid” flag. It re-parses encodings, recomputes challenges and checks the algebraic equations.
3. **Explicit status.** Every capability is labelled implemented, experimental, planned or legacy. Status is defensible against the code.
4. **No fabricated metrics.** The product does not publish invented usage, latency, certification or customer numbers. Runtime values shown in the UI are measured per request.
5. **Bounded claims.** Proofs are about statements and assumptions, not real-world truth. The UI and documentation repeat this where it matters.

## System in one diagram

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

For the research confidential-compute flow, the witness is encrypted to the enclave key before transmission and decrypted only inside the enclave boundary.

## Repository layout

```
apps/web/                Next.js frontend pages/components and backend API route handlers
packages/core/           protocol engine and tests
packages/sdk/            typed API client (source-only)
enterprise/              source-available control plane (domain, RBAC, persistence, compliance)
docs/                    architecture, security, API, deployment, integration and repository docs
scripts/                 docs-site builder, Cloudflare audit, enterprise API/UI smoke scripts
benchmarks/              core, browser and enterprise benchmark harnesses and reports
deploy/                  experimental Cloudflare notes, OpenShift/UBI manifests, Kyverno policy
site/                    GitHub Pages stylesheet and hosted diagrams
.github/                 workflows, templates, CODEOWNERS, Dependabot, setup and secrets references
crosschain-hub/          legacy prototype — do not deploy
helm/, terraform/        legacy infrastructure — not part of this product
```

See [Repository structure & frontend/backend split](REPOSITORY_STRUCTURE.md) for layer boundaries, route inventory, data boundaries and where to add code; see [Integrations overview](INTEGRATIONS.md) for existing, config-gated, planned and absent integrations. Runtime settings are documented in the root `.env.example`; workflow secrets are listed in `.github/SECRETS.md`.

## Getting started

From the repository root:

```bash
npm install
npm run dev        # web app at http://localhost:3000
npm test           # protocol core test suite
npm run typecheck  # all workspaces
npm run build      # production build (syncs docs first)
npm run bench:core # core benchmark report
npm run test:all   # all workspace tests
```

The product has no required environment variables for local demo use. `RIVICQ_TRUSTED_ISSUER_KEYS` can add trusted credential and passport issuer public keys (comma-separated); otherwise the public demo issuer is trusted for credentials and both public demo issuers for passports. Optional confidential-compute variables: `RIVICQ_ENCLAVE_PRIVATE_JWK`, `RIVICQ_ENCLAVE_SIGNING_KEY`. Optional standards variables: `RIVICQ_EIDAS_VALIDATION_URL`, `RIVICQ_EIDAS_API_KEY`, `RIVICQ_TON_API_URL`, `RIVICQ_TON_API_KEY`, `RIVICQ_NOTCOIN_JETTON_MASTER`. Optional hardening variables: `RIVICQ_REQUIRE_AUTH_FOR_EXTERNAL`, `RIVICQ_API_KEYS`, `RIVICQ_OIDC_*`, `RIVICQ_REDIS_URL`, `RIVICQ_RATE_LIMIT_PER_MINUTE`.

## Release posture

| Area | v0.2.0-pilot.1 status |
| --- | --- |
| Cryptographic implementation | Implemented and tested for scoped statements |
| External audit | None |
| External-route authentication | Optional API key/OIDC; core demo API public |
| Demo issuer | Public by design |
| Rate limiting | In-memory or optional shared Redis/Valkey |
| Verification challenges | Single-use server nonces; per-instance memory only |
| Session wallet | In-memory only; not persisted, not secure hardware storage |
| Persistence | None in the application |
| Licensing | MIT for new platform; legacy enterprise terms for `crosschain-hub` |
| Deployment | Container, Cloudflare and UBI/OpenShift bundles documented; staging/production not provisioned by this repository |

## Licensing summary

The new platform (`apps/web`, `packages/core`, `packages/sdk`, documentation and root configuration) is MIT licensed. The legacy `crosschain-hub/` prototype remains under proprietary legacy terms. See `LICENSE`, `LICENSE-ENTERPRISE`, `LICENSE-NOTICE` and `/legal`.

## Contact

- Security reports: `security@rivicq.com`
- Licensing: `legal@rivicq.com`
- General: <https://rivicq.com>
