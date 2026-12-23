# Feature Implementation Matrix

**Applies to:** v0.2.0-pilot.1
**Legend:** Implemented = real, exercised code; Experimental = implemented but not recommended for production reliance; Planned = not built; Legacy = old prototype, unsupported.

## 1. Protocol capabilities

| Capability | Core | API v1 | Web UI | SDK | Tests | Status | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Schnorr knowledge proof | Yes | `/verify/knowledge` | Proof Studio | `verifyKnowledge` | Positive + tamper | Implemented | secp256k1, SHA-256 Fiat–Shamir |
| Pedersen commitment | Yes | `/commitments/verify` | Proof Studio | `verifyCommitment` | Positive + tamper | Implemented | Opening verification reveals the value |
| Pedersen range proof | Yes | `/verify/range` | Proof Studio | `verifyRange` | Positive + tamper | Implemented | 1–16 bits, CDS94 OR proofs |
| Poseidon Merkle build | Yes | `/merkle/build` | Merkle Workbench | `buildMerkleTree` | Positive + tamper | Implemented | BN254; API build cap 256 leaves |
| Poseidon Merkle inclusion | Yes | `/merkle/verify` | Merkle Workbench | `verifyMerkleProof` | Positive + tamper | Implemented | Path/index consistency enforced |
| Demo credential issuance | Yes | `/credentials/issue-demo` | Identity Workbench | `issueDemoCredential` | Positive | Experimental | Public deterministic issuer |
| Selective disclosure presentation | Yes | — (local) | Identity Workbench | — | Positive | Experimental | Constructed in the holder client |
| Credential presentation verification | Yes | `/credentials/verify` | Identity Workbench | `verifyCredential` | Positive + tamper | Experimental | Issuer allowlist + nonce binding |
| Privacy passport issuance (L0–L3) | Yes | `/passport/issue-demo` | Passport Workbench | `issueDemoPassport` | Level + policy tests | Experimental | Public demo issuers; L3 adds quorum + sealed reference |
| Passport presentation construction | Yes | — (local) | Passport Workbench | — | Positive | Experimental | Constructed in the holder client |
| Passport presentation verification | Yes | `/passport/verify` | Passport Workbench | `verifyPassport` | Positive + tamper | Experimental | Issuer allowlist, level policy, nonce binding |
| Issuer-bound range predicates | Yes | `/passport/verify` | Passport Workbench | — | Positive + tamper | Experimental | Pedersen commitment relation + nonce-bound CDS94 proof |
| Multi-issuer quorum (L3) | Yes | `/passport/issue-demo` | Passport Workbench | `issueDemoPassport` | Positive | Experimental | Two distinct issuer keys, two predicate claims |
| Sealed-claims reference (L3) | Yes | `/passport/issue-demo` | Passport Workbench | `issueDemoPassport` | Positive | Experimental | Reference checked; envelope not decrypted at passport verification |
| Sealed confidential envelope | Yes | `/confidential/verify` | Arcium Lab | `verifyConfidentialEnvelope` | Round trip + tamper | Experimental | ECIES P-256; 64 KiB; 5–3,600 s TTL |
| Enclave predicate evaluation | Yes | `/confidential/verify` | Arcium Lab | `verifyConfidentialEnvelope` | Positive + replay | Experimental | In-process simulation; witness not returned |
| Execution receipts | Yes | `/confidential/receipt/verify` | Arcium Lab | `verifyConfidentialReceipt` | Positive + tamper | Experimental | secp256k1 signer; proves authorship only |
| Threshold secret sharing | Yes | — (local) | Arcium Lab | — | Positive + negative | Experimental | Feldman VSS over secp256k1; research only |
| Envelope replay cache | No | `/confidential/verify` | Arcium Lab | n/a | Replay test | Experimental | Per-instance memory; not shared across replicas |
| ECIES envelope encryption | Yes | — (local) | Guided Demo | — | Round trip + tamper | Implemented | P-256/HKDF/AES-256-GCM; 64 KiB |
| Poseidon commitment | Yes | — | — | — | Positive | Implemented | Available in core |
| MiMC permutation | Yes | — | — | — | Sanity only | Experimental | Not used in proofs; not circomlib-compatible |
| Groth16 zk-SNARK | No | No | No | No | No | Planned | Requires circuits, setup, audit |
| Post-quantum signatures | No | No | No | No | No | Planned | Research only |
| On-chain verification | No | No | No | No | No | Legacy | `crosschain-hub` only; unsupported |
| Revocation / status list | No | No | No | No | No | Planned | Critical production gap |
| Key management (HSM/KMS) | No | No | No | No | No | Planned | No production issuer lifecycle |
| Authentication / RBAC | Partial | External routes | No | No | API-key tests | Experimental | API-key/OIDC gate for eIDAS/TON; no RBAC or tenant isolation |
| Single-use verification challenges | Yes | `/challenges`, optional `challengeId` | Identity/Passport | `createChallenge` | Lifecycle tests | Implemented | Per-instance memory; 5-minute TTL; consumed on first attempt |
| In-memory session wallet | n/a | No | Credential/Passport/Identity | n/a | Manual UI flow | Implemented | Keys/vaults never persisted; lost on refresh |
| Core microbenchmarks | Yes | No | `/benchmarks` report | n/a | Reproducible runner | Implemented | Single-machine synthetic evidence |
| Browser benchmarks | Yes | No | `/benchmarks` harness | n/a | Headless Chrome runner | Implemented | Interactive/headless local timings; not capacity |
| Persistence / audit trail | No | No | No | No | No | Planned | Stateless artifacts; transient in-memory challenge/replay state only |
| Shared rate limiting | No | Yes | No | No | Redis live test | Implemented | Redis/Valkey Lua bucket; in-memory fallback |
| CSP/HSTS headers | No | Yes | Yes | n/a | Header smoke | Implemented | CSP allows inline scripts; WAF not included |
| OpenShift/UBI deployment | n/a | n/a | n/a | n/a | Kustomize render | Experimental | Not applied to a live cluster |
| Signed images + SBOM/provenance | n/a | n/a | n/a | n/a | Workflow review | Experimental | Workflow not executed |
| DID did:key (secp256k1) | Yes | Status only | `/standards` | — | Positive + tamper | Implemented | Parse, derive, resolve, DID document |
| Credential holder DID binding | Yes | `/credentials/issue-demo` | Identity Workbench | `issueDemoCredential` | Positive + tamper | Experimental | `holderDid` is signed and checked |
| eIDAS connector | No | `/standards/eidas/validate` | `/standards` | `validateEidas` | Config/negative | Experimental | External QTSP service required; not local validation |
| BSI TR-02102 policy check | Yes | `/standards/bsi/check` | `/standards` | `checkBsi` | Positive | Experimental | Algorithm mapping, not certification |
| TON address validation | Yes | `/web3/ton/account` | `/standards` | `getTonAccount` | Positive + tamper | Implemented | CRC16, base64url, workchain checks |
| TON account observation | No | `/web3/ton/account` | `/standards` | `getTonAccount` | Live smoke | Experimental | Public API dependency; read-only |
| Notcoin jetton observation | No | `/web3/ton/account` | `/standards` | `getTonAccount` | Config-gated | Experimental | Requires jetton master env; read-only |

## 2. Web experience

| Route | Purpose | Live API | Persistence | Status |
| --- | --- | --- | --- | --- |
| `/` | Product overview, live health, session stats | Health | Local aggregate | Implemented |
| `/architecture` | Interactive layered architecture explorer | No | None | Implemented |
| `/studio` | Generate and verify knowledge/range/commitment artifacts | Verify endpoints | None | Implemented |
| `/explorer` | Inspect raw API envelopes and verdicts | Verify endpoints | None | Implemented |
| `/merkle` | Build trees, select leaves, verify inclusion, tamper | Merkle endpoints | None | Implemented |
| `/credentials` | Five templates, editable attributes, session wallet, public download | Issue endpoint | In-memory session | Implemented |
| `/disclosure` | Explicit disclosed/hidden preview and presentation flow | Credential endpoints | In-memory session | Implemented |
| `/identity` | Issue demo credential, present, verify, tamper, server challenge | Credential endpoints | In-memory session | Implemented |
| `/passport` | Eight-step guided passport workflow, predicates, preflight, verify, tamper, challenge | Passport endpoints | In-memory session | Experimental |
| `/use-cases` | Seven evidence-labelled workflows | No | None | Implemented |
| `/benchmarks` | Core/browser reports, methodology, live harness | Benchmark runner | None | Implemented |
| `/settings` | Theme, reduced motion, storage and wallet controls | No | Local preferences | Implemented |
| `/confidential` | Seal predicate input, confidential evaluation, receipts, threshold shares | Confidential endpoints | None | Experimental |
| `/demo` | Four guided workflows with timelines | Verify/Merkle/Credential | Local aggregate | Implemented |
| `/playground` | Live API console with samples and curl | All POST endpoints | None | Implemented |
| `/developers` | Integration paths and quick start | Links | None | Implemented |
| `/docs` | Documentation index by category | No | None | Implemented |
| `/docs/[slug]` | Rendered Markdown docs | No | None | Implemented |
| `/api` | Endpoint reference with examples | No | None | Implemented |
| `/security` | Security model, threat model, limitations, disclosure | No | None | Implemented |
| `/standards` | DID, eIDAS connector, BSI mapping, TON/Notcoin lookup | Standards/TON endpoints | None | Implemented |
| `/account` | Local-only inventory and aggregate activity | No | Local only | Implemented |
| `/legal` | Licensing map and notices | No | None | Implemented |

## 3. API surface

| Endpoint | Method | Auth | Rate limited | Body cap | Status |
| --- | --- | --- | --- | --- | --- |
| `/api/v1/health` | GET | None | Yes | n/a | Implemented |
| `/api/v1/protocol` | GET | None | Yes | n/a | Implemented |
| `/api/v1/challenges` | POST | None | Yes | n/a | Implemented |
| `/api/v1/verify/knowledge` | POST | None | Yes | 96 KiB | Implemented |
| `/api/v1/verify/range` | POST | None | Yes | 96 KiB | Implemented |
| `/api/v1/commitments/verify` | POST | None | Yes | 96 KiB | Implemented |
| `/api/v1/merkle/build` | POST | None | Yes | 96 KiB | Implemented |
| `/api/v1/merkle/verify` | POST | None | Yes | 96 KiB | Implemented |
| `/api/v1/credentials/issue-demo` | POST | None | Yes | 96 KiB | Experimental (demo) |
| `/api/v1/credentials/verify` | POST | None | Yes | 96 KiB | Experimental |
| `/api/v1/passport/issue-demo` | POST | None | Yes | 96 KiB | Experimental (demo) |
| `/api/v1/passport/verify` | POST | None | Yes | 96 KiB | Experimental |
| `/api/v1/confidential/key` | GET | None | Yes | n/a | Experimental (research) |
| `/api/v1/confidential/verify` | POST | None | Yes | 96 KiB | Experimental (research) |
| `/api/v1/confidential/receipt/verify` | POST | None | Yes | 96 KiB | Experimental (research) |
| `/api/v1/standards` | GET | None | Yes | n/a | Implemented |
| `/api/v1/standards/bsi/check` | POST | None | Yes | 96 KiB | Implemented |
| `/api/v1/standards/eidas/validate` | POST | Optional API key/OIDC | Yes | 96 KiB | Experimental (config-gated) |
| `/api/v1/web3/ton/account` | GET | Optional API key/OIDC | Yes | n/a | Experimental (read-only) |

External-service routes support API-key/OIDC auth; core demo endpoints remain public. There is no per-key quota or tenant separation.

## 4. SDK surface

| Method | Endpoint | Implemented |
| --- | --- | --- |
| `getHealth()` | `GET /health` | Yes |
| `getProtocolInfo()` | `GET /protocol` | Yes |
| `verifyKnowledge(publicKey, message, proof)` | `POST /verify/knowledge` | Yes |
| `verifyRange(proof, expectedContext?)` | `POST /verify/range` | Yes |
| `verifyCommitment(commitment, value, blinding)` | `POST /commitments/verify` | Yes |
| `buildMerkleTree(leaves, depth?)` | `POST /merkle/build` | Yes |
| `verifyMerkleProof(proof)` | `POST /merkle/verify` | Yes |
| `issueDemoCredential(input)` | `POST /credentials/issue-demo` | Yes |
| `verifyCredential(presentation, nonce)` | `POST /credentials/verify` | Yes |
| `issueDemoPassport(input)` | `POST /passport/issue-demo` | Yes |
| `verifyPassport(presentation, nonce, requiredLevel?)` | `POST /passport/verify` | Yes |
| `getConfidentialKey()` | `GET /confidential/key` | Yes |
| `verifyConfidentialEnvelope(sealed)` | `POST /confidential/verify` | Yes |
| `verifyConfidentialReceipt(receipt)` | `POST /confidential/receipt/verify` | Yes |
| `getStandards()` | `GET /standards` | Yes |
| `checkBsi(algorithms)` | `POST /standards/bsi/check` | Yes |
| `validateEidas(input)` | `POST /standards/eidas/validate` | Yes |
| `getTonAccount(address)` | `GET /web3/ton/account` | Yes |
| Local generation helpers | n/a (use core) | Not in SDK |

The SDK is source-only in this release; it is not published to npm. `apiKey` is sent as `x-api-key` and is enforced on eIDAS/TON routes when external-route auth is enabled.

## 5. Engineering quality

| Area | State |
| --- | --- |
| TypeScript strict mode | Enabled; all workspaces pass (Next.js 16.5.1, React 19.3.1) |
| Core unit tests | 50 passing (positive and negative) |
| Web tests | 21 passing (auth modes, API keys, rate-limit fallback, challenge lifecycle, passport preflight, docs links) |
| Browser end-to-end tests | None in CI; benchmark harness drives headless Chrome locally |
| Property-based/fuzz tests | None |
| Lint | Passing (ESLint 10, flat config) |
| Production build | Passing (Next.js 16.5.1, 45 API route handlers: 19 public + 26 enterprise) |
| Cloudflare Workers build | Passing via OpenNext 1.20.20; deploy not executed (no credentials) |
| Container image | New Dockerfile provided; not built (Docker unavailable in release environment) |
| CI | Node typecheck/test/lint/build plus documentation sync and Pages registry/site validation; legacy Rust workflow isolated to manual dispatch |
| Dependency scanning | `npm audit --omit=dev`: 0 vulnerabilities; CodeQL, Gitleaks, Trivy and SBOM configured in CI |
| External audit | None |
| Accessibility audit | None |
| Localisation | English only |

## 6. Explicitly not implemented (do not imply otherwise)

- Groth16, PLONK, halo2 or any general circuit proof.
- Post-quantum cryptography.
- Production identity proofing, local eIDAS trust-list validation or qualified-signature determination.
- BSI certification or approval; only an algorithm policy mapping is present.
- Regulatory certification (GDPR/BaFin/SOC 2/ISO 27001).
- On-chain proofs or token transfer.
- TON wallet ownership proofs, TON Connect verification, payments, custody or Notcoin claims.
- Accounts, billing, teams or RBAC.
- Credential revocation, expiry or status checks.
- Server-side audit logs or analytics.
- Mobile or native clients.
- A public npm release.

## 7. Release gate summary

For a Controlled Pilot, the following must be true:

- [x] Real cryptographic primitives with tests.
- [x] Strict verification and witness boundary.
- [x] Honest UI and documentation status labels.
- [x] Legacy prototype internally reviewed and quarantined.
- [x] Full typecheck, test, lint and production build pass.
- [ ] CI executed on GitHub and container build verified.
- [ ] Repository push and tagged release.
- [ ] External audit (blocks production, not evaluation).

See `GO_LIVE_CHECKLIST.md` for the production gate.
