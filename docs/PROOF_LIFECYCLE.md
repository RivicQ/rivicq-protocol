# Proof Lifecycle

**Applies to:** v0.2.0-pilot.1
**Purpose:** Describe exactly what happens to data from statement creation to verdict, and where private witness exists.

## 1. Lifecycle overview

```
1. Statement selection
2. Input separation (public / private)
3. Witness-local computation
4. Artifact assembly
5. Immediate local self-check
6. Transport (optional)
7. Independent parsing and challenge recomputation
8. Algebraic verification
9. Verdict and metadata
10. Witness disposal
```

Steps 1–5 happen in the holder’s browser. Step 6 is optional. Steps 7–9 happen in the verifier. Step 10 is implicit: witness lives in memory and disappears on navigation or reload.

## 2. The witness boundary

| Item | Private? | Leaves browser? | Persisted? |
| --- | --- | --- | --- |
| secp256k1 private key | Yes | Never | No |
| Schnorr nonce `k` | Yes | Never | No |
| Range value | Yes | Never | No |
| Per-bit blindings | Yes | Never | No |
| Pedersen blinding | Yes | Never | No |
| Credential attribute values and salts | Yes | Only selected values, only in a presentation | No |
| Credential vault (values, salts, paths) | Yes | Never wholesale | No |
| Public key, commitment, root, proof elements | No | Yes | User may download |
| Verifier nonce | No (public) | Yes | No |

The UI does not place witness data in:

- URL/query parameters,
- `localStorage`/`sessionStorage`,
- cookies,
- server logs,
- analytics or error-reporting payloads,
- downloadable artifacts.

The local activity store records only kind, algorithm, outcome, timestamp and duration.

## 3. Lifecycle by artifact type

### 3.1 Schnorr knowledge proof

**Statement:** “I know the private scalar `x` such that `X = x·G` for compressed public key `X`, bound to message `m`.”

1. The holder generates `x` (or loads a session key) and derives `X = x·G`.
2. The UI holds `x` in component state only.
3. `createKnowledgeProof` samples `k ∈ [1, n)`, computes `R = k·G`.
4. Challenge: `e = H("rivicq-protocol/knowledge-proof/v1" | "secp256k1" | X | R | m) mod n`.
5. Response: `s = k + e·x mod n`.
6. Artifact: `{ algorithm, version, publicKey, message, commitment: R, response: s, challenge: e }`.
7. Local self-check runs `verifyKnowledgeProof({ publicKey, message }, artifact)`.
8. Verifier recomputes `e`, rejects if the embedded `e` differs, then checks `s·G == R + e·X`.
9. Verdict includes valid/reason and metadata.

**What it proves:** knowledge of `x` at generation time, under the discrete-log and random-oracle assumptions.
**What it does not prove:** that the holder is a particular person, that the message is true, or that the key is registered.

### 3.2 Pedersen range proof

**Statement:** “I hold an opening of commitment `C` to a value `v` with `0 ≤ v < 2^bits`, bound to context `c`.”

1. The holder supplies `v`, `bits` (1–16) and `context`.
2. Each bit `b_i` is committed: `C_i = b_i·G + r_i·H`.
3. For each bit, a CDS94 OR proof demonstrates that `C_i` opens to 0 or 1 without revealing which.
4. Branch challenges are derived from the domain string, bit width, context, bit index, overall commitment and bit commitment.
5. The overall commitment is `C = Σ 2^i·C_i`.
6. Artifact contains `{ algorithm, version, bits, context, commitment: C, bitProofs[] }` (commitments, branch commitments, challenge shares, responses).
7. The verifier recomputes each branch challenge, checks both branches, and recomputes `C` from the bit commitments.
8. Optional `expectedContext` must match exactly.

**What it proves:** the committed value lies in the numeric interval, under the stated assumptions.
**What it does not prove:** that the value corresponds to a real-world quantity such as age, income or balance. The commitment must be tied to a meaningful external anchor by the integrating application.

### 3.3 Commitment opening

**Statement:** “This commitment opens to this value with this blinding.”

1. `createPedersenCommitment(v)` samples `r` and outputs `C = v·G + r·H` plus the opening `(v, r)`.
2. Verification recomputes `C' = v·G + r·H` and compares.
3. The opening is private. Supplying it to a verifier reveals `v` and `r`.
4. This endpoint exists for completeness and demonstration; prefer proofs when a verifier should not learn the value.

### 3.4 Merkle inclusion

**Statement:** “Leaf `L` is at index `i` in the Poseidon tree with root `R`.”

1. The holder builds leaves as canonical BN254 field elements.
2. Internal nodes: `poseidon2(left, right)`. Padding: zero leaves to `2^depth`.
3. Root is stored publicly.
4. For a selected leaf, the proof contains the leaf, its index, sibling hashes and left/right path indices.
5. The verifier validates index/path-index consistency, checks path length, recomputes each level and compares the root.
6. Any changed leaf, sibling, index or root fails.

**What it proves:** set membership under the collision resistance of Poseidon and the integrity of the root.
**What it does not prove:** that the dataset is complete, honest or current. The root publisher is trusted for those properties.

### 3.5 Credential selective disclosure

**Actors:** issuer, holder, verifier.

**Issuance (demo):**

1. Holder generates a secp256k1 keypair; only the public key is sent.
2. Issuer validates attributes (1–32, unique valid names) and values.
3. Each attribute is hashed to a BN254 leaf: `poseidon(poseidon(nameField, valueField), salt)`.
4. A Poseidon Merkle tree is built; the root is placed in the credential.
5. The issuer signs canonical JSON containing type, version, id, issuer, issuer key, issuedAt, holder public key, attributes root, attribute names and schema.
6. The holder receives the credential and a vault with values, salts and Merkle paths.
7. The built-in demo issuer uses a deterministic public key. It confers no assurance.

**Presentation:**

1. Verifier supplies a nonce (or holder generates one in the single-browser demo).
2. Holder selects attributes to disclose.
3. Presentation message binds:
   `H("rivicq-protocol/credential-presentation/v1" | digest(credential) | digest(disclosed) | nonce)`.
4. Holder creates a Schnorr proof of possession of the holder key over that message.
5. Presentation contains: credential, selected openings, nonce, holder proof. Unselected values are absent.

**Verification:**

1. Check credential type/version and required metadata.
2. Enforce issuer allowlist (default: demo issuer only).
3. Verify the issuer ECDSA signature over canonical credential JSON.
4. For each disclosed attribute, recompute its leaf, verify inclusion against the signed root, and reject duplicates/unknown names.
5. Recompute the presentation message and verify the holder Schnorr proof.
6. In the API wrapper, additionally require `presentation.nonce` to equal the verifier-supplied nonce.

**What it proves:** the disclosed attribute values are part of a credential signed by a trusted issuer, and the presenter holds the bound holder key for this nonce.
**What it does not prove:** that the issuer is trustworthy, that attributes are true, that the credential is unrevoked, or that the holder is the natural person described.

### 3.6 ECIES envelope

Not a proof. Encrypts a payload to a recipient public key:

1. Ephemeral P-256 keypair generated.
2. ECDH shared secret derived.
3. HKDF-SHA-256 derives an AES-256-GCM key bound to the ephemeral public key.
4. Random 12-byte IV; optional AAD.
5. Envelope: `{ version, algorithm, ephemeralPublicKey, iv, ciphertext, aad? }`.

Decryption requires the recipient private key. Wrong key or tampered ciphertext/AAD fails authentication. Plaintext limit: 64 KiB.

## 4. Local self-check and independent verification are different

The UI runs the same strict verifier locally for fast feedback. This is **not** the basis of the API verdict.

| Property | Local check | API verification |
| --- | --- | --- |
| Trusted party | Holder’s browser | Independent server |
| Basis | Same core code | Same core code, separate process |
| Witness required | No (artifact only) | No (artifact only) |
| Uses UI “valid” flag | No | No |
| Adds requestId/metadata | No | Yes |

A malicious client can always display a false “valid” locally. Only independent verification has meaning to a third party.

## 5. Tamper matrix

| Mutation | Expected result |
| --- | --- |
| Change Schnorr message | Recomputed challenge changes; equation fails |
| Change Schnorr public key | Statement mismatch or equation fails |
| Change Schnorr response | Equation fails |
| Change embedded challenge | Rejected because it differs from recomputation |
| Change range context with `expectedContext` | Rejected on context mismatch |
| Change a range branch challenge share | Branch equation fails |
| Change a bit commitment | Overall commitment mismatch |
| Change commitment value/blinding | Recomputed commitment mismatch |
| Change Merkle leaf | Recomputed root mismatch |
| Change Merkle root | Recomputed root mismatch |
| Change Merkle sibling | Recomputed root mismatch |
| Change Merkle index/path indices | Structural rejection |
| Change disclosed credential value | Leaf mismatch against signed root |
| Change credential attribute list | Signature invalid |
| Change issuer public key | Signature invalid / untrusted issuer |
| Replay presentation with new nonce | Holder proof binding fails; API nonce check fails |
| Change ECIES ciphertext/AAD | AES-GCM authentication fails |
| Use wrong ECIES key | Authentication fails |

These behaviours are covered by the core test suite and exposed through UI tamper controls.

## 6. Artifact versioning

Every artifact carries `algorithm` and `version`. Verifiers reject unknown values rather than attempting best-effort parsing. API v1 uses stable paths; breaking changes require a new major API version.

The platform version (`0.2.0-pilot.1`) is separate from algorithm versions (`1`). Engine metadata in responses identifies the name, version and algorithm.

## 7. Failure and logging

- Verification failures return `valid: false` with a human-readable but bounded reason.
- Structural failures may return HTTP 400/422 before cryptography.
- Logs contain no request bodies and no witness. Sensitive field names are redacted defensively even though bodies are not logged.
- The browser records only aggregate activity (kind, algorithm, outcome, duration, timestamp) locally.

## 8. Lifecycle limits

- Witness destruction relies on browser memory semantics; there is no secure memory or zeroization guarantee in JavaScript.
- Randomness relies on the platform CSPRNG. There is no hardware RNG attestation.
- Verification results are not persisted; there is no server audit trail, replay cache or revocation check.
- A compromised browser, browser extension or host can access witness data. The protocol does not protect against a malicious endpoint.

See `KNOWN_LIMITATIONS.md` and `SECURITY_MODEL.md` for the full list.
