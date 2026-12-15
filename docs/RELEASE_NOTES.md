# Release Notes — v0.1.0-rc.1

**Date:** 2026-12-10
**Platform version:** 0.1.0
**Stage:** Release Candidate
**License:** MIT (new platform); legacy `crosschain-hub/` remains enterprise-licensed

## 1. Summary

This release introduces RivicQ Protocol as a standalone, inspectable product. It replaces the previous prototype’s simulated cryptography with real implementations, a stateless verification API, an interactive Next.js experience and honest documentation.

**This is a pre-release.** No independent audit has been completed. Do not rely on it for production trust decisions.

## 2. Highlights

- Real Schnorr proofs of knowledge over secp256k1.
- Real Pedersen commitments and CDS94 OR range proofs (1–16 bits).
- Real Poseidon Merkle trees and inclusion proofs over BN254.
- Real selective-disclosure credentials with Merkleized attributes, ECDSA issuer signatures and Schnorr holder proofs.
- Experimental leveled Privacy Passport (L0–L3) with issuer attestations, issuer-bound range predicates, multi-issuer quorum and sealed-claims references.
- Experimental Arcium-style confidential compute: ECIES sealed envelopes, in-process predicate evaluation, signed execution receipts and Feldman VSS threshold shares.
- Real ECIES (P-256 ECDH + HKDF-SHA-256 + AES-256-GCM).
- Stateless `/api/v1` verification API with strict parsing, body caps and rate limiting.
- Full product surface: architecture explorer, Proof Studio, verification explorer, Merkle workbench, identity workbench, passport workbench, Arcium Lab, guided demo, playground, docs, security, account centre and legal pages.
- Internal audit of the legacy prototype with file/line evidence.
- 57 automated tests (50 core + 7 web) focused on valid, tampered, auth and rate-limit paths, including DID, BSI policy, TON address, passport-level and sealed-envelope cases.
- `did:key` support over secp256k1 with DID documents and holder DID binding in credentials.
- Configurable external eIDAS/QTSP validation connector (503 until configured).
- BSI TR-02102-1 algorithm policy mapping; explicitly not a certification.
- Read-only TON account observation and optional Notcoin jetton observation.
- Cloudflare Workers build via OpenNext, plus deployment workflow and edge-hardening script.
- Optional API-key/OIDC gate for external-service routes, fail-closed when required but unconfigured.
- Optional Redis/Valkey shared rate limiter with hashed client keys and in-memory fallback.
- CSP/HSTS and additional security headers in production.
- UBI/OpenShift Kustomize bundle with restricted SCC posture, NetworkPolicy, HPA/PDB, Vault/ESO, Keycloak, OSSM and Kyverno examples.
- Release supply chain: Trivy gate, SPDX SBOM, keyless cosign, SBOM attestation, build provenance and promotion verification.
- Visual system refreshed to the RivicQ palette and Figtree typography.
- Clear separation from the legacy `crosschain-hub` prototype and from RivicQ CSPM/EaaS.

## 3. New packages

| Package | Description |
| --- | --- |
| `@rivicq/protocol-core` | Cryptographic engine (TypeScript) |
| `@rivicq/protocol-sdk` | Typed API client (source-only) |
| `@rivicq/web` | Next.js application and API |

## 4. API v1

Endpoints:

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
- `GET /api/v1/confidential/key`
- `POST /api/v1/confidential/verify`
- `POST /api/v1/confidential/receipt/verify`
- `GET /api/v1/standards`
- `POST /api/v1/standards/bsi/check`
- `POST /api/v1/standards/eidas/validate`
- `GET /api/v1/web3/ton/account`

Characteristics:

- Core demo/verification endpoints are public and stateless; eIDAS and TON can require API-key/OIDC auth.
- 96 KiB body cap.
- 60 requests/minute default per client key; shared across replicas when `RIVICQ_REDIS_URL` is set.
- Structured logs without request bodies.
- Consistent error envelope with `requestId`.

See `docs/API_REFERENCE.md`.

## 5. Corrected legacy claims

The legacy prototype (`crosschain-hub/`) claimed Groth16 proofs, post-quantum readiness and regulatory compliance. Review found:

- “Proofs” generated with `Math.random()` and verified by array length.
- XOR substituted for MiMC.
- Repeating-key XOR substituted for ECIES.
- Solana program ID set to the SPL Token program address.
- eIDAS functions that ignore signature bytes.
- Tests asserting the mocks.
- Conflicting licensing.

The legacy code remains for provenance only, is excluded from the new build, and is documented in `docs/PROTOCOL_AUDIT.md`. It is not supported.

## 6. Documentation

Twenty-one documents are shipped, including:

- `PRODUCT_OVERVIEW`, `ZKP_CORE_IDEA`, `PROTOCOL_ARCHITECTURE`, `PROOF_LIFECYCLE`
- `PRIVACY_PASSPORT`, `ARCIUM_CONFIDENTIAL_COMPUTE`, `STANDARDS_INTEGRATION`
- `FEATURE_IMPLEMENTATION_MATRIX`, `API_REFERENCE`, `SDK_GUIDE`, `DEMO_GUIDE`
- `PROTOCOL_DEPLOYMENT`, `GO_LIVE_CHECKLIST`, `PRODUCT_ROADMAP`, `RELEASE_NOTES`
- `SECURITY_HARDENING_ANALYSIS`, `SECURITY_MODEL`, `THREAT_MODEL`, `SECURITY_REVIEW`, `KNOWN_LIMITATIONS`, `PROTOCOL_AUDIT`

Docs are rendered in-app at `/docs`; Markdown files are the source of truth.

## 7. Security posture

- Witness stays client-side for proof and credential flows; verification endpoints accept public artifacts only. The research confidential-compute route accepts a witness only inside an encrypted envelope.
- Demo issuance is the one endpoint that returns private vault material; it is clearly labelled and uses a public deterministic key.
- Credential verification enforces an issuer allowlist and nonce binding.
- External-service routes have an optional API-key/OIDC gate; core demo endpoints remain public. No persistence, revocation, RBAC or external audit.
- CSP/HSTS are emitted in production; the CSP allows inline scripts (documented residual risk).
- Container scanning/signing and SBOM/provenance are automated but have not run because no release tag can be pushed.
- No post-quantum claim.

Read `docs/SECURITY_MODEL.md` and `docs/KNOWN_LIMITATIONS.md` before integrating.

## 8. Breaking changes

Relative to the legacy prototype, everything is a breaking change. There is no compatibility layer:

- Different package names, APIs, artifact formats and deployment model.
- Legacy Solana/EVM/eIDAS/Arcium code is not exposed.
- Legacy Docker/Helm/Terraform are not part of this deployment.

If you depended on the prototype’s UI or “proof” format, migrate to the new core and API; the formats are intentionally incompatible.

## 9. Known issues

- No third-party audit.
- External-route auth is optional; core demo API remains unauthenticated. No RBAC or tenant isolation.
- Shared rate limiting requires `RIVICQ_REDIS_URL`; otherwise per instance. Workers remain per isolate.
- No persistence, replay cache or revocation.
- Demo issuer is public and insecure for identity.
- CSP allows inline scripts; no WAF/DDoS rules are applied.
- OpenShift/Cloudflare artifacts are not live-deployed.
- No production issuer key management.
- The local production build, lint, typecheck and tests pass; the container image could not be built in the release environment (Docker unavailable).
- Staging and production deployments are not provisioned.
- HTTP hardening is implemented with a documented CSP inline-script gap.
- The previous Next.js 14 / React 18 / Zod 3 stack was upgraded to Next.js 16.5.1, React 19.3.1 and Zod 4.6.7 after `npm audit` reported critical advisories; production dependency audit now reports 0 vulnerabilities.

## 10. Verification

```bash
npm ci
npm run typecheck
npm run test:all
npm run lint
npm run build
npm run start
```

Then:

```bash
curl -s http://localhost:3000/api/v1/health | jq
```

Open `/demo`, `/studio`, `/merkle`, `/identity` and `/explorer` and exercise the tamper controls. Every tamper should fail.

## 11. Licensing

- New platform: MIT (`LICENSE`).
- Legacy prototype: enterprise terms (`LICENSE-ENTERPRISE`).
- Third-party notices: `LICENSE-NOTICE`.
- The RivicQ name and logo remain trademarks of RivicQ Inc.; no trademark licence is granted.

## 12. Upgrade and support

There is no upgrade path from the legacy prototype. For evaluation support, use the repository issues. For security reports, email `security@rivicq.com` privately.

## 13. What’s next

See `docs/PRODUCT_ROADMAP.md`: independent audit, authentication, shared rate limiting, production issuers, revocation and operational maturity.
