# Known Limitations

**Applies to:** v0.1.0-rc.1
**Principle:** Every limitation below is intentional, disclosed and tracked. None of them are silently “solved” by marketing language.

## 1. Assurance

- **No independent audit.** Only internal review and automated tests exist. Do not represent this release as audited, certified, “battle-tested” or production-hardened.
- **No formal verification.** Parsers and algebraic checks are tested, not proven.
- **No bug bounty.** A disclosure channel exists, but no programme or reward.
- **No compliance certification.** No GDPR, BaFin, eIDAS, SOC 2 or ISO 27001 assessment has been performed for this product. Data-minimising design is not the same as legal compliance.

## 2. Cryptography

- **No post-quantum security.** secp256k1 ECDLP and P-256 ECDH are quantum-vulnerable. No ML-KEM/ML-DSA or comparable construction is implemented.
- **No Groth16 or general zk-SNARK.** No circuits, no trusted setup, no universal setup. “Groth16” appears only as a planned roadmap item and as an unsubstantiated claim in the legacy prototype.
- **Range proofs are 1–16 bits only.** Proving a value in a wider interval requires multiple proofs or a different construction.
- **Credential attributes are Merkleized, not general predicates.** You can disclose an attribute or hide it; you cannot prove compound statements such as “income > 2 × rent” without application-level composition.
- **MiMC is experimental.** It is not circomlib-compatible and is not used in any proof. It exists for research comparison only.
- **JavaScript is not constant-time.** Curve and bigint operations may leak timing information in adversarial co-location. No side-channel evaluation has been done.
- **No secure memory.** Private keys, values and blindings exist in JavaScript memory and cannot be reliably zeroized. Browser GC and extensions may observe memory.
- **CSPRNG depends on the platform.** `crypto.getRandomValues` / `crypto.subtle` must be available and trustworthy. The code fails closed if they are missing, but cannot attest the platform.

## 3. Trust and identity

- **The demo issuer is public.** Its private key is deterministically derived from a public string. Anybody can issue “valid” demo credentials. They confer zero identity assurance.
- **No production issuer lifecycle.** No HSM/KMS, key rotation, issuer onboarding, schema registry, revocation or status list.
- **No revocation or expiry enforcement.** A stolen or outdated credential remains verifiable.
- **No holder authentication.** A credential is bound to a holder public key, but nothing proves the presenter is a real person or the intended subject.
- **No verifier authentication.** Any client can call the public API; the SDK’s `apiKey` is sent but not enforced.
- **Issuer allowlist is deployment configuration.** A misconfigured deployment can trust the wrong issuers. There is no transparency log.
- **DID support is deliberately narrow.** Only did:key derivation/resolution and did:web document construction exist. There is no HTTP DID resolver, DID registry, key rotation, DIDComm, wallet integration or resolution caching.
- **eIDAS is an external-service connector, not local validation.** The platform does not parse certificate chains, download trust lists, check revocation or determine qualified status. Without a QTSP endpoint and contract, the route returns 503.
- **BSI mapping is not certification.** The TR-02102 checker is a small policy table. It does not cover every algorithm, does not track document revisions automatically and cannot establish compliance.
- **secp256k1 is a BSI warning item.** The checker deliberately warns for the curve used throughout the protocol. This is a risk decision, not a clean bill of health.

## 4. Protocol and data handling

- **No persistence.** The API stores no verification records, artifacts or witnesses. Independent audit trails require integrator-side logging outside this product.
- **No replay cache.** Nonce binding prevents naive presentation replay only when the verifier issues fresh nonces and checks them; the API checks equality but does not track used nonces.
- **No accounts or tenants.** `/account` is a local, browser-only inventory. There are no user accounts, organisations or isolation boundaries.
- **Commitment-opening endpoint reveals the value.** `/api/v1/commitments/verify` accepts an opening by design. It is not a zero-knowledge proof. Do not send sensitive values if the verifier should not learn them.
- **Merkle proofs do not establish completeness or freshness.** They prove inclusion against a root. The root publisher is trusted for the dataset’s meaning.
- **Demo issuance sends a vault over the network.** The response contains attribute values, salts and paths. TLS is essential; the vault must stay client-side.
- **No witness-in-URL policy enforcement beyond our own UI.** Integrators can misuse the API; the protocol cannot prevent client-side mishandling.

## 5. Limits and quotas

| Limit | Value |
| --- | --- |
| Knowledge message | Non-empty, max 1024 bytes (core); API schema max 2048 characters |
| Range bits | 1–16 |
| Range context | Max 512 bytes |
| Commitment value | Integer 0 … 2^64−1 |
| API commitment value field | 0x-string (max 40 chars) or non-negative integer |
| Merkle leaves (core) | 1–4096 |
| Merkle leaves (API build) | 1–256 |
| Merkle depth | 1–16; must fit leaf count |
| Merkle path length | 1–32 elements |
| Merkle leaf index (API) | 0–65535 |
| Merkle field element strings | 3–80 characters |
| Credential attributes (core) | 1–32 |
| Credential attributes (demo API) | 1–16 |
| Attribute name | `^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$`, unique |
| Attribute value | String ≤200 chars, finite number, or boolean |
| Credential schema label | ≤80 chars |
| Holder key | Compressed secp256k1 public key |
| Verifier nonce | 8–128 characters |
| ECIES plaintext | 1 byte … 64 KiB |
| API body | 96 KiB |
| API rate limit | 60 requests/minute, per client key, per instance |

## 6. Deployment and operations

- **Single-process assumptions.** Rate limiting and activity are per instance. No shared cache, queue, database or session store.
- **No horizontal-scaling guarantees.** The stateless API can scale, but limits multiply per replica.
- **No CSP or HSTS in application config.** Some security headers are set; CSP/HSTS must be configured at the platform.
- **No WAF or DDoS protection.** Application-level caps only.
- **No SLA, monitoring stack, alerting or on-call runbook** in this repository.
- **Staging and production are not provisioned.** Deployment has never been executed from this release.
- **Container image is provided but not scanned or signed** in this release.
- **TON support is read-only.** Account and jetton balances come from a public TON API. There is no TON Connect signature verification, transaction signing, payment, custody or cryptographic ownership proof.
- **Notcoin requires explicit configuration.** Without `RIVICQ_NOTCOIN_JETTON_MASTER`, Notcoin checks are unconfigured. Public TON endpoints are rate-limited and outside any SLA.
- **Cloudflare Workers is build-verified, deploy-unverified.** The OpenNext build passes locally, but no Worker has been deployed. The in-memory rate limiter is per isolate and weaker than on a Node server; use Cloudflare rate limiting or a shared store before production.
- **No backup/restore policy.** There is no server-side data store, but platform logs and configuration still need an operator-owned policy.

## 7. Product surface

- **Session activity is local and aggregate.** It is not an audit log; clearing browser storage erases it.
- **No real user management.** No sign-up, login, billing, invitations or roles.
- **Docs are synced from this repository at build time.** A build without the root `docs/` directory renders missing-document fallbacks.
- **The legacy prototype is still present** under `crosschain-hub/` for provenance. It is not supported, not wired into the product and unsafe to deploy.
- **Legacy infrastructure files remain** (`helm/`, `terraform/`, `Dockerfile.enterprise`, `build.sh`, `INFRASTRUCTURE_README.md`). They describe the old system and must not be applied to this product.
- **No mobile app, browser extension or native SDK.**
- **Accessibility and localisation are not certified.** UI aims for keyboard support and readable contrast but has no formal WCAG audit.

## 8. Legal and licensing

- The root platform is MIT. The legacy prototype is enterprise-licensed and is not MIT. See `LICENSE`, `LICENSE-ENTERPRISE`, `LICENSE-NOTICE` and `docs/PRODUCT_OVERVIEW.md`.
- No trademark licence is granted beyond nominal references; the RivicQ name and logo remain the property of RivicQ Inc.
- Nothing in this repository is legal, financial or regulatory advice.

## 9. What would remove the most important limitations

1. Independent third-party audit.
2. Authentication, authorisation and tenant isolation.
3. Production issuer key management with revocation.
4. Shared rate limiting and hardened edge configuration.
5. Persistent, privacy-reviewed audit logging.
6. CSP/HSTS, dependency scanning and signed images.
7. Post-quantum migration plan.
8. Formal evaluation of timing behaviour.

See `PRODUCT_ROADMAP.md` and `GO_LIVE_CHECKLIST.md`.
