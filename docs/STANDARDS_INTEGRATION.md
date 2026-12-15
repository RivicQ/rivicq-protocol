# Standards & Web3 Integration

**Applies to:** v0.2.0-pilot.1
**Status:** DID support implemented in core; eIDAS and TON integrate with external services and are gated by configuration; BSI TR-02102 is an algorithm policy mapping, not a certification.

## 1. Scope and honest boundaries

This document covers the interoperability surface added on top of the core proof, commitment, Merkle and credential engine:

- `did:key` derivation, parsing, resolution and DID document construction for secp256k1 holder keys.
- Holder DID binding inside `RivicQAttributeCredential`.
- A configurable eIDAS/QTSP validation connector.
- A BSI TR-02102-1 algorithm policy checker.
- Read-only TON account and Notcoin jetton observation.
- Deployment notes for Cloudflare Workers via OpenNext.

Explicit non-claims:

- RivicQ does **not** perform eIDAS trust-list validation, qualified-signature determination, certificate chain validation or revocation checks. Those functions remain with the configured QTSP service.
- RivicQ is **not** BSI-certified or BSI-approved by implementing a policy table. BSI TR-02102 is guidance for algorithm selection, not a DID standard.
- TON support is **read-only**. There is no transaction signing, payment, custody, TON Connect verification, Notcoin claim or cryptographic ownership proof.
- Passing any standards check does not make the overall protocol suitable for regulated production use. See `KNOWN_LIMITATIONS.md` and `GO_LIVE_CHECKLIST.md`.

## 2. DID support

### 2.1 Methods

| Method | Key type | Multibase | Status | Notes |
| --- | --- | --- | --- | --- |
| `did:key` | secp256k1 | base58btc (`z`) | Implemented | Multicodec `secp256k1-pub` (`0xe7 0x01`), compressed 33-byte key |
| `did:web` | secp256k1 | base58btc (`z`) | Document construction | Hosting and resolution at `/.well-known/did.json` are deployment responsibilities |

There is no DID registry, DID resolver over HTTP, DIDComm, revocation registry or external wallet integration in v0.2.0-pilot.1. The product's session wallet is in-memory UI state, not a standards-compatible wallet.

### 2.2 Core API

```ts
import {
  generateKeyPair,
  keyPairToDidKey,
  parseDidKey,
  createDidKeyDocument,
  createDidWebDocument,
  didMatchesPublicKey,
  assertDidBindsKey,
} from '@rivicq/protocol-core';

const holder = generateKeyPair();
const did = keyPairToDidKey(holder.publicKey);      // did:key:z...
const resolved = parseDidKey(did);                   // { publicKey, ... }
const document = createDidKeyDocument(holder.publicKey);
const webDocument = createDidWebDocument('protocol.rivicq.com', holder.publicKey);
```

Validation rules:

- The method must be `did:key`.
- The multibase value must be canonical base58btc with a `z` prefix.
- The multicodec must be exactly `secp256k1-pub`.
- The decoded key must be a canonical compressed secp256k1 point.
- A DID that does not re-encode to the original string is rejected.

`createDidKeyDocument` produces a W3C DID document with `EcdsaSecp256k1VerificationKey2019`, controller, authentication, assertion method and capability invocation entries. The verification method id is `<did>#controller`.

### 2.3 Credential binding

Issued credentials now contain `holderDid` alongside `holderPublicKey`.

- The DID is derived from the holder public key; callers cannot supply an unrelated DID.
- `holderDid` is included in the issuer's signed payload.
- Presentation verification checks that the DID resolves to `holderPublicKey` before checking inclusion proofs and the holder Schnorr proof.
- Credentials without `holderDid` are rejected by this release. This is a pre-release format change; there is no migration path for old demo credentials.

### 2.4 did:web notes

`didWebIdentifier('localhost:3000', ['tenants', 'acme'])` produces `did:web:localhost%3A3000:tenants:acme`. To resolve it, serve the DID document at:

```text
https://localhost:3000/tenants/acme/did.json
```

For a root domain, serve `https://example.com/.well-known/did.json`.

## 3. eIDAS / QTSP connector

### 3.1 Architecture

```text
client → POST /api/v1/standards/eidas/validate
       → RivicQ API (schema, size cap, rate limit)
       → configured QTSP validation URL + bearer key
       → upstream response returned with external marker
```

RivicQ acts as a bounded proxy. It does not parse certificates, download trust lists, evaluate qualified status or cache responses.

### 3.2 Configuration

| Variable | Required | Description |
| --- | --- | --- |
| `RIVICQ_EIDAS_VALIDATION_URL` | Yes | Absolute `http(s)` base URL of the QTSP validation service |
| `RIVICQ_EIDAS_API_KEY` | No | Bearer token sent to the upstream service |
| `RIVICQ_EIDAS_TIMEOUT_MS` | No | Upstream timeout, 1000–30000 ms, default 10000 |

The connector appends `/validate` to the configured base URL. Your service must accept:

```json
{
  "format": "xades",
  "document": "<base64>",
  "signature": "<base64>",
  "chain": ["<base64 certificate>"]
}
```

`format` is one of `xades`, `pades`, `cades`, `jades`. Upstream responses are capped at 512 KiB. When unconfigured, the route returns HTTP 503 with code `EIDAS_NOT_CONFIGURED`.

### 3.3 Response semantics

```json
{
  "configured": true,
  "external": true,
  "upstreamStatus": 200,
  "accepted": true,
  "body": { "...": "upstream response" },
  "disclaimer": "Result is produced by the configured external QTSP/eIDAS validation service...",
  "requestId": "..."
}
```

`accepted` means only that the upstream returned a 2xx response. It is not a RivicQ verdict about signature validity or legal effect.

### 3.4 What remains your responsibility

- Contracting a QTSP or operating a validation service.
- Supplying trust anchors, certificate chains and revocation data.
- Interpreting the upstream result under the applicable eIDAS regime.
- Auditing the upstream service and your key management.
- Obtaining any required supervisory approvals.

## 4. BSI TR-02102-1 mapping

### 4.1 Purpose

The checker maps algorithm names and optional key sizes to a small, transparent policy table. It is intended to surface migration work, not to certify compliance.

### 4.2 Endpoint

`POST /api/v1/standards/bsi/check`

```json
{
  "algorithms": [
    { "algorithm": "AES-256-GCM", "keyBits": 256 },
    { "algorithm": "SHA-256" },
    { "algorithm": "schnorr-secp256k1-sha256" }
  ]
}
```

Response:

```json
{
  "profile": "BSI TR-02102-1 algorithm guidance mapping",
  "compliant": true,
  "findings": [
    { "algorithm": "AES-256-GCM", "status": "recommended", "reason": "..." },
    { "algorithm": "SHA-256", "status": "recommended", "reason": "..." },
    { "algorithm": "schnorr-secp256k1-sha256", "status": "warning", "reason": "..." }
  ],
  "disclaimer": "...",
  "requestId": "..."
}
```

Statuses: `recommended`, `acceptable`, `warning`, `forbidden`, `unknown`. `compliant` is true only when no finding is `forbidden` or `unknown`. Warnings do not fail the check.

### 4.3 Current protocol mapping

| Algorithm | Mapping | Note |
| --- | --- | --- |
| AES-256-GCM | Recommended | ECIES payload encryption |
| HKDF-SHA-256 | Recommended | ECIES key derivation |
| SHA-256 | Recommended | Hashing and challenges |
| ECDSA P-256 | Acceptable | ECIES ephemeral keys |
| Schnorr secp256k1 | Warning | Web3 interoperability; not a BSI-preferred curve |
| Pedersen secp256k1 | Warning | Inherits the secp256k1 curve warning |
| Poseidon BN254 | Not mapped | ZK-friendly hash outside the TR-02102 table |

Do not describe the protocol as "BSI-compliant" on the basis of this checker. Treat the warning as a migration and review item.

## 5. TON and Notcoin (read-only)

### 5.1 Address validation

The core parses two forms:

- Friendly base64url, 48 characters, 36 decoded bytes, CRC16-XMODEM checksum, bounceable/non-bounceable tag and testnet flag.
- Raw `workchain:hash` with workchain `0` or `-1` and a 32-byte hex account hash.

Invalid checksums, unknown tags, unsupported workchains and non-canonical base64url are rejected before any network call.

### 5.2 Endpoint

`GET /api/v1/web3/ton/account?address=<friendly-or-raw>`

Response includes:

- Normalised address, workchain, bounceable and testnet flags.
- Observed account status, balance in nanoTON and optional last transaction/code/data hashes.
- Notcoin jetton observation when configured, in jetton base units.
- `verification.mode: "read-only-observation"` and `ownershipProven: false`.

### 5.3 Configuration

| Variable | Required | Description |
| --- | --- | --- |
| `RIVICQ_TON_API_URL` | No | TON API base URL; defaults to `https://toncenter.com/api/v3` |
| `RIVICQ_TON_API_KEY` | No | API key for higher public limits |
| `RIVICQ_NOTCOIN_JETTON_MASTER` | No | Jetton master address required to query Notcoin balances |

### 5.4 Safety rules

- Never release funds, tokens or entitlements based only on this endpoint.
- A positive balance does not prove control of the wallet.
- TON Connect proof verification is not implemented; if you need ownership proof, add a reviewed signature-verification flow.
- Treat upstream data as untrusted input; cache carefully and revalidate addresses on every request.
- The public Toncenter endpoint is rate-limited and not an SLA-backed dependency.

## 6. Cloudflare Workers deployment

The web app can be built for Cloudflare Workers with OpenNext. Configuration lives in `apps/web/wrangler.jsonc` and `apps/web/open-next.config.ts`.

```bash
npm run cf:build --workspace @rivicq/web
npm run cf:preview --workspace @rivicq/web
npm run cf:deploy --workspace @rivicq/web
```

Deployment requires a Cloudflare account, a Workers plan that supports the app's needs, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The intended hostname is `protocol.rivicq.com`; attach it as a custom domain rather than replacing the separate `rivicq.com` marketing site.

Operational notes:

- The in-memory rate limiter is per isolate and is weaker on Workers than on a single Node process. Use Cloudflare rate limiting or a shared store for production.
- eIDAS and TON routes make outbound requests; confirm Workers egress, timeouts and provider allowlists.
- Next.js image optimisation and Node-only APIs may require adapter configuration; validate with `cf:preview` before promoting.
- Secrets belong in Cloudflare secret bindings, not in `wrangler.jsonc`.

## 7. Integration checklist

- [ ] Pin the protocol and SDK versions used by your service.
- [ ] Decide whether you need did:key only or also did:web hosting.
- [ ] Persist holder DIDs only if you have a lawful basis and retention policy.
- [ ] Configure a QTSP endpoint before advertising eIDAS checks.
- [ ] Store the eIDAS API key as a secret; rotate it.
- [ ] Run the BSI checker against your full algorithm inventory, not just the protocol table.
- [ ] Treat BSI warnings for secp256k1 as an explicit risk decision.
- [ ] Configure TON/Notcoin only for read-only display use cases.
- [ ] Add an independent ownership-proof flow before any value-bearing action.
- [ ] Run `npm run typecheck`, `npm run test:all`, `npm run lint` and `npm run build`.
- [ ] Validate the Cloudflare build with `cf:preview` using production-like bindings.
- [ ] Obtain independent security and compliance review before regulated use.

## 8. Related documents

- `PROTOCOL_ARCHITECTURE.md`
- `SECURITY_MODEL.md`
- `THREAT_MODEL.md`
- `API_REFERENCE.md`
- `KNOWN_LIMITATIONS.md`
- `PROTOCOL_DEPLOYMENT.md`
- `GO_LIVE_CHECKLIST.md`
