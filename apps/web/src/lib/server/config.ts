import { DEMO_ISSUER, getDemoPassportIssuers } from '@rivicq/protocol-core';

/**
 * Issuer keys accepted by this deployment's credential verifier. The default
 * entry is the public demo issuer. Production issuers must be configured
 * explicitly; there is no issuer discovery.
 */
export function trustedIssuerKeys(): string[] {
  const configured = (process.env.RIVICQ_TRUSTED_ISSUER_KEYS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  return configured.length > 0 ? configured : [DEMO_ISSUER.publicKey];
}

export const TRUSTED_ISSUER_SOURCE = (process.env.RIVICQ_TRUSTED_ISSUER_KEYS?.trim().length ?? 0) > 0
  ? 'environment'
  : 'demo-default';

/**
 * Issuers accepted by the privacy-passport verifier. The default set contains
 * both public demo issuers so that level-3 quorum presentations are verifiable
 * out of the box.
 */
export function trustedPassportIssuerKeys(): string[] {
  const configured = (process.env.RIVICQ_TRUSTED_ISSUER_KEYS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  return configured.length > 0
    ? configured
    : getDemoPassportIssuers().map((issuer) => issuer.publicKey);
}

export const TRUSTED_PASSPORT_ISSUER_SOURCE =
  (process.env.RIVICQ_TRUSTED_ISSUER_KEYS?.trim().length ?? 0) > 0 ? 'environment' : 'demo-default';
