import { fail } from './errors';

export const BSI_PROFILE = 'BSI TR-02102-1 algorithm guidance mapping';
export const BSI_DISCLAIMER =
  'This is a policy mapping for algorithm selection, not a BSI certification, approval or compliance assessment. BSI guidance is updated periodically; verify against the current official document.';

export type BsiStatus = 'recommended' | 'acceptable' | 'warning' | 'forbidden' | 'unknown';

export interface AlgorithmInput {
  algorithm: string;
  keyBits?: number;
  mode?: string;
}

export interface BsiFinding {
  algorithm: string;
  status: BsiStatus;
  reason: string;
}

export interface BsiCheckResult {
  profile: string;
  compliant: boolean;
  findings: BsiFinding[];
  disclaimer: string;
}

function normalized(algorithm: string): string {
  return algorithm.trim().toLowerCase().replace(/[_\s]+/g, '-');
}

function finding(algorithm: string, status: BsiStatus, reason: string): BsiFinding {
  return { algorithm, status, reason };
}

export function checkAlgorithm(algorithm: string, keyBits?: number): BsiFinding {
  if (typeof algorithm !== 'string' || algorithm.trim().length === 0) {
    fail('INVALID_INPUT', 'Algorithm names must be non-empty strings.');
  }
  const name = normalized(algorithm);

  if (name === 'md5' || name === 'sha-1' || name === 'sha1') {
    return finding(algorithm, 'forbidden', 'Collision-broken or deprecated hash; do not use for security decisions.');
  }
  if (name === 'des' || name === '3des' || name === 'rc4') {
    return finding(algorithm, 'forbidden', 'Legacy cipher with insufficient security margin.');
  }
  if (name === 'aes' || name === 'aes-gcm' || name === 'aes-256-gcm' || name === 'aes-128-gcm') {
    if (keyBits !== undefined && keyBits < 128) {
      return finding(algorithm, 'forbidden', 'AES keys must be at least 128 bits.');
    }
    if (keyBits === 256 || name.includes('256')) {
      return finding(algorithm, 'recommended', 'AES-256 with an authenticated mode is the preferred symmetric choice.');
    }
    return finding(algorithm, 'acceptable', 'AES-128 is acceptable; AES-256 is preferred for long-term confidentiality.');
  }
  if (name === 'sha-256' || name === 'sha-384' || name === 'sha-512' || name === 'sha3-256' || name === 'sha3-384' || name === 'sha3-512') {
    return finding(algorithm, 'recommended', 'Modern hash from the SHA-2/SHA-3 families.');
  }
  if (name === 'hmac-sha-256' || name === 'hmac-sha-384' || name === 'hmac-sha-512') {
    return finding(algorithm, 'recommended', 'HMAC with a modern hash is acceptable for message authentication.');
  }
  if (name === 'rsa' || name === 'rsa-oaep' || name === 'rsa-pss' || name === 'rsa-pkcs1') {
    if (keyBits === undefined) {
      return finding(algorithm, 'warning', 'RSA key size not supplied; BSI guidance expects at least 3000 bits for long-term use.');
    }
    if (keyBits < 2000) return finding(algorithm, 'forbidden', 'RSA keys below 2000 bits are not acceptable.');
    if (keyBits < 3000) {
      return finding(algorithm, 'warning', 'RSA keys below 3000 bits fall short of BSI long-term guidance. Prefer 3000+ bits or a modern alternative.');
    }
    return finding(algorithm, 'acceptable', 'RSA at 3000+ bits meets the mapped key-size guidance.');
  }
  if (name === 'ecdsa' || name === 'ecdh' || name === 'ecdsa-p256' || name === 'ecdh-p256' || name === 'p-256' || name === 'prime256v1') {
    return finding(algorithm, 'acceptable', 'P-256 is acceptable for interoperability; P-384 provides a larger margin.');
  }
  if (name === 'p-384' || name === 'ecdsa-p384' || name === 'ecdh-p384') {
    return finding(algorithm, 'recommended', 'P-384 provides a larger security margin than P-256.');
  }
  if (name.includes('secp256k1')) {
    return finding(
      algorithm,
      'warning',
      'secp256k1 is used by this protocol for Web3 interoperability but is not a BSI-preferred curve. Pair it with independent review and migration planning.',
    );
  }
  if (name === 'ed25519' || name === 'eddsa') {
    return finding(algorithm, 'acceptable', 'Ed25519 is acceptable where the deployment profile permits modern Edwards curves.');
  }
  if (name === 'ml-kem' || name === 'ml-kem-768' || name === 'ml-dsa' || name === 'ml-dsa-65' || name === 'slh-dsa') {
    return finding(algorithm, 'acceptable', 'NIST post-quantum standards are candidates for migration; validate library maturity and hybrid composition for your profile.');
  }
  return finding(algorithm, 'unknown', 'No mapping exists in this policy table. Review against the current BSI TR-02102-1 document.');
}

export function checkBsiPolicy(algorithms: AlgorithmInput[]): BsiCheckResult {
  if (!Array.isArray(algorithms) || algorithms.length === 0 || algorithms.length > 64) {
    fail('INVALID_INPUT', 'Provide between 1 and 64 algorithms.');
  }
  const findings = algorithms.map((entry) => {
    if (!entry || typeof entry !== 'object') fail('INVALID_INPUT', 'Each algorithm entry must be an object.');
    if (entry.keyBits !== undefined && (!Number.isInteger(entry.keyBits) || entry.keyBits <= 0 || entry.keyBits > 1_000_000)) {
      fail('INVALID_INPUT', 'keyBits must be a positive integer.');
    }
    return checkAlgorithm(entry.algorithm, entry.keyBits);
  });
  const compliant = findings.every((entry) => entry.status !== 'forbidden' && entry.status !== 'unknown');
  return {
    profile: BSI_PROFILE,
    compliant,
    findings,
    disclaimer: BSI_DISCLAIMER,
  };
}
