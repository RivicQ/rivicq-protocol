# Zero-Knowledge, Explained Simply

**Applies to:** v0.2.0-pilot.1
**Core idea:** prove that a statement is true without handing over the secret that makes it true.

This page is the short, practical explanation of the cryptography used elsewhere in the repository. For exact byte-level flows, read [Proof lifecycle](PROOF_LIFECYCLE.md). For the product-level composition, read [Privacy passport](PRIVACY_PASSPORT.md).

## 1. The one-minute version

Suppose you know a secret number `x` and have published `X = x·G`, where `G` is a fixed curve point. You want to convince a verifier that you know `x` without revealing `x`.

```
Prover (holder)                         Verifier
   |  statement: X = x·G, message m        |
   |  R = k·G  ------------------------>   |   commit to a fresh random k
   |  <------------------------ e = H(X,R,m) |   challenge from Fiat–Shamir hash
   |  s = k + e·x mod n --------------->   |   response
   |        verifier checks s·G == R + e·X |
```

Why the check works:

```
s·G = (k + e·x)·G = k·G + e·(x·G) = R + e·X
```

The verifier learns that the prover knew `x`. The verifier never sees `x` or the random nonce `k`. The secret is not “encrypted” and sent — it is never sent at all.

In this repository the non-interactive challenge is computed with SHA-256 over a domain separator, the curve name, the public key, the commitment and the message. See `knowledgeChallenge` and `createKnowledgeProof` in `packages/core/src/knowledge.ts`.

## 2. Why “zero-knowledge” is more than “hidden”

A proof system is zero-knowledge when the verifier could have produced a matching transcript without knowing the secret. For this Schnorr proof, pick any response `s` and challenge `e`, then set:

```
R = s·G - e·X
```

The resulting transcript looks valid, yet `x` was never used. That simulator argument is the intuition: the real transcript reveals nothing beyond the fact that the statement is true. The formal claim holds under the discrete-log and random-oracle assumptions; it is not a claim of unconditional secrecy.

| The verifier learns | The verifier does not learn |
| --- | --- |
| The public key `X` and message `m` | The private scalar `x` |
| A fresh commitment `R` and response `s` | The nonce `k` |
| That the algebraic equation holds | Any reusable secret or witness value |

## 3. The same pattern, three useful statements

Zero-knowledge is not one algorithm. It is a way to package a claim so that only the claim’s truth is revealed. This repository applies it to four concrete questions:

| Question | Mechanism | Code | Product surface |
| --- | --- | --- | --- |
| Do you know the private key behind `X`? | Schnorr proof of knowledge with Fiat–Shamir | `packages/core/src/knowledge.ts` | `/studio`, `POST /api/v1/verify/knowledge` |
| Is a hidden number inside `[0, 2^bits)`? | Pedersen commitment plus a CDS94 OR proof per bit | `packages/core/src/range.ts`, `packages/core/src/commitment.ts` | `/studio`, `POST /api/v1/verify/range` |
| Is an attribute in the issuer’s signed set? | Poseidon Merkle inclusion plus selective openings | `packages/core/src/merkle.ts`, `packages/core/src/credentials.ts` | `/identity`, `POST /api/v1/credentials/verify` |
| Is a holder-bound passport valid for the requested level? | Selective disclosure, issuer attestations, predicate proofs, holder Schnorr proof and nonce | `packages/core/src/passport.ts` | `/passport`, `POST /api/v1/passport/verify` |

### Commitments hide the value

A Pedersen commitment is:

```
C = v·G + r·H
```

`r` is a random blinding factor. Opening the commitment means revealing `v` and `r`; the verifier recomputes `C`. Hiding comes from `r`. Binding rests on the discrete-log relationship between `G` and `H`.

A range proof does not open `C`. It commits to each bit of `v`, proves every bit is 0 or 1 with an OR proof, and lets the verifier reconstruct `C` from those bit commitments. The verifier checks the interval without learning `v`. The value still has to be anchored to something meaningful outside the proof; a range proof about an arbitrary number does not prove age, income or balance.

### Merkle proofs hide the rest of the set

Each attribute becomes a leaf. The issuer signs the Merkle root. A holder reveals one leaf and the sibling path needed to recompute the root. The verifier checks the path and the issuer signature. Other attributes remain hidden, but the issuer is trusted for the completeness and truth of the underlying data.

## 4. Privacy Passport is composition, not a new proof system

The passport combines the primitives above under a level policy:

| Level | What is proven | Minimum evidence |
| --- | --- | --- |
| 0 Pseudonymous | Holder controls the subject key | Holder DID and self-asserted claims |
| 1 Verified | A trusted issuer attested the claims root | At least one issuer attestation |
| 2 Advanced | A hidden value satisfies a threshold | At least one issuer-bound range proof |
| 3 Sovereign | Multi-issuer quorum plus sealed claims | Two distinct issuers, two predicates, sealed-claims reference |

A presentation is built locally from the holder’s private vault and bound to the passport, disclosed attributes, predicate statements and a verifier nonce through a Schnorr holder proof. The verifier checks structure, signatures, the trusted-issuer allowlist, Merkle paths, predicate proofs and the holder proof.

Level 3’s sealed-claims reference is a local confidential-compute simulation, not hardware attestation and not the Arcium network. Demo issuers use public deterministic keys: anyone can mint a demo passport. The mechanism is real; the real-world identity assurance is not.

## 5. Try it in five minutes

1. Open `/studio` and select **Knowledge proof**. Generate a proof, inspect the artifact, change one field and verify again. The tampered artifact must fail.
2. Open `/studio` and select **Range proof**. Prove a value inside a bit range, then try a value outside it. The verifier accepts the first and rejects the second.
3. Open `/passport`. Issue a level 2 or level 3 passport, present it, and verify the presentation. The vault stays in browser state; the presentation reveals only the chosen attributes and predicates.
4. Inspect the same flow over HTTP: `POST /api/v1/verify/knowledge`, `POST /api/v1/verify/range`, `POST /api/v1/passport/issue-demo` and `POST /api/v1/passport/verify`.

No witness value needs to be sent to the server for the local proof flows. The server receives public statements, proofs and, for the demo issuance route, public keys and attribute descriptions.

## 6. What this does not prove

- Demo credentials and demo passports are not identity, KYC, eIDAS or government identity.
- There is no independent third-party audit yet and no post-quantum security.
- There is no revocation, persistence or presentation replay store; verifier nonces are the replay control.
- The verifier must trust an issuer allowlist. The proof cannot make a dishonest issuer honest.
- Level 3 sealing is a local simulation, not a hardware enclave or confidential-compute attestation.
- Groth16 and general zk-SNARK circuits are not implemented. These are explicit, inspectable primitives, not a universal circuit compiler.

See [Known limitations](KNOWN_LIMITATIONS.md), [Security model](SECURITY_MODEL.md) and [Threat model](THREAT_MODEL.md) for the full list.

## 7. Where the code lives

| File | Responsibility |
| --- | --- |
| `packages/core/src/knowledge.ts` | Schnorr proof generation and strict verification |
| `packages/core/src/pedersen.ts` | Curve arithmetic, scalars, random nonces |
| `packages/core/src/commitment.ts` | Pedersen commitments and opening verification |
| `packages/core/src/range.ts` | Bit commitments, CDS94 OR proofs, range verification |
| `packages/core/src/merkle.ts` | Poseidon Merkle roots, paths and inclusion checks |
| `packages/core/src/credentials.ts` | Attribute leaves, demo issuance and selective disclosure |
| `packages/core/src/passport.ts` | Level policy, issuance, presentation, verification |
| `packages/core/src/arcium.ts` | Sealed envelope simulation used by level 3 |

The important design rule is simple: private witness is generated and used in the holder’s browser; verifiers receive public artifacts. If an integration needs a value itself, it is no longer asking for a zero-knowledge proof.
