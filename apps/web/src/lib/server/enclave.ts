import {
  canonicalJson,
  getDemoConfidentialEnclave,
  getPublicKeyHex,
  parsePrivateKeyHex,
  sha256Hex,
  type ECIESKeyPair,
} from '@rivicq/protocol-core';

export interface EnclaveRuntime {
  keyPair: ECIESKeyPair;
  signingPrivateKey: string;
  signingPublicKey: string;
  enclaveId: string;
  mode: 'demo' | 'configured';
  warning: string;
}

let cached: EnclaveRuntime | null = null;

/**
 * The confidential-compute enclave key. A deployment can provide a P-256 ECDH
 * private JWK and a secp256k1 receipt-signing key. Without both, a public
 * deterministic demo enclave is used and clearly labelled.
 */
export function getEnclaveRuntime(): EnclaveRuntime {
  if (cached) return cached;
  const jwkRaw = process.env.RIVICQ_ENCLAVE_PRIVATE_JWK?.trim();
  const signingRaw = process.env.RIVICQ_ENCLAVE_SIGNING_KEY?.trim();
  if (jwkRaw && signingRaw) {
    try {
      const parsed = JSON.parse(jwkRaw) as JsonWebKey;
      if (parsed.kty !== 'EC' || parsed.crv !== 'P-256' || typeof parsed.d !== 'string') {
        throw new Error('RIVICQ_ENCLAVE_PRIVATE_JWK must be a P-256 EC private JWK.');
      }
      const signingPrivateKey = signingRaw.startsWith('0x') ? signingRaw : `0x${signingRaw}`;
      const signingPublicKey = getPublicKeyHex(parsePrivateKeyHex(signingPrivateKey));
      const enclaveId =
        'enclave_' +
        sha256Hex(canonicalJson({ x: parsed.x, y: parsed.y, signer: signingPublicKey })).slice(0, 16);
      cached = {
        keyPair: {
          publicKeyJwk: { kty: 'EC', crv: 'P-256', x: parsed.x, y: parsed.y, ext: true, key_ops: [] },
          privateKeyJwk: parsed,
        },
        signingPrivateKey,
        signingPublicKey,
        enclaveId,
        mode: 'configured',
        warning: 'Operator-configured enclave keys. Confidentiality depends on key custody outside this process.',
      };
      return cached;
    } catch (error) {
      // Fail safely to the demo enclave but keep the reason out of responses.
      const message = error instanceof Error ? error.message : 'invalid configuration';
      cached = {
        ...getDemoConfidentialEnclave(),
        warning: `Enclave environment configuration was rejected (${message}); the public demo enclave is in use.`,
      };
      return cached;
    }
  }
  cached = getDemoConfidentialEnclave();
  return cached;
}

export function enclaveMode(): 'demo' | 'configured' {
  return getEnclaveRuntime().mode;
}
