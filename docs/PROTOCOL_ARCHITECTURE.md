# Protocol Architecture

**Applies to:** v0.2.0-pilot.1
**Scope:** The implementation in `apps/web` and `packages/*`. The legacy `crosschain-hub/` prototype is explicitly out of scope.

## 1. Architecture at a glance

RivicQ Protocol is a two-party verification system:

1. A **holder** constructs a public artifact from a private witness.
2. A **verifier** independently parses and verifies that artifact.

The browser product and the HTTP API are two ways to access the same protocol engine. Generation is intentionally client-side; verification is intentionally independent.

```
┌────────────────────────────── holder ──────────────────────────────┐
│ Browser UI (Next.js / React)                                       │
│   ├── Proof Studio, Merkle, Identity, Playground                   │
│   └── @rivicq/protocol-core (pure TypeScript, in-process)          │
│         ├── key generation        ├── commitments                  │
│         ├── Schnorr proofs        ├── Pedersen range proofs        │
│         ├── Poseidon Merkle       ├── selective disclosure         │
│         └── ECIES (WebCrypto)                                      │
│                              │ public artifact only                │
└──────────────────────────────┼─────────────────────────────────────┘
                               ▼
┌─────────────────────────── verifier ───────────────────────────────┐
│ Next.js Route Handlers /api/v1                                     │
│   ├── body cap (96 KiB) + rate limit (60/min default)              │
│   ├── Zod schema validation                                        │
│   ├── witness-safe structured logging (metadata only)              │
│   └── @rivicq/protocol-core strict verifier                        │
│                              │                                     │
│                              ▼                                     │
│         JSON verdict { valid, reason?, requestId, verificationMs } │
└────────────────────────────────────────────────────────────────────┘
```

## 2. Layers and responsibilities

### 2.1 Application layer (`apps/web`)

- Server-rendered product pages: overview, architecture explorer, Proof Studio, verification explorer, Merkle explorer, identity workbench, guided demo, developer portal, docs, security, account centre, legal.
- Client components perform local generation and local self-verification for immediate feedback.
- No witness data is written to `localStorage`, cookies, URLs or client-side logs. The only persistent browser state is aggregate, witness-free activity counts (`rivicq.protocol.activity.v1`).

### 2.2 Protocol engine (`packages/core`)

Pure TypeScript. No network calls. Deterministic verification, randomized generation. Modules:

| Module | Responsibility |
| --- | --- |
| `field.ts` | BN254 scalar/base field constants, canonical parsing, modular arithmetic |
| `encoding.ts` | hex, base64url, SHA-256, canonical JSON, WebCrypto-safe array buffers |
| `pedersen.ts` | secp256k1 group helpers, scalar parsing, H-generator derivation, key generation |
| `poseidon.ts` | Poseidon permutation over BN254 (circomlib-compatible constants via `poseidon-lite`) |
| `mimc.ts` | Experimental RivicQ MiMC-7-style permutation, not used in proofs |
| `commitment.ts` | Pedersen and Poseidon commitments, opening verification |
| `knowledge.ts` | Schnorr proof of knowledge and strict verification |
| `range.ts` | CDS94 OR bit-decomposition range proof, 1–16 bits |
| `merkle.ts` | Poseidon Merkle tree construction, snapshots, inclusion paths, verification |
| `ecies.ts` | P-256 ECDH + HKDF-SHA-256 + AES-256-GCM envelopes |
| `credentials.ts` | Demo issuance, Merkleized attributes, selective presentation, holder proof |
| `errors.ts` | Typed protocol error codes |

### 2.3 Verification API (`apps/web/src/app/api/v1`)

- Route Handlers with Node.js runtime.
- A shared wrapper (`lib/server/http.ts`) enforces method, body size, JSON parse, token-bucket rate limit (optional shared Redis/Valkey), optional API-key/OIDC gate for external-service routes, Zod validation, safe error mapping, requestId and no-store headers.
- Structured logs (`lib/server/logger.ts`) include method, path, status, duration and requestId. Request bodies are never logged; defensive redaction is applied to sensitive field names.
- The API does not persist artifacts, witnesses, credentials or activity. In v0.2.0-pilot.1, single-use verification challenges and sealed-envelope replay records are transient in-memory state only.

### 2.4 Integration surface (`packages/sdk`)

- Thin typed client over `/api/v1`.
- Supports health, protocol metadata, all verification endpoints, Merkle build/verify, demo credential issuance and credential verification.
- Not published to npm in this release; source-only. The `apiKey` option is sent as `x-api-key` and is enforced on eIDAS/TON routes when external-route auth is enabled.

## 3. Trust boundaries

| Boundary | What crosses it | Direction | Controls |
| --- | --- | --- | --- |
| Browser memory → network | Public artifact, statement, nonce, disclosed attributes | Outbound | No witness serialization; UI enforces separation |
| Network → API | JSON request | Inbound | 96 KiB cap, rate limit, schema validation, strict parsing |
| API → protocol engine | Parsed artifact | Internal | Verifier recomputes challenges; never trusts embedded validity |
| API → logs | Request metadata | Internal | Bodies excluded; sensitive keys redacted |
| Verifier → caller | Verdict + requestId + engine version | Outbound | Safe error reasons; no witness echoes |
| Issuer → verifier | Issuer public key trust | Configuration | `RIVICQ_TRUSTED_ISSUER_KEYS`; demo key default only |

The most important boundary is **browser memory to network**. There is no endpoint that accepts a private key, range value, blinding scalar or credential vault. The demo issuance endpoint is the one deliberate exception that *returns* a vault to the client; it never accepts one.

## 4. Generation path

Example: a Schnorr knowledge proof.

1. UI generates or accepts a session secp256k1 keypair (`generateKeyPair`).
2. The private key is held in React state only.
3. `createKnowledgeProof(privateKey, message)`:
   - derives the public key,
   - samples nonce `k`,
   - computes `R = k·G`,
   - computes `e = H(domain || publicKey || R || message) mod n`,
   - computes `s = k + e·x mod n`.
4. The artifact contains `{ publicKey, message, R, s, e }`. The private key is not included.
5. The UI immediately verifies the artifact with the same strict verifier used by the API.
6. The artifact can be copied, downloaded or sent to `/api/v1/verify/knowledge`.

Range proof generation decomposes the value into bits, commits to each bit with a Pedersen commitment, proves each commitment opens to 0 or 1 using a CDS94 OR proof, and combines the bit commitments into an overall commitment. The value and blindings are not returned by `createRangeProof`.

## 5. Verification path

1. The API wrapper validates method, size and JSON.
2. Zod validates the outer shape and field lengths.
3. The core verifier validates algorithm and version identifiers.
4. Parsers enforce:
   - compressed secp256k1 points are on-curve and canonical,
   - scalars are in `[0, n)` and non-zero where required,
   - BN254 field elements are below the modulus,
   - Merkle path indices are 0/1 and consistent with the claimed leaf index,
   - arrays have the expected lengths and bounded sizes.
5. The verifier recomputes the Fiat–Shamir challenge. If the artifact embeds a challenge, it must equal the recomputed value.
6. The verifier checks the algebraic equation. Failure returns `valid: false` with a safe reason.
7. The response includes `requestId`, `verificationMs` and engine metadata.

Verification does not depend on the UI that generated the artifact. Any party with the artifact can verify it.

## 6. Cryptographic composition

```
secp256k1 group ──► Pedersen commitments ──► CDS94 OR proofs ──► range proof
        │                    │
        │                    └──► commitment openings
        ├──► Schnorr proof ──► holder proof of possession
        └──► ECDSA issuer signature ──► credential trust anchor

BN254 field ──► Poseidon ──► Merkle tree ──► credential attributes root
                        └──► Poseidon commitments (exploratory)

SHA-256 ──► Fiat–Shamir challenges; ECIES HKDF; demo leaf derivation
P-256 + AES-256-GCM ──► ECIES envelope encryption (WebCrypto)
```

MiMC is implemented as an experimental primitive and is **not** used in any proof or production path.

## 7. Data and persistence

| Data | Where it lives | Persisted? |
| --- | --- | --- |
| Session private keys | Browser component memory | No |
| Range values / blindings | Browser component memory | No |
| Credential vault | Browser memory (returned by demo issuance) | No |
| Public artifacts | User-controlled (copy/download) | Not by the app |
| Aggregate activity counters | `localStorage`, browser only | Yes, locally |
| API request bodies | Transient request context | No |
| API logs | Process stdout | Metadata only |

The deployment may have platform-level access logs (IP, user agent, path) depending on the hosting provider. Those are outside the application’s control and must be disclosed by the operator.

## 8. Rate limiting and abuse resistance

- Token bucket: 60 requests/minute per client key.
- Client key: first `x-forwarded-for` address, else `x-real-ip`, else literal `local`.
- State: in-memory `Map`, swept periodically, capped at 10,000 keys.
- This is **per instance**. Multi-instance deployments must add a shared limiter (for example Redis) or rely on a gateway.
- Body cap: 96 KiB.
- Schema bounds: arrays and strings are bounded per endpoint. Algorithmic complexity is bounded by protocol limits (1–16 range bits, Merkle depth limits, 256 API leaves for builds).

## 9. Deployment architecture

The product deploys independently of every other RivicQ product.

- One Next.js service serves the UI and `/api/v1` route handlers.
- The protocol engine is in-process; there is no external cryptographic microservice.
- The SDK can target a split deployment via `baseUrl`.
- TLS terminates at the hosting platform.
- No database, queue, object store or external cache is required for v0.2.0-pilot.1.

**Do not co-deploy** with RivicQ CSPM or EaaS. They have separate trust domains, credentials and data. Co-mingling violates the product’s privacy boundary and the licensing boundary.

Legacy `helm/`, `terraform/`, `Dockerfile.enterprise` and `crosschain-hub` artifacts describe the old prototype and must not be used for this product. A new container definition is provided in the root `Dockerfile`.

## 10. Failure behaviour

| Failure | Behaviour |
| --- | --- |
| Malformed JSON | `400 INVALID_JSON`, no crypto executed |
| Schema violation | `422 VALIDATION_ERROR` with bounded details |
| Off-curve point | `400 INVALID_POINT` |
| Non-canonical scalar/field element | `400 INVALID_SCALAR` / `INVALID_FIELD_ELEMENT` |
| Wrong proof equation | `200 { valid: false, reason }` |
| Unsupported algorithm/version | `200 { valid: false, reason }` for verifier paths; outer wrapper maps protocol errors to 400 |
| Rate limit | `429 RATE_LIMITED` + `retry-after` |
| Oversize body | `413 BODY_TOO_LARGE` |
| Wrong method | `405 METHOD_NOT_ALLOWED` + `allow` header |
| Unhandled server error | `500 INTERNAL_ERROR` with requestId; error name logged, body not |

## 11. Design decisions and trade-offs

- **Client-side generation** protects witnesses but means the holder’s browser must be trusted. A compromised client can leak anything it can access. The design does not protect against a malicious holder device.
- **No persistence** minimizes breach impact but prevents audit trails and replay detection beyond nonce binding. Persistent verification records are planned, not implemented.
- **Small proof systems instead of a general zk-SNARK** keep the implementation reviewable in TypeScript, at the cost of expressiveness. Range proofs are limited to 16 bits.
- **No on-chain component** in this release. Legacy on-chain code is not part of the verified surface.
- **Session-only keys** keep the demo simple and avoid key custody claims. Production key management is a roadmap item.

## 12. Standards and Web3 boundary

The interoperability layer follows the same witness and trust rules as the core:

- DID derivation, DID parsing and DID document construction are local, deterministic functions over a public holder key. No private key or vault material is involved.
- Credential `holderDid` is derived from the holder public key, included in the issuer signature and re-checked by the verifier. An unrelated DID makes the presentation invalid.
- eIDAS is an outbound proxy boundary. The API validates request shape and size, forwards artifacts to a configured QTSP endpoint and marks the result external. It does not parse trust lists, certificate chains or qualified status.
- BSI TR-02102 support is a pure policy function over algorithm names and key sizes. It runs locally and returns findings plus a disclaimer.
- TON address validation is local. Account and Notcoin data cross a public API boundary and are labelled read-only observations, never proof of wallet control.
- Cloudflare Workers is a deployment target for the same Next.js app. It does not change the protocol trust model; it changes rate-limiter scope and outbound networking behaviour.

None of these integrations create certification, custody, payment or production identity assurance.

## 13. Related documents

- `PROOF_LIFECYCLE.md`
- `SECURITY_MODEL.md`
- `THREAT_MODEL.md`
- `FEATURE_IMPLEMENTATION_MATRIX.md`
- `PROTOCOL_DEPLOYMENT.md`
- `PROTOCOL_AUDIT.md`
- `STANDARDS_INTEGRATION.md`
