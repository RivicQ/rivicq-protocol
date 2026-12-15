import {
  PASSPORT_LEVEL_POLICIES,
  PASSPORT_PRESENTATION_ALGORITHM,
  PASSPORT_PRESENTATION_VERSION,
  type PassportLevel,
  type PassportPredicateRequest,
  type PrivacyPassportPresentation,
} from '@rivicq/protocol-core';

export type PreflightStatus = 'pass' | 'fail';

export interface PreflightCheck {
  id: string;
  label: string;
  status: PreflightStatus;
  detail: string;
}

export interface PreflightInput {
  presentation: PrivacyPassportPresentation | unknown;
  nonce: string;
  requiredLevel: PassportLevel;
  requiredPredicates?: PassportPredicateRequest[];
}

/**
 * Cheap structural checks a verifier can run before invoking cryptography.
 * Passing every preflight check does NOT mean the presentation is valid; the
 * signature, Merkle, range-proof and holder-possession checks still run inside
 * the protocol verifier and remain the authoritative verdict.
 */
export function preflightPassportPresentation(input: PreflightInput): PreflightCheck[] {
  const checks: PreflightCheck[] = [];
  const candidate = input.presentation as Partial<PrivacyPassportPresentation> | null | undefined;
  const passport = candidate?.passport;

  const envelopeOk =
    !!candidate &&
    candidate.algorithm === PASSPORT_PRESENTATION_ALGORITHM &&
    candidate.version === PASSPORT_PRESENTATION_VERSION;
  checks.push({
    id: 'envelope',
    label: 'Presentation envelope',
    status: envelopeOk ? 'pass' : 'fail',
    detail: envelopeOk
      ? `${PASSPORT_PRESENTATION_ALGORITHM} · v${PASSPORT_PRESENTATION_VERSION}`
      : 'Missing or unsupported algorithm/version.',
  });

  const nonceOk = typeof candidate?.nonce === 'string' && candidate.nonce.length > 0 && candidate.nonce === input.nonce;
  checks.push({
    id: 'nonce',
    label: 'Verifier challenge binding',
    status: nonceOk ? 'pass' : 'fail',
    detail: nonceOk ? 'Presentation nonce matches this verification request.' : 'Presentation was created for a different verifier nonce.',
  });

  const claimNames = new Set(Array.isArray(passport?.claimNames) ? passport.claimNames : []);
  const disclosed = Array.isArray(candidate?.disclosed) ? candidate.disclosed : [];
  const disclosedNames = disclosed.map((entry) => entry.name);
  const disclosureOk =
    Array.isArray(candidate?.disclosed) &&
    disclosed.every((entry) => claimNames.has(entry.name)) &&
    new Set(disclosedNames).size === disclosedNames.length;
  checks.push({
    id: 'disclosure',
    label: 'Selective disclosure subset',
    status: disclosureOk ? 'pass' : 'fail',
    detail: disclosureOk
      ? `${disclosed.length} disclosed attribute${disclosed.length === 1 ? '' : 's'}; values must still match the attested Merkle root.`
      : 'A disclosed attribute is malformed, duplicated or absent from the passport claim list.',
  });

  const policy = PASSPORT_LEVEL_POLICIES[input.requiredLevel];
  const claimedLevel = typeof passport?.level === 'number' ? (passport.level as PassportLevel) : -1;
  const attestations = Array.isArray(passport?.attestations) ? passport.attestations : [];
  const levelOk =
    claimedLevel >= input.requiredLevel &&
    attestations.length >= policy.minAttestations &&
    (policy.confidentialRequired ? passport?.confidential !== undefined : true);
  checks.push({
    id: 'policy',
    label: `Level ${input.requiredLevel} policy floor`,
    status: levelOk ? 'pass' : 'fail',
    detail: levelOk
      ? `Claimed L${claimedLevel}; ${attestations.length} attestation${attestations.length === 1 ? '' : 's'} presented (policy minimum ${policy.minAttestations}).`
      : `Expected at least L${input.requiredLevel} with ${policy.minAttestations} attestation(s)${policy.confidentialRequired ? ' and a sealed-claims reference' : ''}.`,
  });

  const predicates = Array.isArray(candidate?.predicates) ? candidate.predicates : [];
  const distinctClaims = new Set(predicates.map((entry) => entry.claim));
  const policyPredicatesOk =
    predicates.length >= policy.minPredicateProofs && distinctClaims.size >= policy.minDistinctPredicateClaims;
  const requiredPredicates = input.requiredPredicates ?? [];
  const missingRequired = requiredPredicates.filter(
    (required) =>
      !predicates.some(
        (entry) =>
          entry.claim === required.claim &&
          entry.operator === required.operator &&
          entry.threshold === String(required.threshold),
      ),
  );
  const predicatesOk = policyPredicatesOk && missingRequired.length === 0;
  checks.push({
    id: 'predicates',
    label: 'Required range statements',
    status: predicatesOk ? 'pass' : 'fail',
    detail: predicatesOk
      ? predicates.length === 0
        ? 'No range predicate required at this level.'
        : `${predicates.length} range proof${predicates.length === 1 ? '' : 's'} covers the required statement set; proof soundness is checked by the verifier.`
      : missingRequired.length > 0
        ? `Missing or mismatched required statement: ${missingRequired.map((item) => `${item.claim} ${item.operator} ${item.threshold}`).join(', ')}.`
        : `Policy requires at least ${policy.minPredicateProofs} predicate proof(s) over ${policy.minDistinctPredicateClaims} distinct claim(s).`,
  });

  return checks;
}
