export interface UseCase {
  id: string;
  title: string;
  audience: string;
  problem: string;
  workflow: string[];
  revealed: string;
  withheld: string;
  mechanism: string;
  status: 'PASS' | 'PARTIAL' | 'PLANNED';
  statusNote: string;
  href: string;
  cta: string;
}

export const useCases: UseCase[] = [
  {
    id: 'age',
    title: 'Age-restricted access',
    audience: 'Consumer apps, venues, regulated content',
    problem: 'Prove an eligibility threshold without collecting a date of birth or exact age.',
    workflow: [
      'Choose Age-restricted access in Privacy Passport.',
      'Issue an L2 demo passport with an age claim.',
      'Disclose country only and set age ≥ 18.',
      'Create a nonce-bound presentation and verify locally and via API.',
    ],
    revealed: 'Country and a proven boolean threshold result.',
    withheld: 'Exact age, full name and all unselected claims.',
    mechanism: 'Issuer-bound Pedersen commitment + CDS94 range proof bound to verifier nonce.',
    status: 'PASS',
    statusNote: 'Core proof, API verifier and UI workflow are implemented and tested with synthetic data. Demo issuer only.',
    href: '/passport',
    cta: 'Open Privacy Passport',
  },
  {
    id: 'membership',
    title: 'Community & membership access',
    audience: 'DAOs, member networks, gated services',
    problem: 'Gate access by tier and jurisdiction while avoiding a member directory leak.',
    workflow: [
      'Issue a Community membership credential in Credential Manager.',
      'Open Selective Disclosure and switch to the Membership check preset.',
      'Preview that only country and membershipTier are sent.',
      'Verify locally and through the API; tamper to confirm rejection.',
    ],
    revealed: 'Only selected claims such as country and membershipTier.',
    withheld: 'Full name, member ID, join year and Merkle vault.',
    mechanism: 'Signed attributes root + Merkle disclosure openings + nonce-bound Schnorr holder proof.',
    status: 'PASS',
    statusNote: 'Implemented end-to-end in the browser session. Credential is a demo credential with a public issuer key.',
    href: '/disclosure',
    cta: 'Open Selective Disclosure',
  },
  {
    id: 'professional',
    title: 'Professional certification checks',
    audience: 'Employers, marketplaces, vendor onboarding',
    problem: 'Check certification, specialty and active status without receiving identity documents.',
    workflow: [
      'Choose the Professional certification template.',
      'Issue a demo credential to the in-memory wallet.',
      'Present only certification, specialty and status.',
      'Verify and inspect what the verifier received.',
    ],
    revealed: 'Certification, specialty and status.',
    withheld: 'Full name, certification ID and vault openings.',
    mechanism: 'Selective disclosure credential presentation with trusted issuer allowlist.',
    status: 'PARTIAL',
    statusNote: 'Disclosure workflow works; production issuer onboarding, revocation and background checks are not implemented.',
    href: '/credentials',
    cta: 'Open Credential Manager',
  },
  {
    id: 'supplier',
    title: 'Supplier eligibility & procurement',
    audience: 'Enterprises, procurement portals, consortiums',
    problem: 'Check tier, jurisdiction and insurance coverage while protecting commercial identifiers.',
    workflow: [
      'Choose the Supplier eligibility template and review claims.',
      'Issue the demo credential and open Selective Disclosure.',
      'Select supplierTier, country and insuranceLimitK only.',
      'Verify the nonce-bound presentation and inspect the public JSON.',
    ],
    revealed: 'Supplier tier, country and insurance limit.',
    withheld: 'Company name, registration number and witness material.',
    mechanism: 'Selective disclosure now; Privacy Passport L2/L3 supports threshold proofs for numeric claims.',
    status: 'PARTIAL',
    statusNote: 'Demo credential flow works; real registry integration, sanctions checks and revocation remain planned.',
    href: '/credentials',
    cta: 'Open Supplier template',
  },
  {
    id: 'premium',
    title: 'Premium eligibility with confidential claims',
    audience: 'Financial services, enterprise pilots',
    problem: 'Combine age and income thresholds with multiple attestations and a sealed claims reference.',
    workflow: [
      'Choose Premium eligibility (L3) in Privacy Passport.',
      'Issue with two demo issuer attestations and a sealed reference.',
      'Prove age ≥ 18 and incomeK ≥ 50 while disclosing only country and tier.',
      'Verify locally and via API and inspect the sealed-claims result.',
    ],
    revealed: 'Selected claims plus satisfied predicate results; no raw age or income.',
    withheld: 'Raw income, age and private predicate witnesses.',
    mechanism: 'Multi-issuer quorum, two range proofs and a local enclave sealed-envelope simulation.',
    status: 'PARTIAL',
    statusNote: 'Cryptography and UI pass with demo issuers and local simulation. This is not Arcium network execution or HSM-backed confidentiality.',
    href: '/passport',
    cta: 'Open Privacy Passport',
  },
  {
    id: 'standards',
    title: 'Standards-aligned trust & eIDAS/BSI checks',
    audience: 'Compliance teams, EU integrators',
    problem: 'Explore BSI TR-03110-style and eIDAS-shaped validation without claiming certification.',
    workflow: [
      'Open Standards & Web3 and select a standards check.',
      'Run the BSI symbolic guard or eIDAS-shaped validator.',
      'Inspect known limitations and conformance gaps.',
      'Review the Standards Integration document before any external claim.',
    ],
    revealed: 'Validation output and documented gaps.',
    withheld: 'No certification, accreditation or real eID is asserted.',
    mechanism: 'Deterministic validation helpers with explicit limitations; not a certified eIDAS/BSI implementation.',
    status: 'PARTIAL',
    statusNote: 'Helper endpoints and docs are implemented; certification and production interoperability are not tested.',
    href: '/standards',
    cta: 'Open Standards & Web3',
  },
  {
    id: 'web3',
    title: 'Pseudonymous Web3 sessions & TON lookup',
    audience: 'Wallet apps, TON developers, privacy advocates',
    problem: 'Experiment with pseudonymous credentials and public chain-account lookup without identity linkage.',
    workflow: [
      'Use the Pseudonymous session scenario at Privacy Passport L0.',
      'Inspect the holder-bound DID and self-asserted disclosure.',
      'Use the read-only TON account lookup in Standards & Web3.',
      'Review the privacy and deployment boundaries in the docs.',
    ],
    revealed: 'Holder DID and explicitly disclosed self-asserted claims.',
    withheld: 'No issuer attestation at L0; no private keys or off-chain identity are collected.',
    mechanism: 'Holder-bound DID + Schnorr possession + read-only public TON lookup.',
    status: 'PARTIAL',
    statusNote: 'Demonstration mechanics work; production wallet connectivity, revocation and chain-indexer guarantees are not implemented.',
    href: '/standards',
    cta: 'Open Standards & Web3',
  },
];
