# Security Model

**Applies to:** v0.1.0-rc.1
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

Credential verification trusts a configured set of issuer public keys. The default deployment trusts only the deterministic demo issuer.

Implications:

- Anyone can create a valid demo credential. A valid demo credential is not evidence of identity.
- Adding a production issuer key is an explicit trust decision. There is no issuer discovery, reputation system or certificate chain.
- There is no revocation registry, status check or expiry enforcement beyond the `issuedAt`/metadata fields.
- The issuer signature covers the attributes root, not the individual attribute values in plaintext.

### 3.4 Standards and external services

- **DID binding.** `holderDid` is derived from the holder key and signed into the credential. The verifier rejects a DID that does not resolve to `holderPublicKey`. This binds the credential to a DID document identity, not to a legal person.
- **eIDAS connector.** The API treats the QTSP as an untrusted external service. It caps request and response sizes, applies a timeout, does not log bodies and marks upstream output as external. A compromised or dishonest QTSP can return any verdict; RivicQ does not independently validate it.
- **BSI mapping.** The checker is deterministic local logic. It cannot certify compliance and must not be used as an authorisation decision.
- **TON/Notcoin observation.** Address parsing is local; account and jetton data are untrusted external input. No ownership proof exists, so the data must not authorise value transfers or entitlements.
- **Cloudflare Workers.** Secrets are Worker bindings. The in-memory rate limiter is per isolate, so production requires platform rate limiting or a shared store. Outbound fetches must be allowlisted and monitored.

### 3.5 Cryptographic assumptions

| Construction | Assumption |
| --- | --- |
| Schnorr proofs | Discrete logarithm hard on secp256k1; SHA-256 modelled as a random oracle |
| Pedersen commitments | Discrete logarithm hard on secp256k1; H has unknown discrete log relative to G |
| Range proofs | Above assumptions; CDS94 OR-proof soundness and zero knowledge; 1–16 bit bound |
| Poseidon Merkle | Collision resistance of Poseidon over BN254 with circomlib-compatible constants |
| Credential signatures | ECDSA unforgeability on secp256k1; SHA-256; canonical JSON |
| Holder proof | Schnorr assumptions; credential and disclosed-set digests bind the statement |
| ECIES | P-256 ECDH; HKDF-SHA-256; AES-256-GCM confidentiality and integrity |
| Demo leaf derivation | SHA-256 preimage/collision behaviour; demo only |

If any assumption fails, the corresponding claim fails. No post-quantum assumption is made or implied.

## 4. Security properties the implementation aims for

### 4.1 Witness confidentiality (against the verifier and network)

- No endpoint accepts witness data (private keys, range values, blindings, vaults).
- Generation occurs client-side.
- Request bodies are not logged by the application.
- Artifacts contain statement and proof material only.
- Exception: the commitment-opening endpoint accepts an opening by design; the demo issuance endpoint returns a vault to the client.

### 4.2 Proof soundness (bounded statements)

- Challenges are recomputed from domain-separated hashes; embedded challenges are not trusted.
- Points and scalars are canonically parsed and range-checked.
- Merkle path indices are checked for consistency with the claimed leaf index.
- Range proofs require exactly `bits` bit proofs and recompute the overall commitment.
- Credential presentations verify issuer signature, attribute inclusion, holder proof and nonce binding.

### 4.3 Statement binding

- Knowledge proofs bind a message.
- Range proofs bind a context string; API callers may require a specific `expectedContext`.
- Credential presentations bind credential digest, disclosed-set digest and verifier nonce.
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
5. **Persistence or audit trails.** No database, no verification history, no replay cache.
6. **Revocation.** No credential revocation or status list.
7. **Identity proofing.** No KYC, liveness, government identity, eIDAS or sanctions screening.
8. **Constant-time guarantees.** JavaScript bigint/curve operations are not formally assessed for timing leakage.
9. **Side-channel resistance.** No protection against power, electromagnetic, cache or remote timing adversaries in a hardened environment.
10. **General-purpose zk-SNARKs.** No Groth16, PLONK or circuit compiler.
11. **On-chain verification.** No Solana or EVM verifier program in this product.
12. **Full HTTP hardening.** CSP/HSTS and related headers are emitted, but the CSP allows inline scripts and no WAF, DDoS protection or shared edge rules ship with the app; those are deployment controls.
13. **Multi-instance rate limiting.** Redis/Valkey support is implemented as an opt-in shared limiter; without it the limiter is per process. Cloudflare Workers remain per isolate.
14. **Encrypted-at-rest storage.** The app stores nothing at rest; host-level storage security is operator-dependent.

## 6. Threat actors considered

| Actor | Capability | Relevant mitigations | Residual risk |
| --- | --- | --- | --- |
| Passive network observer | Reads traffic | TLS; artifacts are public by design | Metadata leakage at network layer |
| Malicious verifier | Chooses requests, observes responses | No witness included in artifacts | Verifier can deny service or lie about verdicts |
| Malicious holder | Crafts arbitrary artifacts | Strict parsing; equation checks; allowlists | Cannot forge proofs under assumptions, but can present demo credentials |
| Malicious issuer (demo) | Mints credentials | Demo issuer explicitly untrusted for real identity | Demo credentials are trivially forgeable by anyone |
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

## 8. Operational security expectations

For any non-demo deployment:

- Terminate TLS with a modern configuration.
- Keep the external-route auth gate enabled in production and add gateway/edge authorisation before exposing any real credential or value-bearing endpoint.
- Set `RIVICQ_REDIS_URL` on Node/OpenShift or enforce a shared limit at the edge for multi-instance deployments.
- Configure a Content Security Policy and review third-party scripts (the app ships none).
- Restrict access to the demo issuance endpoint or disable it.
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
