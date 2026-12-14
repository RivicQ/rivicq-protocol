import { CORE_VERSION } from '@rivicq/protocol-core';
import { jsonResponse, withApi, PLATFORM_VERSION, methodNotAllowedFor } from '@/lib/server/http';
import { TRUSTED_ISSUER_SOURCE } from '@/lib/server/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withApi(request, { method: 'GET' }, async ({ requestId }) => {
    return jsonResponse(
      {
        protocol: 'RivicQ Protocol',
        version: PLATFORM_VERSION,
        engineVersion: CORE_VERSION,
        apiVersion: 'v1',
        environment: process.env.NODE_ENV ?? 'development',
        statementModel:
          'Each verifier proves a formally defined statement under stated assumptions; verification is independent of the frontend.',
        algorithms: [
          {
            id: 'schnorr-secp256k1-sha256',
            name: 'Schnorr proof of knowledge',
            status: 'implemented',
            assumption: 'Discrete logarithm over secp256k1; random oracle (Fiat–Shamir).',
            proofSystem: 'Sigma protocol / NIZK in the random oracle model',
          },
          {
            id: 'pedersen-or-range-proof-secp256k1',
            name: 'Pedersen bit-decomposition range proof',
            status: 'implemented',
            assumption: 'Discrete logarithm over secp256k1; random oracle; 1–16 bit ranges.',
            proofSystem: 'CDS94 OR-proofs over Pedersen commitments',
          },
          {
            id: 'poseidon-bn254',
            name: 'Poseidon Merkle inclusion',
            status: 'implemented',
            assumption: 'Collision resistance of Poseidon over BN254 (circomlib-compatible constants).',
            proofSystem: 'Merkle inclusion proofs',
          },
          {
            id: 'rivicq-selective-disclosure-v1',
            name: 'Selective-disclosure credentials',
            status: 'experimental',
            assumption: 'Trusted issuer ECDSA signature; demo issuer is public.',
            proofSystem: 'Merkleized attributes + Schnorr holder proof',
          },
          {
            id: 'p256-ecdh-hkdf-sha256-aes-256-gcm',
            name: 'ECIES envelope encryption',
            status: 'implemented',
            assumption: 'ECDH P-256, HKDF-SHA-256, AES-256-GCM via WebCrypto.',
            proofSystem: 'Encryption (not a proof system)',
          },
          {
            id: 'rivicq-mimc7-v1',
            name: 'MiMC-7-style permutation',
            status: 'experimental',
            assumption: 'Research/benchmark only; not circomlib-compatible.',
            proofSystem: 'None — experimental primitive',
          },
          {
            id: 'did:key:secp256k1',
            name: 'DID identity binding',
            status: 'implemented',
            assumption: 'Canonical secp256k1 key encoding and base58btc multibase; DID binding is not legal identity.',
            proofSystem: 'None — identifier binding',
          },
          {
            id: 'groth16',
            name: 'Groth16 zk-SNARK',
            status: 'planned',
            assumption: 'Not implemented. Requires audited circuits and a trusted-setup ceremony.',
            proofSystem: 'Not available',
          },
        ],
        credentialPolicy: {
          trustedIssuerSource: TRUSTED_ISSUER_SOURCE,
          demoIssuerPublicKey: 'GET /api/v1/protocol does not expose configuration beyond the source.',
        },
        limitations: [
          'No independent third-party security audit has been completed.',
          'No Groth16 or general-purpose circuit proving is implemented.',
          'Demo credentials are issued by a public, deterministic demo key that anyone can use.',
          'Proof generation runs in the client; the API verifies artifacts and does not hold private witnesses.',
          'The legacy crosschain-hub prototype is not part of this API surface.',
          'No post-quantum construction is claimed in this release.',
          'eIDAS validation is performed only by a configured external QTSP service; this API does not certify compliance.',
          'BSI TR-02102 support is an algorithm policy mapping, not BSI certification or approval.',
          'TON and Notcoin support is read-only observation and does not prove wallet ownership or authorise transfers.',
        ],
      },
      { requestId },
    );
  });
}

export const POST = methodNotAllowedFor('GET');

export const PUT = methodNotAllowedFor('GET');

export const PATCH = methodNotAllowedFor('GET');

export const DELETE = methodNotAllowedFor('GET');
