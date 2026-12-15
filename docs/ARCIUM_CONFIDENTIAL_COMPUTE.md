# Arcium-Style Confidential Compute (Research)

**Applies to:** v0.2.0-pilot.1
**Status:** Experimental research simulation — **not the Arcium network**
**Route:** `/confidential` (Arcium Lab)
**Core:** `packages/core/src/arcium.ts`
**API:** `/api/v1/confidential/*`

## 1. What this is

This module models the confidentiality properties RivicQ expects from an encrypted-compute deployment:

1. **Sealed envelopes** — ECIES encryption to an enclave P-256 key, bound to a policy (context, purpose, expiry, single-use, size cap) and a SHA-256 digest.
2. **Confidential predicate evaluation** — the enclave opens the envelope, evaluates a threshold predicate in memory and returns a verdict and result, not the witness.
3. **Signed execution receipts** — the enclave signs the verdict, session, ciphertext digest and request digest with secp256k1 ECDSA.
4. **Threshold secret sharing** — Feldman VSS over the secp256k1 scalar field for research into MPC witness distribution.
5. **Single-use replay protection** — per-instance session tracking for the API path.

It is a local, auditable implementation. It does not connect to Arcium, run an MPC cluster or on-chain programs, use a hardware enclave, or produce third-party attestations. Every response that describes these mechanisms carries a research disclaimer and the deployment warning.

> Demo mode derives the envelope key and receipt-signing key from **public labels**, so anyone can decrypt or sign. Confidentiality is real only when `RIVICQ_ENCLAVE_PRIVATE_JWK` and `RIVICQ_ENCLAVE_SIGNING_KEY` are configured and the keys are actually held outside the application process.

## 2. Sealed envelope

```ts
const sealed = await sealConfidentialPayload({
  payload: { operation: 'predicate', claim: 'age', value: '36', threshold: '18', operator: 'gte' },
  recipientPublicKeyJwk: enclave.publicKeyJwk,
  context: ARCIUM_PREDICATE_CONTEXT,
  purpose: 'age-gate',
  ttlSeconds: 300,
});
```

| Constant | Value |
| --- | --- |
| `ARCIUM_SEAL_ALGORITHM` | `rivicq-arcium-sealed-envelope-v1` |
| `ARCIUM_PREDICATE_CONTEXT` | `rivicq-protocol/confidential/predicate/v1` |
| `MAX_SEALED_PLAINTEXT_BYTES` | 65,536 (64 KiB) |
| TTL range | 5–3,600 seconds |
| Default TTL | 300 seconds |
| `singleUse` | defaults to `true` |

Policy fields: `sessionId` (`^[A-Za-z0-9_-]{16,128}$`), `context`, `purpose`, `createdAt`, `expiresAt`, `singleUse`, `maxPlaintextBytes`.

The ECIES AAD is the canonical policy, the digest is SHA-256 over canonical `{ version, algorithm, policy, envelope }`, and `verifySealedEnvelope` recomputes both without decrypting. Opening (`openConfidentialEnvelope`) re-validates expiry, context and size before decrypting.

## 3. Confidential predicate evaluation

`POST /api/v1/confidential/verify` accepts `{ "sealed": { … } }`, opens it with the deployment enclave key and expects a JSON payload:

```json
{
  "operation": "predicate",
  "claim": "age",
  "value": "36",
  "threshold": "18",
  "operator": "gte",
  "commitment": "0x02…",
  "blinding": "0x…"
}
```

- `value` and `threshold` are decimal digit strings that must fit in 64 bits.
- `operator` is `gte` or `lte`.
- `commitment` and `blinding` are optional but must be supplied together. When present, the enclave recomputes `C = v·G + b·H` and sets `commitmentBound`.
- The verdict is `satisfied` only when the threshold holds **and** the commitment check (if supplied) passes.
- The response contains `valid`, `verdict`, `result`, a signed `receipt`, `receiptValid`, `confidential` metadata and the deployment warnings. The witness is not returned.
- A reused `sessionId` on a single-use envelope returns `409 REPLAY_DETECTED`.

The callback is an in-process evaluation, not a remote MPC or hardware-enclave execution. The process must decrypt to evaluate, so confidentiality depends on the process boundary and key custody.

## 4. Execution receipts

```ts
const receipt = createExecutionReceipt({
  signingPrivateKey: enclave.signingPrivateKey,
  sessionId,
  envelopeDigest,
  requestDigest,
  operation: 'passport-predicate',
  verdict: 'satisfied',
  result: { claim: 'age', operator: 'gte', threshold: '18', satisfied: true },
  enclaveId,
  startedAt,
  finishedAt,
});
```

Receipt body fields: `type`, `version`, `algorithm`, `receiptId`, `sessionId`, `envelopeDigest`, `requestDigest`, `operation`, `verdict`, `result` (≤ 8 KiB canonical JSON), `enclaveId`, `policyVersion`, `startedAt`, `finishedAt`, `signerPublicKey`, plus `signature`.

Verification (`verifyExecutionReceipt`, `POST /api/v1/confidential/receipt/verify`) recomputes the canonical body, checks the secp256k1 signature and can pin the expected signer. It proves the receipt was signed by that key; it does not prove how the enclave executed the computation.

## 5. Threshold secret sharing

`splitConfidentialSecret(secret, threshold, shareCount)` implements Shamir secret sharing with Feldman VSS commitments over the secp256k1 scalar field:

- threshold 2–16, shareCount threshold–16, at most 16 shares.
- Each share carries the coefficient commitments, so a share can be checked without the secret.
- `combineConfidentialShares` validates every share, rejects mixed splits and duplicate indices, and derives the threshold from the commitment count.
- Combining fewer than `threshold` shares fails.

```ts
const secret = generateKeyPair().privateKey;
const split = splitConfidentialSecret(secret, 3, 5);
const combined = combineConfidentialShares(split.shares.slice(0, 3));
// combined.valid === true; combined.secret === secret
const insufficient = combineConfidentialShares(split.shares.slice(0, 2));
// insufficient.valid === false
```

This is a local research primitive for sharing a scalar witness. It is **not** a distributed key generation ceremony, MPC protocol or Arcium cluster, and shares are not attested.

## 6. API

### 6.1 `GET /api/v1/confidential/key`

Returns the enclave id, mode (`demo` or `configured`), P-256 public JWK, secp256k1 receipt signer, policy version, accepted context, caps, capabilities and warnings. No private key material is returned.

### 6.2 `POST /api/v1/confidential/verify`

Body: `{ "sealed": { … } }`. Opens the envelope, enforces single-use, evaluates the predicate, signs a receipt and returns:

```json
{
  "valid": true,
  "verdict": "satisfied",
  "result": { "claim": "age", "operator": "gte", "threshold": "18", "satisfied": true, "commitmentBound": true },
  "receipt": { "…": "…" },
  "receiptValid": true,
  "confidential": {
    "algorithm": "rivicq-arcium-sealed-envelope-v1",
    "sessionId": "…",
    "digest": "…",
    "singleUse": true,
    "expiresAt": "…",
    "mode": "demo"
  },
  "warnings": ["…"],
  "requestId": "…",
  "verificationMs": 1.42,
  "engine": { "name": "rivicq-protocol-core", "version": "0.2.0-pilot.1", "algorithm": "rivicq-arcium-sealed-envelope-v1" }
}
```

### 6.3 `POST /api/v1/confidential/receipt/verify`

Body: `{ "receipt": { … } }`. Verifies the signature against the deployment enclave signer and returns `valid`, plus `receiptId`, `sessionId`, `verdict` and `enclaveId` on success.

## 7. SDK

```ts
const key = await client.getConfidentialKey();
const sealed = await sealConfidentialPayload({
  payload: predicate,
  recipientPublicKeyJwk: key.enclave.publicKeyJwk,
  context: key.enclave.acceptedContext,
  purpose: 'api-demo',
  ttlSeconds: 300,
});
const result = await client.verifyConfidentialEnvelope(sealed);
const receiptCheck = await client.verifyConfidentialReceipt(result.receipt);
```

## 8. Configuration

| Variable | Purpose |
| --- | --- |
| `RIVICQ_ENCLAVE_PRIVATE_JWK` | P-256 EC private JWK for envelope decryption |
| `RIVICQ_ENCLAVE_SIGNING_KEY` | secp256k1 private key for receipt signatures |

Both must be present to use `configured` mode. Invalid configuration falls back to the public demo enclave with a warning; it does not disable the route. The key cache is per process and does not rotate.

## 9. Threat model and limitations

| Property | Status |
| --- | --- |
| Ciphertext confidentiality from the network and API logs | Yes (ECIES, witness not logged) |
| Envelope AAD/digest binding to policy | Yes |
| Expiry enforcement | Yes |
| Replay rejection (single deployment instance) | Yes (in-memory map, 5,000 sessions) |
| Replay rejection across replicas / restarts | **No** — shared store required |
| Real enclave, hardware attestation or MPC | **No** |
| Protection from the operator reading the witness | **No** (process must decrypt) |
| Production key custody, rotation, revocation | **No** |
| Receipt proves execution correctness or code identity | **No** — only signer authorship |
| Threshold shares are distributed/attested | **No** — local primitive |
| Post-quantum security | **No** |

Additional limits: the API is unauthenticated like the core demo API; envelope sessions are only cached until expiry and up to a 5,000-entry cap; demo keys are public; a compromised enclave key breaks confidentiality and receipt trust; a receipt is not an attestation of the enclave binary or policy.

## 10. Tests

Core tests cover seal/open round trips, tampered ciphertext, expiry, context enforcement, single-use receipts, receipt tamper rejection, share validation, insufficient-share reconstruction and cross-split rejection. See `packages/core/src/arcium.test.ts` and `packages/core/src/passport.test.ts`.

## 11. Related documents

- `PRIVACY_PASSPORT.md`
- `SECURITY_MODEL.md`
- `THREAT_MODEL.md`
- `KNOWN_LIMITATIONS.md`
- `API_REFERENCE.md`
