# Threat Model

**Applies to:** v0.2.0-pilot.1
**Method:** Asset/entry-point analysis with STRIDE-style prompts. This is a design-time threat model, not a penetration test.

## 1. System boundary

```
[Holder browser] --HTTPS--> [Next.js web + API] --in-process--> [protocol core]
        |                          |
        |                          +--> stdout structured logs
        +--> localStorage (aggregate activity only)

[Integrator backend] --HTTPS--> [same API]
```

Trusted computing base for verification: the deployed Next.js service, the protocol core code, Node.js, and dependencies. TLS termination is trusted but operator-controlled.

Out of scope: legacy `crosschain-hub`, Solana/EVM programs, Helm/Terraform, hosting control plane, user device integrity.

## 2. Assets and impact

| Asset | Confidentiality | Integrity | Availability |
| --- | --- | --- | --- |
| Private keys / blindings / values / vaults | Critical | Critical | Low |
| Issuer signing key | Critical (demo key public by design) | Critical | Medium |
| Verification correctness | Low | Critical | High |
| API availability | Low | Medium | High |
| User trust / reputation | Medium | High | Medium |
| Deployment secrets | Critical | Critical | Medium |

## 3. Entry points

| Entry point | Exposure | Notes |
| --- | --- | --- |
| `GET /api/v1/health` | Public | No auth; uptime information |
| `GET /api/v1/protocol` | Public | Algorithm metadata and limitations |
| `POST /api/v1/verify/*` | Public | Public artifacts |
| `POST /api/v1/commitments/verify` | Public | Accepts an opening (private by nature) |
| `POST /api/v1/merkle/*` | Public | Field-element leaves / proofs |
| `POST /api/v1/credentials/issue-demo` | Public | Issues demo credentials with a public key; returns vault |
| `POST /api/v1/credentials/verify` | Public | Presentation + nonce |
| `POST /api/v1/passport/issue-demo` | Public | Issues demo passports with public keys; returns vault; L3 seals a reference |
| `POST /api/v1/passport/verify` | Public | Presentation + nonce + optional required level |
| `GET /api/v1/confidential/key` | Public | Envelope public key and receipt signer |
| `POST /api/v1/confidential/verify` | Public | Encrypted witness envelope; decrypted in the enclave boundary |
| `POST /api/v1/confidential/receipt/verify` | Public | Signed execution receipt |
| `GET /api/v1/standards` | Public | Configuration state only; no secrets |
| `POST /api/v1/standards/bsi/check` | Public | Algorithm names and optional key sizes |
| `POST /api/v1/standards/eidas/validate` | Config-gated | Forwards documents to a configured QTSP; optional API-key/OIDC gate |
| `GET /api/v1/web3/ton/account` | Config-gated | Address lookup; outbound TON API fetch; optional API-key/OIDC gate |
| Web UI forms | Public | Proof/credential witness processed locally; Arcium Lab sends an encrypted envelope |
| Browser `localStorage` | Same-origin | Aggregate activity only |
| Build/deploy pipeline | Maintainer-only | Supply-chain surface |

Only eIDAS and TON can require authentication in v0.2.0-pilot.1; the core demo endpoints remain public.

## 4. Threat analysis

### 4.1 Spoofing

| Threat | Likelihood | Impact | Mitigation | Residual |
| --- | --- | --- | --- | --- |
| Impersonate a verifier to collect artifacts | Medium | Low/Medium | Artifacts are public; no witness sent | Disclosed attributes in a presentation are visible to whoever receives it |
| Impersonate an issuer | High for demo | High for real identity | Issuer allowlist; demo keys explicitly untrusted | Anyone can mint demo credentials and passports; no issuer authentication |
| Spoof API via DNS/HTTP | Low with TLS | High | TLS assumed; HSTS not configured by the app | Operator must configure HSTS |
| Forge a Schnorr proof | Very low under assumptions | Critical | Strict verification | Depends on curve/hash assumptions |
| Substitute a holder DID | Medium | High | DID is derived from holder key, signed by issuer and re-checked | Requires issuer key compromise to forge |
| Impersonate a QTSP endpoint | Low with TLS | High | Endpoint fixed by environment; response marked external | Operator must secure DNS/TLS and credentials |

### 4.2 Tampering

| Threat | Mitigation | Residual |
| --- | --- | --- |
| Modify artifact in transit | Proof equations fail; no reliance on transport integrity for correctness | Availability tampering only |
| Modify embedded challenge | Rejected against recomputation | None identified |
| Modify Merkle path/index | Structural checks + root recomputation | None identified |
| Modify disclosed credential value | Leaf/path mismatch | None identified |
| Modify passport disclosure or level | Merkle/policy/signature checks fail | None identified |
| Swap passport predicate commitment or threshold | Proof context and commitment relation fail | None identified |
| Replay a sealed envelope on one instance | Single-use session cache returns 409 | Not shared across replicas or restarts |
| Modify sealed envelope policy/digest | AAD/digest recomputation fails | None identified |
| Modify execution receipt | secp256k1 signature verification fails | None identified |
| Modify credential metadata/signature | ECDSA verification fails | None identified |
| Modify holderDid | Issuer signature and DID/key binding fail | None identified |
| Poison TON upstream response | Untrusted display data only; no value action | Integrator must not treat it as ownership proof |
| Modify ECIES ciphertext/AAD | AES-GCM authentication fails | None identified |
| Modify JS bundle at rest | Subresource integrity not used; TLS + platform integrity | Compromised host can alter behaviour |
| Modify logs | Operator trust | Operator-dependent |

### 4.3 Repudiation

| Threat | Mitigation | Residual |
| --- | --- | --- |
| Holder denies generating an artifact | None; artifacts are bearer objects, no signatures over session | No non-repudiation |
| Verifier denies returning a verdict | requestId returned, but no server-side persistence | No audit trail |
| Issuer denies signing a credential | Issuer signature is cryptographic evidence | Issuer key custody is external |

### 4.4 Information disclosure

| Threat | Mitigation | Residual |
| --- | --- | --- |
| Witness sent to API | Proof endpoints accept public artifacts only; confidential envelopes are encrypted to the enclave key | A malicious client can send anything it wants, but that is its own data; the enclave decrypts confidential payloads |
| Witness in logs | Bodies not logged; redaction; confidential witness not echoed | Host access logs may include URLs; avoid witness in URLs |
| Witness in local storage | Only aggregate activity stored | XSS could read activity (low sensitivity) |
| Vault returned by demo issuance | Explicit warning; demo only | Credential/passport vaults traverse network; TLS required; browsers may retain in memory |
| Demo enclave key is public | Mode and warnings surfaced everywhere | Demo confidential envelopes are not confidential by design |
| Verbose error leaks data | Bounded reasons; no body echo | Reason strings may reveal which check failed (acceptable) |
| Timing side channels | Not assessed | Potential key/value leakage in hostile co-located settings |
| Browser extensions | None | Full witness access possible |
| QTSP/TON upstream sees forwarded data | Explicit external boundary; minimal fields forwarded | Subject to provider logging, retention and jurisdiction |

### 4.5 Denial of service

| Threat | Mitigation | Residual |
| --- | --- | --- |
| Huge bodies | 96 KiB cap | Reverse proxy should enforce too |
| Pathological arrays | Schema bounds; protocol limits | Some CPU cost remains |
| Request floods | Token bucket 60/min per client key | Per-instance; spoofed `x-forwarded-for` may evade if proxy does not sanitise |
| Expensive Merkle builds | API caps 256 leaves; depth ≤16 | CPU bounded but non-trivial |
| Credential issuance spam | Rate limit | Public endpoint remains abusable within limits |
| Log flooding | Rate limit | Operator-level |
| Slow or malicious QTSP | 10 s timeout; 512 KiB response cap; 502 on failure | Provider can still delay within timeout |
| TON API abuse/poisoning | Fixed address format; outbound endpoint configured; response cap | Public endpoint is rate-limited and untrusted |
| Worker isolate bypasses rate limit | Per-isolate limiter acknowledged | Use Cloudflare edge rate limiting; Redis/Valkey is available on Node/OpenShift |

### 4.6 Elevation of privilege

| Threat | Mitigation | Residual |
| --- | --- | --- |
| Call privileged endpoint | External routes can require API-key/OIDC auth | Core demo endpoints remain public; no RBAC or tenant isolation |
| Tenant isolation bypass | No tenants exist | Future accounts must introduce isolation |
| Prototype/legacy code accidentally deployed | New root Dockerfile targets web app only; docs mark legacy | Human process risk |
| Co-deployment with CSPM/EaaS | Documented prohibition | Human process risk |

## 5. High-value abuse scenarios

### Scenario A: “Verified identity” fraud

An attacker mints a demo credential with any attributes and presents it. The API returns `valid: true` because the demo issuer is trusted by default.

- **Impact:** If a relying party interprets `valid` as real identity, fraud follows.
- **Mitigation:** UI, docs, protocol metadata and issuer warnings state that demo credentials confer no identity assurance.
- **Residual:** The API cannot prevent a careless integrator from misinterpreting the result. Production deployments must replace the issuer allowlist and must not enable demo issuance.

### Scenario B: Commitment-opening disclosure

An integrator uses `/api/v1/commitments/verify` with a sensitive value and blinding, believing it is a zero-knowledge proof.

- **Impact:** The verifier learns the value.
- **Mitigation:** Endpoint documentation and UI callout warn that the opening is revealed; range proofs are recommended.
- **Residual:** API design deliberately supports openings; misuse is possible.

### Scenario C: Rate-limit bypass via header spoofing

If the app is exposed directly and a client sets `x-forwarded-for` arbitrarily, buckets can be split.

- **Mitigation:** Use a trusted proxy that overwrites forwarding headers.
- **Residual:** Deployment-dependent.

### Scenario D: XSS on the product origin

If an XSS vulnerability existed, it could read witness currently in memory and local activity.

- **Mitigation:** React escaping, no `dangerouslySetInnerHTML` on user content (only trusted synced docs), no third-party scripts, strict headers, CSP/HSTS in production.
- **Residual:** The CSP allows inline scripts because the prerendered Next.js pages cannot use a request nonce. A supply-chain or app vulnerability could still compromise the origin.

### Scenario E: Quantum adversary records artifacts

- **Impact:** ECDLP-based proofs and signatures become forgeable; confidentiality of ECIES fails.
- **Mitigation:** None in this release; roadmap research only.
- **Residual:** Accepted and disclosed. Do not describe this release as quantum-safe.

## 6. Accepted risks (v0.2.0-pilot.1)

1. No external audit.
2. Public demo issuer and demo issuance endpoint.
3. External-route auth is optional; core demo API remains public; no RBAC/tenant isolation.
4. No persistence or revocation; verification challenges and envelope replay records are per-instance memory only.
5. In-memory per-instance rate limiting unless Redis/Valkey is configured; Workers remain per isolate.
6. JavaScript timing/side-channel exposure.
7. CSP allows inline scripts; WAF/DDoS rules are deployment controls, not shipped.
8. Host/platform logging beyond application control.
9. Classical cryptography only.

## 7. Security requirements for the next release

Blocking before production use:

- Independent audit of core primitives and API.
- Authorisation, tenant isolation and per-key quotas; keep the external-route auth gate enabled.
- Production issuer key management (HSM/KMS) and revocation.
- Shared rate limiting and gateway hardening.
- CSP, HSTS and dependency monitoring.
- Persistent audit logging with a documented data-retention policy.
- Incident response and key-compromise runbooks.
- Explicit separation from CSPM/EaaS in deployment and credentials.

See `GO_LIVE_CHECKLIST.md`.

## 8. Review triggers

Re-run this threat model when:

- a new endpoint or artifact type is added,
- authentication or persistence is introduced,
- issuer handling changes,
- the protocol is embedded in another product,
- a dependency with cryptographic responsibility changes,
- an audit finding is received.

## 9. Related documents

- `SECURITY_MODEL.md`
- `SECURITY_REVIEW.md`
- `PROTOCOL_AUDIT.md`
- `KNOWN_LIMITATIONS.md`
