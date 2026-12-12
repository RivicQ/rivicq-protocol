# Demo Guide

**Applies to:** v0.1.0-rc.1
**Audience:** Evaluators, developers and reviewers who want to inspect real behaviour rather than marketing copy.

## 1. Before you start

Run locally:

```bash
git clone https://github.com/RivicQ/rivicq-protocol.git
cd rivicq-protocol
npm install
npm run dev
```

Open `http://localhost:3000`.

Requirements:

- Node.js 20.9+ (tested with Node 26).
- A modern browser with WebCrypto.
- No accounts, keys or cloud services.

All private material stays in your browser tab for proof and credential flows. The API verifying your artifacts runs locally in the same Next.js process. Arcium Lab sends only a witness encrypted inside a sealed envelope to the local enclave simulation.

## 2. What to look for

Every artefact is labelled **implemented**, **experimental**, **planned** or **legacy**. The demo is designed to show:

1. Real curves, fields and hashes are used.
2. Tampering is rejected.
3. Witness does not leave the client, except as an encrypted sealed envelope in the research confidential-compute flow.
4. Demo credentials and demo passports are clearly not identity.

If any screen claims an external audit, Groth16, post-quantum security or regulatory certification, treat it as a defect.

## 3. Guided demo (`/demo`)

Four workflows with step timelines:

### 3.1 Knowledge proof

- Generates a session secp256k1 keypair.
- Creates a Schnorr proof over a message.
- Verifies locally, then via `POST /api/v1/verify/knowledge`.
- Shows the public artifact, never the private key.

Try: edit the message in the artifact, re-verify, observe failure.

### 3.2 Merkle inclusion

- Builds a Poseidon tree from sample leaves.
- Selects a leaf and generates an inclusion path.
- Verifies root recomputation.

Try: change a sibling or the leaf and verify failure.

### 3.3 Selective disclosure (demo credential)

- Generates a holder keypair.
- Requests a credential from the demo issuer for attributes you choose.
- Builds a presentation disclosing one attribute.
- Verifies with a fresh nonce.

Try: change a disclosed value, or verify with a different nonce, and observe failure.

### 3.4 ECIES envelope

- Generates a P-256 recipient key.
- Encrypts a message with ephemeral ECDH + HKDF + AES-256-GCM.
- Decrypts locally.
- Wrong key or tampered ciphertext fails authentication.

## 4. Proof Studio (`/studio`)

Three tabs: Knowledge, Range, Commitment.

- Inputs are separated into **statement** (public) and **witness** (private).
- The API request preview shows only public material.
- Copy/download the artifact.
- Tamper controls mutate a single element; verification fails with a reason.
- Activity counters are local and aggregate.

Range proof specifics:

- Bits 1–16.
- Context is bound into the proof.
- Changing a branch challenge share breaks exactly that branch.

Commitment specifics:

- The opening is private; verifying it reveals the value.
- This tab demonstrates commitment mechanics, not zero knowledge.

## 5. Verification Explorer (`/explorer`)

Inspect the raw envelope that the UI sends to the API:

- Knowledge
- Range
- Commitment
- Merkle
- Credential presentation

This is the endpoint “load a sample and send it” surface. It shows the full JSON response including `requestId`, `verificationMs` and `engine` metadata.

## 6. Merkle Workbench (`/merkle`)

- Build trees with 1–64 leaves in the UI.
- See levels and the root.
- Select a leaf and generate an inclusion path.
- Verify locally and via API.
- Tamper leaf, root or sibling.

Merkle proofs demonstrate inclusion against a root; they do not prove the dataset is complete or honest.

## 7. Identity Workbench (`/identity`)

Three steps:

1. **Issue** a demo credential for chosen attributes.
2. **Present** with a selected attribute and a fresh nonce.
3. **Verify** via the API.

Warnings shown:

- The demo issuer key is public; anyone can mint these credentials.
- The vault is returned once and must stay client-side.
- Verification with a different nonce fails.

## 8. Privacy Passport Workbench (`/passport`)

Three steps:

1. **Issue** a level 0–3 passport with public demo issuers. L2/L3 require predicate attributes.
2. **Present** selected attributes and, for L2/L3, threshold predicates bound to a fresh nonce.
3. **Verify** locally or via `POST /api/v1/passport/verify`.

Warnings shown:

- Demo passports use public deterministic issuer keys; they confer no identity assurance.
- The vault contains attribute openings and predicate blindings and must stay client-side.
- Level 3 requires two issuer attestations, two predicate proofs over distinct claims and a sealed-claims reference.
- Tampering with a disclosure, predicate threshold, attestation signature or nonce must fail.
- Verification checks the sealed-claims reference; it does not decrypt it.

## 9. Arcium Lab (`/confidential`)

Three panels:

1. **Sealed predicate** — seal a value/threshold/operator to the enclave public key, then evaluate confidentially.
2. **Threshold share lab** — split a random scalar 3-of-5 with Feldman VSS; three shares reconstruct it, two do not.
3. **Receipts** — inspect the returned execution receipt and verify it locally and via `POST /api/v1/confidential/receipt/verify`.

Try: replay the same envelope (409 on the same instance), tamper the ciphertext (rejected), and compare demo versus configured enclave mode. This is a local research simulation, not the Arcium network, an MPC cluster or a hardware enclave.

## 10. API Playground (`/playground`)

- Choose endpoint, load a sample body, edit JSON, send.
- Shows status, duration, JSON and a generated curl command.
- Rate limit: 60 requests/minute per instance.

Suggested experiments:

| Experiment | Expected |
| --- | --- |
| Send a valid sample | `valid: true` |
| Flip one hex character in a proof | `valid: false` |
| Oversize the message (>1024 bytes) | 422 or 400 |
| Send GET to a POST endpoint | 405 with `allow: POST` |
| Rapid-fire more than 60 requests | 429 with `retry-after` |
| Call `/credentials/issue-demo` | Credential + vault + demo warning |

## 11. Architecture explorer (`/architecture`)

Interactive system views: protocol layers, generation, verification, primitives, Merkle, identity, privacy, integration and deployment. Pan, zoom, select nodes, inspect edges, export SVG. Status colours distinguish implemented, experimental, planned and legacy.

## 12. Account centre (`/account`)

Browser-only inventory of created items and aggregate session activity. Nothing is uploaded. Clearing storage resets it.

## 13. What the demo deliberately does not do

- It does not prove a real-world fact (age, income, accreditation).
- It does not verify identity or issue real passports.
- It does not persist credentials or proofs.
- It does not demonstrate Groth16, post-quantum crypto, on-chain verification or eIDAS.
- It does not call any external compliance or sanctions system.
- It does not exercise production issuer or enclave key management.
- It does not run the Arcium network, an MPC cluster, a hardware enclave or third-party attestation.
- It does not claim third-party audit.

## 14. Running the API checks from the terminal

```bash
curl -s http://localhost:3000/api/v1/health | jq
curl -s http://localhost:3000/api/v1/protocol | jq '.algorithms[] | {id, status}'
```

Generate a body from the Playground or Verification Explorer to avoid hand-writing proof JSON.

## 15. Demo failure matrix

| Action | Expected result |
| --- | --- |
| Edit knowledge message | `valid: false` |
| Edit embedded challenge | `valid: false` |
| Change range branch share | `valid: false`, branch reason |
| Change context when `expectedContext` set | `valid: false` |
| Change Merkle leaf/root/sibling | `valid: false` |
| Change Merkle index/pathIndices | Structural failure |
| Change disclosed value | `valid: false` |
| Verify with different nonce | `valid: false`, nonce-binding reason |
| Change passport disclosed value | `valid: false` |
| Change passport predicate threshold | `valid: false` |
| Change passport attestation signature | `valid: false` |
| Present passport with wrong nonce | `valid: false` |
| Replay a single-use sealed envelope on one instance | HTTP 409 `REPLAY_DETECTED` |
| Tamper sealed envelope ciphertext | Rejected before receipt |
| Verify a tampered execution receipt | `valid: false` |
| Wrong ECIES key | Decryption error |
| Tampered ECIES ciphertext/AAD | Decryption error |
| Malformed point/scalar | HTTP 400 |
| Oversize body | HTTP 413 |
| Wrong method | HTTP 405 |
| Request flood | HTTP 429 |

## 16. Reporting issues

If any demo produces a valid verdict for a crystal-clear forgery (for example, arbitrary random hex accepted as a proof), that is a critical defect. Report it to `security@rivicq.com` with the request, response and `requestId`. Do not include real secrets.

## 17. Related documents

- `PRODUCT_OVERVIEW.md`
- `API_REFERENCE.md`
- `SDK_GUIDE.md`
- `PROOF_LIFECYCLE.md`
- `PRIVACY_PASSPORT.md`
- `ARCIUM_CONFIDENTIAL_COMPUTE.md`
- `KNOWN_LIMITATIONS.md`
