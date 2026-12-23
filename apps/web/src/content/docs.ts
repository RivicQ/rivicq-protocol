export interface DocMeta {
  slug: string;
  title: string;
  description: string;
  category: 'Overview' | 'Protocol' | 'Security' | 'Developers' | 'Operations' | 'Release';
}

export const docCategories = ['Overview', 'Protocol', 'Security', 'Developers', 'Operations', 'Release'] as const;

export const docs: DocMeta[] = [
  {
    slug: 'PRODUCT_OVERVIEW',
    title: 'Product overview',
    description: 'What RivicQ Protocol is, who it is for, what works today and what is explicitly out of scope.',
    category: 'Overview',
  },
  {
    slug: 'REPOSITORY_STRUCTURE',
    title: 'Repository structure & frontend/backend split',
    description: 'Where the frontend, backend API, protocol core, enterprise control plane, scripts, deployment assets and legacy quarantine live, plus boundaries and change map.',
    category: 'Overview',
  },
  {
    slug: 'ZKP_CORE_IDEA',
    title: 'Zero-knowledge, explained simply',
    description: 'The commit–challenge–respond idea in plain language, with the real Schnorr, range, Merkle and passport mappings.',
    category: 'Overview',
  },
  {
    slug: 'PROTOCOL_ARCHITECTURE',
    title: 'Protocol architecture',
    description: 'System layers, witness boundary, generation and verification paths, deployment topology.',
    category: 'Protocol',
  },
  {
    slug: 'STANDARDS_INTEGRATION',
    title: 'Standards & Web3 integration',
    description: 'DID support, eIDAS QTSP connector, BSI TR-02102 mapping, read-only TON/Notcoin checks and Cloudflare deployment.',
    category: 'Protocol',
  },
  {
    slug: 'INTEGRATIONS',
    title: 'Integrations overview',
    description: 'Existing, config-gated, wired, planned and explicitly absent integrations across identity, Web3, confidential compute, infrastructure and delivery.',
    category: 'Protocol',
  },
  {
    slug: 'SECURITY_HARDENING_ANALYSIS',
    title: 'Security hardening & cloud deployment',
    description: 'OpenShift/Red Hat, Keycloak, Valkey, Vault, cosign, Cloudflare controls, verification evidence and residual risks.',
    category: 'Security',
  },
  {
    slug: 'PROOF_LIFECYCLE',
    title: 'Proof lifecycle',
    description: 'Statement selection, witness handling, artifact assembly, verification and tamper rejection, step by step.',
    category: 'Protocol',
  },
  {
    slug: 'SECURITY_MODEL',
    title: 'Security model',
    description: 'Trust boundaries, cryptographic assumptions, issuer trust, privacy properties and non-goals.',
    category: 'Security',
  },
  {
    slug: 'THREAT_MODEL',
    title: 'Threat model',
    description: 'Adversaries, assets, attack surfaces, mitigations and accepted residual risks for v0.2.0-pilot.1.',
    category: 'Security',
  },
  {
    slug: 'SECURITY_REVIEW',
    title: 'Internal security review',
    description: 'Internal review scope, methodology, findings, fixes and remaining open items. Not a third-party audit.',
    category: 'Security',
  },
  {
    slug: 'KNOWN_LIMITATIONS',
    title: 'Known limitations',
    description: 'The honest list: missing audit, no post-quantum security, demo issuer, JS timing, partial auth, no revocation.',
    category: 'Security',
  },
  {
    slug: 'PROTOCOL_AUDIT',
    title: 'Protocol audit',
    description: 'Audit of the repository as received: legacy prototype findings, provenance of claims and remediation decisions.',
    category: 'Security',
  },
  {
    slug: 'FEATURE_IMPLEMENTATION_MATRIX',
    title: 'Feature implementation matrix',
    description: 'Every claimed capability mapped to code, API, tests and status: implemented, experimental, planned or legacy.',
    category: 'Protocol',
  },
  {
    slug: 'PRIVACY_PASSPORT',
    title: 'Privacy passport',
    description: 'Leveled passport model: issuer attestations, selective disclosure, issuer-bound range predicates, quorum and sealed-claims references.',
    category: 'Protocol',
  },
  {
    slug: 'ARCIUM_CONFIDENTIAL_COMPUTE',
    title: 'Confidential compute (research)',
    description: 'Arcium-style research simulation: sealed envelopes, confidential predicate evaluation, execution receipts, threshold shares and limits.',
    category: 'Protocol',
  },
  {
    slug: 'API_REFERENCE',
    title: 'API reference',
    description: 'Versioned HTTP surface, request/response schemas, headers, errors and rate-limit behaviour.',
    category: 'Developers',
  },
  {
    slug: 'SDK_GUIDE',
    title: 'SDK guide',
    description: 'TypeScript SDK installation, client construction, methods, error handling and integration patterns.',
    category: 'Developers',
  },
  {
    slug: 'DEMO_GUIDE',
    title: 'Demo guide',
    description: 'Guided walkthrough of all product flows, including what each demo proves and does not prove.',
    category: 'Developers',
  },
  {
    slug: 'PROTOCOL_DEPLOYMENT',
    title: 'Deployment guide',
    description: 'Build, containerisation, environment configuration, hosting, rate limiting and isolation from other RivicQ products.',
    category: 'Operations',
  },
  {
    slug: 'GO_LIVE_CHECKLIST',
    title: 'Go-live checklist',
    description: 'What must be true before any production exposure, with current status and blocking items.',
    category: 'Operations',
  },
  {
    slug: 'ENTERPRISE_PLATFORM',
    title: 'Enterprise platform',
    description: 'Commercial control plane, API and console: architecture, organisations, RBAC, issuers, policies, selective disclosure, verification, audit and quotas.',
    category: 'Overview',
  },
  {
    slug: 'ENTERPRISE_PRICING',
    title: 'Enterprise pricing & packaging',
    description: 'Proposed editions, pilot terms, usage allowances, add-ons, licensing and unit-economics assumptions. Not an offer.',
    category: 'Overview',
  },
  {
    slug: 'ENTERPRISE_SECURITY',
    title: 'Enterprise security & threat model',
    description: 'Assets, trust boundaries, STRIDE threats, implemented controls, verification evidence, gaps and audit-readiness plan.',
    category: 'Security',
  },
  {
    slug: 'ENTERPRISE_DEPLOYMENT',
    title: 'Enterprise deployment & operations',
    description: 'Self-hosted Node and Cloudflare Workers/D1 configuration, secrets, backup, monitoring, approval gates and rollback.',
    category: 'Operations',
  },
  {
    slug: 'PRODUCT_ROADMAP',
    title: 'Product roadmap',
    description: 'Sequenced plan: audit, production hardening, accounts, Groth16, revocation and post-quantum migration research.',
    category: 'Release',
  },
  {
    slug: 'RELEASE_NOTES',
    title: 'Release notes',
    description: 'v0.2.0-pilot.1 controlled pilot contents, changes, known issues and legacy version history.',
    category: 'Release',
  },
];

export function findDoc(slug: string): DocMeta | undefined {
  const normalized = slug.toUpperCase();
  return docs.find((doc) => doc.slug === normalized);
}

export function docNeighbours(slug: string): { previous?: DocMeta; next?: DocMeta } {
  const index = docs.findIndex((doc) => doc.slug === slug.toUpperCase());
  if (index < 0) return {};
  return { previous: docs[index - 1], next: docs[index + 1] };
}
