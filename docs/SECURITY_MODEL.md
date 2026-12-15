# Security Model

**Applies to:** v0.2.0-pilot.1
**Audit status:** No independent third-party audit. This document describes the model the implementation intends to satisfy, not a certified security proof.

## 1. Scope

In scope:

- `packages/core` cryptographic primitives and verifiers.
- `apps/web` client flows and `/api/v1` route handlers.
- `packages/sdk` client behaviour.
- The interaction between a holder browser and an independent verifier.

Out of scope:

- The legacy `crosschain-hub/` prototype, Solana programs, EVM contracts, Arcium/eIDAS stubs.
- Legacy Helm, Terraform and enterprise container artifacts.
- Hosting provider infrastructure, CDN, WAF, DNS and TLS implementation.
- User devices, browsers, extensions and operating systems.
- Third-party dependencies beyond their upstream security posture.

## 2. Assets

| Asset | Sensitivity | Location |
| --- | --- | --- |
| Private keys (Schnorr/ECDSA holders) | Critical | Browser memory, session only |
| Range values and blindings | High | Browser memory, session only |
| Credential attribute values and salts | High | Browser memory; selected openings leave in presentations |
| Credential vault | High | Browser memory; returned once by demo issuance |
| Issuer private key | Critical | Demo key is public by design; no production issuer key exists |
| Public artifacts | Public | User-controlled |
| Verification verdicts | Low/medium | Transient response |
| API availability | Medium | Deployment |
| Aggregate activity | Low | Browser `localStorage` |
| Session wallet keys/vaults | Critical/high | Browser memory only; lost on refresh |
| Verification challenge records | Low/medium | Per-instance process memory, 5-minute TTL |
| eIDAS API key | High | Deployment secret / Worker binding |
| TON API key | Medium | Deployment secret / Worker binding |
| QTSP validation responses | Medium | Transient; may contain certificate metadata |

## 3. Trust boundaries and assumptions

### 3.1 Holder client

The model assumes:

- The browser executes the served JavaScript without malicious modification.
- The platform CSPRNG is unpredictable.
- The holder device is not compromised.

The protocol does **not** protect a witness from a malicious holder device, extension, injected script or hostile display environment. JavaScript cannot guarantee memory zeroization. This is a fundamental limitation of browser-based witness handling.

### 3.2 Network and verifier

The model assumes:

- TLS protects transport between holder and verifier.
- The verifier runs the unmodified protocol core.
- Request schema validation and size limits are enforced before cryptographic work.
- The verifier’s randomness is not required for verification (verification is deterministic), but the holder’s randomness is.

A verifier that deliberately lies can return any verdict. Independent verification by the relying party is the only remedy. The API’s verdict is not a trusted attestation unless you trust the operator.

### 3.3 Issuer trust

Credential verification trusts a configured set of issuer public keys. The default deployment trusts only the deterministic demo issuer; passport verification trusts both deterministic demo passport issuers so Level 3 quorum works out of the box.

Implications:

- Anyone can create a valid demo credential or demo passport. A valid demo artifact is not evidence of identity.
- Adding a production issuer key is an explicit trust decision. There is no issuer discovery, reputation system or certificate chain.
- There is no revocation registry, status check or expiry enforcement beyond the `issuedAt`/`expiresAt` fields.
- The issuer signature covers the attributes root, not the individual attribute values in plaintext.
- Passport issuer signatures cover the claims root, claim names, predicate commitments, level, holder DID and validity window. Predicate commitments are trusted only because an allowlisted issuer signed them.

### 3.4 Standards and external services

- **DID binding.** `holderDid` is derived from the holder key and signed into the credential. The verifier rejects a DID that does not resolve to `holderPublicKey`. This binds the credential to a DID document identity, not to a legal person.
- **eIDAS connector.** The API treats the QTSP as an untrusted external service. It caps request and response sizes, applies a timeout, does not log bodies and marks upstream output as external. A compromised or dishonest QTSP can return any verdict; RivicQ does not independently validate it.
- **BSI mapping.** The checker is deterministic local logic. It cannot certify compliance and must not be used as an authorisation decision.
- **TON/Notcoin observation.** Address parsing is local; account and jetton data are untrusted external input. No ownership proof exists, so the data must not authorise value transfers or entitlements.
- **Cloudflare Workers.** Secrets are Worker bindings. The in-memory rate limiter is per isolate, so production requires platform rate limiting or a shared store. Outbound fetches must be allowlisted and monitored.
- **Confidential compute.** Sealed envelopes are encrypted to a P-256 enclave key and bound to a policy via AAD and a SHA-256 digest. The process decrypts to evaluate, so confidentiality depends on process isolation and key custody. Demo enclave keys are public. There is no hardware attestation, MPC cluster or shared envelope replay store.
- **Verification challenges.** `POST /api/v1/challenges` issues a random nonce and `challengeId`; credential and passport verification consume the record when `challengeId` is supplied. The store is process memory, bounded and five-minute TTL. It does not provide cross-replica replay protection and must not be represented as a shared nonce service. Omitting `challengeId` preserves equality-only nonce checking.

### 3.5 Cryptographic assumptions

| Construction | Assumption |
| --- | --- |
| Schnorr proofs | Discrete logarithm hard on secp256k1; SHA-256 modelled as a random oracle |
| Pedersen commitments | Discrete logarithm hard on secp256k1; H has unknown discrete log relative to G |
| Range proofs | Above assumptions; CDS94 OR-proof soundness and zero knowledge; 1–16 bit bound |
| Poseidon Merkle | Collision resistance of Poseidon over BN254 with circomlib-compatible constants |
| Credential signatures | ECDSA unforgeability on secp256k1; SHA-256; canonical JSON |
| Holder proof | Schnorr assumptions; credential and disclosed-set digests bind the statement |
| Passport predicates | Pedersen binding/hiding on secp256k1; CDS94 range soundness; issuer attestation over predicate commitments; nonce-bound context |
| ECIES | P-256 ECDH; HKDF-SHA-256; AES-256-GCM confidentiality and integrity |
| Sealed envelope integrity | SHA-256 collision resistance; canonical JSON; AAD binding to policy |
| Execution receipts | ECDSA unforgeability on secp256k1; signer pinning by the verifier |
| Threshold shares | Feldman VSS soundness over the secp256k1 scalar field; local primitive only |
| Demo leaf derivation | SHA-256 preimage/collision behaviour; demo only |

If any assumption fails, the corresponding claim fails. No post-quantum assumption is made or implied.

## 4. Security properties the implementation aims for

### 4.1 Witness confidentiality (against the verifier and network)

- No endpoint accepts plaintext witness data (private keys, range values, blindings, vaults) for proof verification.
- Generation occurs client-side.
- Request bodies are not logged by the application.
- Artifacts contain statement and proof material only.
- Exception: the commitment-opening endpoint accepts an opening by design; the demo issuance endpoint returns a vault to the client.
- Exception: the experimental confidential-compute route accepts a witness inside an encrypted sealed envelope. The decrypted witness is used only for evaluation and is not returned or logged. Demo enclave keys make this non-confidential in demo mode.

### 4.2 Proof soundness (bounded statements)

- Challenges are recomputed from domain-separated hashes; embedded challenges are not trusted.
- Points and scalars are canonically parsed and range-checked.
- Merkle path indices are checked for consistency with the claimed leaf index.
- Range proofs require exactly `bits` bit proofs and recompute the overall commitment.
- Credential presentations verify issuer signature, attribute inclusion, holder proof and nonce binding.
- Passport verification enforces the level policy, issuer attestations, disclosed-set inclusion, nonce-bound predicate proofs, the attested-commitment relation and distinct predicate claims.
- Sealed envelopes recompute the policy AAD and ciphertext digest, enforce expiry/context/size, and reject replayed single-use sessions on the same instance.
- Execution receipt signatures are verified against the expected enclave signer.

### 4.3 Statement binding

- Knowledge proofs bind a message.
- Range proofs bind a context string; API callers may require a specific `expectedContext`.
- Credential presentations bind credential digest, disclosed-set digest and verifier nonce.
- Passport presentations bind passport id, disclosed attributes, predicate statements and verifier nonce; predicate proofs also bind the attested commitment and threshold.
- Sealed envelopes bind policy, context, ciphertext and digest.
- Merkle proofs bind root, leaf, index and path.

### 4.4 Integrity and availability controls

- Body size capped at 96 KiB.
- Schema bounds on arrays and strings.
- In-memory token bucket, 60 requests/minute per client key, per instance.
- Structured logging without bodies.
- Security headers on web responses: CSP, HSTS (production), nosniff, frame denial, referrer policy, permissions policy, COOP/CORP.
- API responses marked `no-store`; API routes marked `noindex`.

## 5. Non-goals and explicit weaknesses

This release does **not** provide:

1. **Independent audit assurance.** Internal review and tests only.
2. **Post-quantum security.** secp256k1 and P-256 are broken by a sufficiently large quantum computer.
3. **Production key management.** No HSM, KMS, threshold signing, key rotation or secure enclave.
4. **General authentication or authorisation.** External-service routes can require API keys or OIDC bearer tokens, but there are no sessions, tenants, RBAC or per-key quotas, and the core demo/verification API remains public. See `SECURITY_HARDENING_ANALYSIS.md`.
5. **Persistence or audit trails.** No database, no verification history, no cross-replica replay cache. Sealed-envelope single-use tracking is in process memory.
6. **Revocation.** No credential or passport revocation or status list.
7. **Identity proofing.** No KYC, liveness, government identity, eIDAS or sanctions screening.
8. **Hardware enclave or MPC.** Confidential compute is a local simulation; there is no remote attestation, sealed hardware or distributed key generation.
9. **Constant-time guarantees.** JavaScript bigint/curve operations are not formally assessed for timing leakage.
10. **Side-channel resistance.** No protection against power, electromagnetic, cache or remote timing adversaries in a hardened environment.
11. **General-purpose zk-SNARKs.** No Groth16, PLONK or circuit compiler.
12. **On-chain verification.** No Solana or EVM verifier program in this product.
13. **Full HTTP hardening.** CSP/HSTS and related headers are emitted, but the CSP allows inline scripts and no WAF, DDoS protection or shared edge rules ship with the app; those are deployment controls.
14. **Multi-instance rate limiting.** Redis/Valkey support is implemented as an opt-in shared limiter; without it the limiter is per process. Cloudflare Workers remain per isolate.
15. **Encrypted-at-rest storage.** The app stores nothing at rest; host-level storage security is operator-dependent.

## 6. Threat actors considered

| Actor | Capability | Relevant mitigations | Residual risk |
| --- | --- | --- | --- |
| Passive network observer | Reads traffic | TLS; artifacts are public by design | Metadata leakage at network layer |
| Malicious verifier | Chooses requests, observes responses | No witness included in artifacts | Verifier can deny service or lie about verdicts |
| Malicious holder | Crafts arbitrary artifacts | Strict parsing; equation checks; allowlists | Cannot forge proofs under assumptions, but can present demo credentials |
| Malicious issuer (demo) | Mints credentials and passports | Demo issuers explicitly untrusted for real identity | Demo artifacts are trivially forgeable by anyone |
| Malicious enclave operator | Decrypts sealed envelopes, signs receipts | Isolation/custody expectations; signer pinning; no witness in responses | Operator sees plaintext; demo keys are public |
| Resource-exhaustion attacker | Floods API | Body caps, rate limiting, bounded algorithms, optional shared Redis limiter | Per-instance limiter without Redis; application-level DoS possible |
| Compromised dependency | Supply-chain attack | Lockfile; limited dependency set; Trivy, SBOM, cosign/provenance workflow | Workflow not yet executed; no independent audit |
| Compromised host/browser | Full access to witness | None | Complete compromise of holder secrets |
| Quantum adversary | Breaks ECDLP | None | Total loss of classical proof security |

## 7. Credential trust model in detail

A credential is accepted if and only if:

1. Its type and version are supported.
2. Its issuer public key is in the verifier’s allowlist.
3. The issuer ECDSA signature over canonical JSON is valid.
4. Every disclosed attribute recomputes to a leaf that is included in the signed attributes root.
5. The holder Schnorr proof verifies over the message binding credential digest, disclosed set and nonce.
6. The API-level nonce matches the presentation nonce.

It does **not** check:

- whether the issuer is legally authorised,
- whether the attributes are accurate,
- whether the holder is the subject,
- whether the credential was revoked,
- whether the credential has expired (no expiry field is enforced),
- whether the schema is meaningful.

The demo issuer private key is derived from a public string and is therefore known to everyone. Treat every demo credential as public data.

### 7.1 Privacy passport trust model

A passport presentation is accepted if and only if:

1. Its type, version and level policy are supported and the validity window is within policy.
2. The holder DID binds the holder public key.
3. Every issuer attestation is from an allowlisted key and its ECDSA signature over the canonical passport body is valid.
4. The required level is met.
5. The presentation nonce matches the verifier nonce.
6. Every disclosed attribute recomputes to a leaf included in the attested claims root.
7. Every predicate proof verifies under the nonce-bound context and the commitment relation (`C − proof == t·G` for `gte`, `C + proof == t·G` for `lte`), with matching bits and distinct claims per policy.
8. The holder Schnorr proof covers the passport, disclosed set, predicates and nonce.
9. For Level 3, the sealed-claims reference is structurally valid and carries an envelope.

It does **not** check whether the issuer is legally authorised, whether the claims are true, whether the passport was revoked, or whether the sealed claims envelope is decryptable or truthful. The demo issuers are public; passports are mechanism demos.

### 7.2 Confidential compute trust model

- The verifier trusts the enclave public key returned by the deployment and pins the receipt signer for receipt checks.
- Envelope opening requires the enclave private key; demo deployments use public deterministic keys.
- The enclave evaluates the predicate in process memory and signs a receipt. The receipt proves signer authorship, not code identity, correct execution or attestation.
- Single-use enforcement is per instance; there is no shared replay store across replicas.
- The route is a research simulation. It is not the Arcium network and does not provide hardware-enclave or MPC guarantees.

## 8. Operational security expectations

For any non-demo deployment:

- Terminate TLS with a modern configuration.
- Keep the external-route auth gate enabled in production and add gateway/edge authorisation before exposing any real credential or value-bearing endpoint.
- Set `RIVICQ_REDIS_URL` on Node/OpenShift or enforce a shared limit at the edge for multi-instance deployments.
- Configure a Content Security Policy and review third-party scripts (the app ships none).
- Restrict access to the demo issuance endpoints or disable them.
- Custody confidential-enclave keys outside the process, or disable the confidential routes; add a shared envelope replay store for multi-instance deployments.
- Monitor logs for requestId-correlated errors without enabling body logging.
- Keep Node.js and dependencies patched; run `npm audit` and container scanning.
- Do not co-deploy with CSPM/EaaS or share credentials, databases or dashboards.

## 9. Disclosure policy

Report vulnerabilities to `security@rivicq.com`. Include:

- affected commit/version,
- reproduction steps,
- impact assessment,
- whether witness or key material may be exposed.

Do not include real private keys, production credentials or personal data. Do not open a public exploit issue. There is no bug bounty programme at this time.

## 10. Related documents

- `THREAT_MODEL.md`
- `SECURITY_REVIEW.md`
- `KNOWN_LIMITATIONS.md`
- `PROTOCOL_AUDIT.md`
- `GO_LIVE_CHECKLIST.md`
- `PRIVACY_PASSPORT.md`
- `ARCIUM_CONFIDENTIAL_COMPUTE.md`
