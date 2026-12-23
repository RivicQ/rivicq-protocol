import { ROLE_PERMISSIONS, isRole } from './rbac';
import { ENTERPRISE_VERSION } from './types';
import type {
  ApiKeyRecord,
  CredentialRecord,
  EntityStatus,
  IssuerKey,
  KmsProvider,
  Organization,
  TrustPolicy,
  User,
  Verifier,
} from './types';

export const COMPLIANCE_FRAMEWORK_IDS = ['NIST-CSF', 'DORA', 'NIS2', 'GDPR', 'SOC2', 'ISO-27001'] as const;

export type ComplianceFrameworkId = (typeof COMPLIANCE_FRAMEWORK_IDS)[number];

export interface ComplianceFramework {
  id: ComplianceFrameworkId;
  name: string;
  description: string;
}

export const COMPLIANCE_FRAMEWORKS: readonly ComplianceFramework[] = [
  {
    id: 'NIST-CSF',
    name: 'NIST Cybersecurity Framework 2.0',
    description: 'Outcome-based cybersecurity risk management framework (Govern, Identify, Protect, Detect, Respond, Recover).',
  },
  {
    id: 'DORA',
    name: 'EU Digital Operational Resilience Act (DORA)',
    description: 'ICT risk management and operational resilience obligations for in-scope EU financial entities.',
  },
  {
    id: 'NIS2',
    name: 'EU NIS2 Directive',
    description: 'Cybersecurity risk-management and reporting measures for essential and important entities.',
  },
  {
    id: 'GDPR',
    name: 'EU General Data Protection Regulation (GDPR)',
    description: 'Data protection principles, data protection by design/default, and security of processing.',
  },
  {
    id: 'SOC2',
    name: 'AICPA Trust Services Criteria (SOC 2)',
    description: 'Trust Services Criteria for security, availability, processing integrity, confidentiality and privacy.',
  },
  {
    id: 'ISO-27001',
    name: 'ISO/IEC 27001:2022',
    description: 'Information security management system requirements and Annex A control themes.',
  },
];

export const COMPLIANCE_DISCLAIMER =
  'Self-assessed compliance report generated from stored organisation configuration, entity records and audit events at generation time. It is not an independent audit, certification, legal opinion or guarantee of regulatory compliance. Framework references are indicative mappings, not clause-level legal advice.';

export const COMPLIANCE_LIMITATIONS = [
  'This report is an automated self-assessment; no independent security audit, penetration test or certification exists.',
  'Framework references are indicative control mappings and do not establish legal applicability or clause-by-clause conformity.',
  'Implemented controls cover software-sealed issuer keys without an external KMS/HSM, password-only authentication without MFA/SSO, and an append-only audit log without hash chaining, WORM storage or SIEM export.',
  'Verification statistics are counts of audited outcomes since organisation creation; they do not prove the correctness of every verification or the truth of issuer attestations.',
  'Verifiers still learn disclosed attribute names, the selected policy and issuer identifiers, and status-list metadata. Selective disclosure is not a claim of unlinkability or anonymity.',
];

export type ComplianceControlStatus = 'met' | 'partial' | 'not_met' | 'not_applicable';

export interface ComplianceFrameworkReference {
  framework: ComplianceFrameworkId;
  reference: string;
}

export interface ComplianceSnapshot {
  organization: Pick<Organization, 'id' | 'name' | 'slug' | 'plan'>;
  generatedAt: string;
  statusListDefaultBits: number;
  persistence: 'sqlite' | 'd1' | 'unknown';
  members: Array<Pick<User, 'role' | 'status'>>;
  issuers: Array<{
    status: EntityStatus;
    kmsProvider: KmsProvider;
    keys: Array<Pick<IssuerKey, 'status' | 'algorithm' | 'managed'>>;
    hasStatusList: boolean;
    statusListBits: number | null;
  }>;
  policies: Array<Pick<TrustPolicy, 'status'>>;
  verifiers: Array<{ status: Verifier['status']; policyStatus: TrustPolicy['status'] | null }>;
  credentials: Array<Pick<CredentialRecord, 'status'>>;
  apiKeys: Array<Pick<ApiKeyRecord, 'role' | 'scopes' | 'status' | 'expiresAt'>>;
  audit: {
    totalEvents: number;
    byAction: Record<string, { success: number; denied: number; failure: number }>;
  };
  verificationOutcomes: Array<{ outcome: 'success' | 'denied' | 'failure'; reason: string; count: number }>;
}

export interface ComplianceControlResult {
  id: string;
  domain: string;
  title: string;
  objective: string;
  status: ComplianceControlStatus;
  evidence: Record<string, string | number | boolean>;
  gaps: string[];
  frameworks: ComplianceFrameworkReference[];
}

export interface ComplianceVerificationSummary {
  accepted: number;
  rejected: number;
  total: number;
  rejectedByReason: Record<string, number>;
  replayRejected: number;
  nonceMismatch: number;
}

export interface ComplianceReport {
  generatedAt: string;
  assurance: 'self-assessment';
  version: string;
  disclaimer: string;
  organization: { id: string; name: string; slug: string; plan: Organization['plan'] };
  scope: { frameworks: ComplianceFrameworkId[] };
  summary: {
    controls: number;
    met: number;
    partial: number;
    notMet: number;
    notApplicable: number;
    overall: 'met' | 'partial' | 'gaps_identified' | 'not_applicable';
  };
  frameworks: Array<{
    id: ComplianceFrameworkId;
    name: string;
    description: string;
    totals: { controls: number; met: number; partial: number; not_met: number; not_applicable: number };
    controlIds: string[];
  }>;
  controls: ComplianceControlResult[];
  verification: ComplianceVerificationSummary;
  inventory: {
    activeMembers: number;
    activeOwners: number;
    activeIssuers: number;
    activeIssuerKeys: number;
    publishedPolicies: number;
    activeVerifiers: number;
    activeCredentials: number;
    revokedCredentials: number;
    activeApiKeys: number;
    auditEvents: number;
    persistence: 'sqlite' | 'd1' | 'unknown';
  };
  limitations: string[];
}

export class ComplianceFrameworkError extends Error {
  readonly code = 'UNKNOWN_FRAMEWORK';
  readonly details: { framework: string; supported: readonly string[] };
  constructor(framework: string) {
    super(`Unknown compliance framework "${framework}". Supported frameworks: ${COMPLIANCE_FRAMEWORK_IDS.join(', ')}.`);
    this.name = 'ComplianceFrameworkError';
    this.details = { framework, supported: COMPLIANCE_FRAMEWORK_IDS };
  }
}

export function isComplianceFramework(value: string): value is ComplianceFrameworkId {
  return (COMPLIANCE_FRAMEWORK_IDS as readonly string[]).includes(value);
}

export function normalizeComplianceFrameworks(input: readonly string[] | undefined): ComplianceFrameworkId[] {
  if (!input || input.length === 0) return [...COMPLIANCE_FRAMEWORK_IDS];
  const selected = new Set<ComplianceFrameworkId>();
  for (const raw of input) {
    let value = raw.trim();
    if (!value) continue;
    if (value === 'ISO27001' || value === 'ISO/IEC 27001') value = 'ISO-27001';
    if (value === 'NIST-CSF-2.0') value = 'NIST-CSF';
    if (value === 'AICPA-SOC2') value = 'SOC2';
    if (value === 'NIS2-DIRECTIVE') value = 'NIS2';
    const upper = value.toUpperCase();
    const canonical = COMPLIANCE_FRAMEWORK_IDS.find((id) => id.toUpperCase() === upper);
    if (!canonical) throw new ComplianceFrameworkError(raw);
    selected.add(canonical);
  }
  if (selected.size === 0) return [...COMPLIANCE_FRAMEWORK_IDS];
  return COMPLIANCE_FRAMEWORK_IDS.filter((id) => selected.has(id));
}

interface EvaluationInput {
  status: ComplianceControlStatus;
  evidence: Record<string, string | number | boolean>;
  gaps: string[];
}

interface ControlDefinition {
  id: string;
  domain: string;
  title: string;
  objective: string;
  frameworks: ComplianceFrameworkReference[];
  evaluate: (snapshot: ComplianceSnapshot) => EvaluationInput;
}

function actionCount(snapshot: ComplianceSnapshot, action: string): number {
  const bucket = snapshot.audit.byAction[action];
  if (!bucket) return 0;
  return bucket.success + bucket.denied + bucket.failure;
}

function roleBreakdown(members: ComplianceSnapshot['members']): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const member of members) {
    if (member.status !== 'active') continue;
    counts[member.role] = (counts[member.role] ?? 0) + 1;
  }
  return counts;
}

function roleSummary(counts: Record<string, number>): string {
  const entries = Object.entries(counts).sort(([a], [b]) => a.localeCompare(b));
  return entries.length > 0 ? entries.map(([role, count]) => `${role}:${count}`).join(', ') : 'none';
}

function summarizeVerification(snapshot: ComplianceSnapshot): ComplianceVerificationSummary {
  let accepted = 0;
  let rejected = 0;
  const rejectedByReason: Record<string, number> = {};
  for (const item of snapshot.verificationOutcomes) {
    if (item.outcome === 'success') accepted += item.count;
    else {
      rejected += item.count;
      rejectedByReason[item.reason] = (rejectedByReason[item.reason] ?? 0) + item.count;
    }
  }
  return {
    accepted,
    rejected,
    total: accepted + rejected,
    rejectedByReason,
    replayRejected: actionCount(snapshot, 'verification.replay_rejected'),
    nonceMismatch: actionCount(snapshot, 'verification.nonce_mismatch'),
  };
}

const CONTROL_DEFINITIONS: ControlDefinition[] = [
  {
    id: 'GOV-01',
    domain: 'Governance',
    title: 'Organisation ownership and administrative accountability',
    objective: 'At least one active owner remains assigned, and the service prevents removal or demotion of the last active owner.',
    frameworks: [
      { framework: 'NIST-CSF', reference: 'GV.RR-02' },
      { framework: 'DORA', reference: 'Art. 5, Art. 9' },
      { framework: 'NIS2', reference: 'Art. 21(2)(i)' },
      { framework: 'SOC2', reference: 'CC6.3' },
      { framework: 'ISO-27001', reference: 'A.5.15, A.8.2' },
    ],
    evaluate: (snapshot) => {
      const roles = roleBreakdown(snapshot.members);
      const activeOwners = roles.owner ?? 0;
      const activeMembers = Object.values(roles).reduce((sum, count) => sum + count, 0);
      return {
        status: activeOwners >= 1 ? 'met' : 'not_met',
        evidence: {
          activeOwners,
          activeMembers,
          activeRoles: roleSummary(roles),
          lastOwnerGuard: true,
        },
        gaps: activeOwners >= 1 ? [] : ['No active owner remains assigned to the organisation.'],
      };
    },
  },
  {
    id: 'ACC-01',
    domain: 'Access control',
    title: 'Least-privilege roles and scoped machine credentials',
    objective: 'Every active API key is bound to a defined role, never exceeds that role with its scopes, and carries an expiry.',
    frameworks: [
      { framework: 'NIST-CSF', reference: 'PR.AA-05' },
      { framework: 'DORA', reference: 'Art. 9' },
      { framework: 'NIS2', reference: 'Art. 21(2)(i)' },
      { framework: 'SOC2', reference: 'CC6.1, CC6.3' },
      { framework: 'ISO-27001', reference: 'A.5.15, A.8.2' },
    ],
    evaluate: (snapshot) => {
      const activeKeys = snapshot.apiKeys.filter((key) => key.status === 'active');
      const invalidKeys = activeKeys.filter((key) => !isRole(key.role) || key.scopes.some((scope) => !(ROLE_PERMISSIONS[key.role] ?? []).includes(scope)));
      const nonExpiring = activeKeys.filter((key) => !key.expiresAt);
      const scoped = activeKeys.filter((key) => key.scopes.length > 0);
      const expiring = activeKeys.filter((key) => Boolean(key.expiresAt));
      const status: ComplianceControlStatus = invalidKeys.length > 0 ? 'not_met' : nonExpiring.length > 0 ? 'partial' : 'met';
      const gaps: string[] = [];
      if (invalidKeys.length > 0) gaps.push(`${invalidKeys.length} active API key(s) carry a role or scope outside the permission matrix.`);
      if (nonExpiring.length > 0) gaps.push(`${nonExpiring.length} active API key(s) have no expiry; rotate or replace them with expiring keys.`);
      return {
        status,
        evidence: {
          activeApiKeys: activeKeys.length,
          scopedApiKeys: scoped.length,
          expiringApiKeys: expiring.length,
          nonExpiringApiKeys: nonExpiring.length,
          invalidApiKeys: invalidKeys.length,
          roleCeilingEnforced: true,
          scopeNarrowingEnforced: true,
        },
        gaps,
      };
    },
  },
  {
    id: 'ACC-02',
    domain: 'Access control',
    title: 'Multi-factor authentication, SSO and account protection',
    objective: 'Authentication uses strong credential protection with phishing-resistant MFA or enterprise SSO, login lockout and account recovery workflows.',
    frameworks: [
      { framework: 'NIST-CSF', reference: 'PR.AA-03' },
      { framework: 'DORA', reference: 'Art. 9' },
      { framework: 'NIS2', reference: 'Art. 21(2)(j)' },
      { framework: 'SOC2', reference: 'CC6.1' },
      { framework: 'ISO-27001', reference: 'A.8.5' },
      { framework: 'GDPR', reference: 'Art. 32(1)(b)' },
    ],
    evaluate: () => ({
      status: 'not_met',
      evidence: {
        passwordHashing: 'PBKDF2-SHA256 (310000 iterations)',
        minimumPasswordLength: 12,
        mfa: false,
        sso: false,
        loginLockout: false,
        passwordReset: false,
        sessionInventory: false,
      },
      gaps: [
        'No MFA/WebAuthn or SSO (OIDC/SAML) is implemented; accounts are password-only.',
        'No per-account login lockout, password reset flow or session inventory/revocation exists in this build.',
      ],
    }),
  },
  {
    id: 'CRY-01',
    domain: 'Cryptography',
    title: 'Hardware-backed custody of issuer signing keys',
    objective: 'Issuer signing keys are generated, stored and used inside an external KMS or HSM with a documented master-key rotation procedure.',
    frameworks: [
      { framework: 'NIST-CSF', reference: 'PR.DS-01' },
      { framework: 'DORA', reference: 'Art. 9' },
      { framework: 'NIS2', reference: 'Art. 21(2)(h)' },
      { framework: 'SOC2', reference: 'CC6.1' },
      { framework: 'ISO-27001', reference: 'A.8.24' },
      { framework: 'GDPR', reference: 'Art. 32(1)(a)' },
    ],
    evaluate: (snapshot) => {
      let softwareActiveKeys = 0;
      let externalActiveKeys = 0;
      for (const issuer of snapshot.issuers) {
        const active = issuer.keys.filter((key) => key.status === 'active').length;
        if (issuer.kmsProvider === 'software') softwareActiveKeys += active;
        else externalActiveKeys += active;
      }
      return {
        status: externalActiveKeys > 0 && softwareActiveKeys === 0 ? 'met' : 'not_met',
        evidence: {
          softwareManagedActiveKeys: softwareActiveKeys,
          externalManagedActiveKeys: externalActiveKeys,
          sealedAtRest: true,
          masterKeyFromEnvironment: true,
          masterKeyRotationTooling: false,
        },
        gaps: [
          'No external KMS/HSM integration: issuer keys are sealed with AES-256-GCM under an environment master key and unsealed in process memory during signing.',
          'No master-key rotation or re-wrap tooling exists; losing the master key makes sealed issuer keys unrecoverable.',
        ],
      };
    },
  },
  {
    id: 'CRY-02',
    domain: 'Cryptography',
    title: 'Issuer key lifecycle and credential revocation state',
    objective: 'Every active issuer has an active signing key and a signed status list used to publish credential revocation.',
    frameworks: [
      { framework: 'NIST-CSF', reference: 'PR.AA-01' },
      { framework: 'DORA', reference: 'Art. 9' },
      { framework: 'NIS2', reference: 'Art. 21(2)(h)' },
      { framework: 'SOC2', reference: 'CC6.1' },
      { framework: 'ISO-27001', reference: 'A.8.24' },
    ],
    evaluate: (snapshot) => {
      const activeIssuers = snapshot.issuers.filter((issuer) => issuer.status === 'active');
      const allKeys = snapshot.issuers.flatMap((issuer) => issuer.keys);
      const activeKeys = allKeys.filter((key) => key.status === 'active');
      const retiredKeys = allKeys.filter((key) => key.status === 'retired');
      const disabledKeys = allKeys.filter((key) => key.status === 'disabled');
      const missingActiveKey = activeIssuers.filter((issuer) => !issuer.keys.some((key) => key.status === 'active'));
      const missingStatusList = activeIssuers.filter((issuer) => !issuer.hasStatusList);
      const statusListSizes = activeIssuers
        .map((issuer) => issuer.statusListBits)
        .filter((bits): bits is number => typeof bits === 'number');
      if (activeIssuers.length === 0) {
        return {
          status: 'not_applicable',
          evidence: {
            activeIssuers: 0,
            disabledIssuers: snapshot.issuers.filter((issuer) => issuer.status === 'disabled').length,
            activeIssuerKeys: activeKeys.length,
            retiredIssuerKeys: retiredKeys.length,
            disabledIssuerKeys: disabledKeys.length,
            issuersWithStatusList: 0,
            statusListBitsMin: 0,
            statusListBitsMax: 0,
          },
          gaps: [],
        };
      }
      const gaps: string[] = [];
      if (missingActiveKey.length > 0) gaps.push(`${missingActiveKey.length} active issuer(s) have no active signing key.`);
      if (missingStatusList.length > 0) gaps.push(`${missingStatusList.length} active issuer(s) have no status list.`);
      return {
        status: missingActiveKey.length === 0 && missingStatusList.length === 0 ? 'met' : 'not_met',
        evidence: {
          activeIssuers: activeIssuers.length,
          disabledIssuers: snapshot.issuers.filter((issuer) => issuer.status === 'disabled').length,
          activeIssuerKeys: activeKeys.length,
          retiredIssuerKeys: retiredKeys.length,
          disabledIssuerKeys: disabledKeys.length,
          issuersWithStatusList: activeIssuers.length - missingStatusList.length,
          statusListBitsMin: statusListSizes.length > 0 ? Math.min(...statusListSizes) : 0,
          statusListBitsMax: statusListSizes.length > 0 ? Math.max(...statusListSizes) : 0,
        },
        gaps,
      };
    },
  },
  {
    id: 'CRY-03',
    domain: 'Cryptography',
    title: 'Cryptographic algorithm suitability and post-quantum readiness',
    objective: 'Active issuer keys use a documented algorithm set with a defined migration path to post-quantum signatures.',
    frameworks: [
      { framework: 'NIST-CSF', reference: 'PR.DS-02' },
      { framework: 'DORA', reference: 'Art. 9' },
      { framework: 'NIS2', reference: 'Art. 21(2)(h)' },
      { framework: 'SOC2', reference: 'CC6.1' },
      { framework: 'ISO-27001', reference: 'A.8.24' },
    ],
    evaluate: (snapshot) => {
      const activeAlgorithms = new Set<string>();
      for (const issuer of snapshot.issuers) {
        for (const key of issuer.keys) {
          if (key.status === 'active') activeAlgorithms.add(key.algorithm);
        }
      }
      if (activeAlgorithms.size === 0) {
        return {
          status: 'not_applicable',
          evidence: { activeAlgorithms: 'none', postQuantumSignatures: false, hybridSignatures: false, succinctProofs: false },
          gaps: [],
        };
      }
      return {
        status: 'partial',
        evidence: {
          activeAlgorithms: [...activeAlgorithms].sort().join(', '),
          postQuantumSignatures: false,
          hybridSignatures: false,
          succinctProofs: false,
        },
        gaps: [
          'Active issuer keys use secp256k1 (ECDSA signatures and Schnorr presentations), which is not post-quantum secure.',
          'No ML-DSA, SLH-DSA or hybrid signature migration path is implemented.',
        ],
      };
    },
  },
  {
    id: 'PRV-01',
    domain: 'Privacy',
    title: 'Data minimisation at the verification boundary',
    objective: 'Verification responses return a verdict, a reason code and disclosed attribute names only; attribute values are never echoed or stored.',
    frameworks: [
      { framework: 'GDPR', reference: 'Art. 5(1)(c), Art. 25(1), Art. 25(2)' },
      { framework: 'NIST-CSF', reference: 'PR.DS-10' },
      { framework: 'DORA', reference: 'Art. 9' },
      { framework: 'NIS2', reference: 'Art. 21(2)(h)' },
      { framework: 'SOC2', reference: 'CC6.7' },
      { framework: 'ISO-27001', reference: 'A.5.34, A.8.12, A.8.28' },
    ],
    evaluate: (snapshot) => {
      const verification = summarizeVerification(snapshot);
      return {
        status: 'met',
        evidence: {
          selectiveDisclosure: true,
          disclosedNamesOnly: true,
          attributeValuesReturned: false,
          attributeValuesStored: false,
          acceptedVerifications: verification.accepted,
          rejectedVerifications: verification.rejected,
        },
        gaps: [],
      };
    },
  },
  {
    id: 'PRV-02',
    domain: 'Privacy',
    title: 'Holder secrets and attribute vaults remain client-side',
    objective: 'Holder private keys and one-time attribute vaults are never persisted or transmitted to the verification service.',
    frameworks: [
      { framework: 'GDPR', reference: 'Art. 25(1), Art. 32(1)(a)' },
      { framework: 'NIST-CSF', reference: 'PR.DS-01' },
      { framework: 'DORA', reference: 'Art. 9' },
      { framework: 'NIS2', reference: 'Art. 21(2)(h)' },
      { framework: 'SOC2', reference: 'CC6.1' },
      { framework: 'ISO-27001', reference: 'A.5.34, A.8.12' },
    ],
    evaluate: () => ({
      status: 'met',
      evidence: {
        attributeVaultPersisted: false,
        holderPrivateKeysPersisted: false,
        vaultReturnedOnce: true,
        credentialSchemaStoresAttributes: false,
        privacyCanaryTests: true,
      },
      gaps: [],
    }),
  },
  {
    id: 'PRV-03',
    domain: 'Privacy',
    title: 'Data-subject rights, retention and legal operations',
    objective: 'The operator has workflows for data-subject access and erasure, a documented retention schedule, and legally reviewed notices and agreements.',
    frameworks: [
      { framework: 'GDPR', reference: 'Art. 5(2), Art. 15, Art. 16, Art. 17' },
      { framework: 'ISO-27001', reference: 'A.5.34' },
    ],
    evaluate: (snapshot) => ({
      status: 'not_met',
      evidence: {
        organisationRecordsStored: snapshot.members.length,
        dataSubjectExportApi: false,
        dataSubjectErasureApi: false,
        organisationDeletionApi: false,
        retentionSchedule: false,
        legalReview: false,
      },
      gaps: [
        'No data-subject access/export or erasure workflow and no organisation-record deletion API are implemented.',
        'No documented retention schedule or automated deletion exists.',
        'Legal pages, DPA and terms are drafts and have not been reviewed by counsel.',
      ],
    }),
  },
  {
    id: 'AUD-01',
    domain: 'Audit and monitoring',
    title: 'Security event logging across authentication, access and verification',
    objective: 'Security-relevant actions are recorded in an organisation-scoped audit trail without storing attribute values or secrets.',
    frameworks: [
      { framework: 'NIST-CSF', reference: 'DE.CM-01, DE.CM-09' },
      { framework: 'DORA', reference: 'Art. 10' },
      { framework: 'NIS2', reference: 'Art. 21(2)(b)' },
      { framework: 'SOC2', reference: 'CC7.2, CC7.3' },
      { framework: 'ISO-27001', reference: 'A.8.15, A.8.16' },
    ],
    evaluate: (snapshot) => {
      const verification = summarizeVerification(snapshot);
      const distinctActions = Object.keys(snapshot.audit.byAction).length;
      return {
        status: snapshot.audit.totalEvents > 0 ? 'met' : 'not_met',
        evidence: {
          auditEvents: snapshot.audit.totalEvents,
          distinctAuditActions: distinctActions,
          verificationAccepted: verification.accepted,
          verificationRejected: verification.rejected,
          replayRejected: verification.replayRejected,
          nonceMismatch: verification.nonceMismatch,
          attributeValuesInAudit: false,
        },
        gaps: snapshot.audit.totalEvents > 0 ? [] : ['No audit events have been recorded for this organisation.'],
      };
    },
  },
  {
    id: 'AUD-02',
    domain: 'Audit and monitoring',
    title: 'Tamper-evident audit trail, retention and export',
    objective: 'Audit records are protected against tampering and deletion, retained under a defined schedule and streamed to the operator SIEM.',
    frameworks: [
      { framework: 'NIST-CSF', reference: 'DE.CM-09' },
      { framework: 'DORA', reference: 'Art. 10' },
      { framework: 'NIS2', reference: 'Art. 21(2)(b)' },
      { framework: 'SOC2', reference: 'CC7.2, CC7.3' },
      { framework: 'ISO-27001', reference: 'A.8.15' },
    ],
    evaluate: (snapshot) => ({
      status: 'not_met',
      evidence: {
        auditEvents: snapshot.audit.totalEvents,
        appendOnlyByApplication: true,
        hashChain: false,
        wormStorage: false,
        siemExport: false,
        retentionAutomation: false,
      },
      gaps: [
        'Audit rows are append-only by application convention only; there is no hash chain, WORM storage, SIEM export or retention automation.',
      ],
    }),
  },
  {
    id: 'AST-01',
    domain: 'Assurance',
    title: 'Independent security and compliance assurance',
    objective: 'An independent party has audited or penetration-tested the protocol and control plane, and findings are tracked to remediation.',
    frameworks: [
      { framework: 'NIST-CSF', reference: 'ID.RA-01' },
      { framework: 'DORA', reference: 'Art. 6' },
      { framework: 'SOC2', reference: 'CC4.1' },
      { framework: 'ISO-27001', reference: 'A.5.35' },
    ],
    evaluate: () => ({
      status: 'not_met',
      evidence: {
        independentAudit: false,
        penetrationTest: false,
        certification: false,
        selfAssessmentOnly: true,
      },
      gaps: [
        'No independent security audit, penetration test or certification exists; this report is a self-assessment.',
      ],
    }),
  },
  {
    id: 'RES-01',
    domain: 'Resilience',
    title: 'Backup, restore and availability',
    objective: 'Data is backed up, restores are tested, and the deployment provides high availability and point-in-time recovery.',
    frameworks: [
      { framework: 'NIST-CSF', reference: 'PR.DS-11' },
      { framework: 'DORA', reference: 'Art. 11' },
      { framework: 'NIS2', reference: 'Art. 21(2)(c)' },
      { framework: 'SOC2', reference: 'A1.2, A1.3' },
      { framework: 'ISO-27001', reference: 'A.8.13' },
    ],
    evaluate: (snapshot) => ({
      status: 'not_met',
      evidence: {
        persistence: snapshot.persistence,
        highAvailability: false,
        backupDrill: false,
        pointInTimeRecovery: false,
      },
      gaps: [
        snapshot.persistence === 'sqlite'
          ? 'Pilot persistence is a single-writer SQLite database with no high availability or verified point-in-time recovery.'
          : 'No verified backup/restore drill, high availability or point-in-time recovery exists for the configured persistence.',
      ],
    }),
  },
];

function filterControls(frameworks: ComplianceFrameworkId[]): ControlDefinition[] {
  const selected = new Set(frameworks);
  return CONTROL_DEFINITIONS.filter((control) => control.frameworks.some((reference) => selected.has(reference.framework)));
}

function overallStatus(controls: ComplianceControlResult[]): ComplianceReport['summary']['overall'] {
  if (controls.length === 0) return 'not_applicable';
  if (controls.some((control) => control.status === 'not_met')) return 'gaps_identified';
  if (controls.some((control) => control.status === 'partial')) return 'partial';
  return 'met';
}

export function evaluateCompliance(
  snapshot: ComplianceSnapshot,
  options: { frameworks?: readonly string[] } = {},
): ComplianceReport {
  const selected = normalizeComplianceFrameworks(options.frameworks);
  const selectedSet = new Set(selected);
  const definitions = filterControls(selected);
  const controls: ComplianceControlResult[] = definitions.map((definition) => {
    const evaluation = definition.evaluate(snapshot);
    return {
      id: definition.id,
      domain: definition.domain,
      title: definition.title,
      objective: definition.objective,
      status: evaluation.status,
      evidence: evaluation.evidence,
      gaps: evaluation.gaps,
      frameworks: definition.frameworks.filter((reference) => selectedSet.has(reference.framework)),
    };
  });

  const summary = {
    controls: controls.length,
    met: controls.filter((control) => control.status === 'met').length,
    partial: controls.filter((control) => control.status === 'partial').length,
    notMet: controls.filter((control) => control.status === 'not_met').length,
    notApplicable: controls.filter((control) => control.status === 'not_applicable').length,
    overall: overallStatus(controls),
  };

  const frameworks = COMPLIANCE_FRAMEWORKS.filter((framework) => selectedSet.has(framework.id)).map((framework) => {
    const mapped = controls.filter((control) => control.frameworks.some((reference) => reference.framework === framework.id));
    return {
      id: framework.id,
      name: framework.name,
      description: framework.description,
      totals: {
        controls: mapped.length,
        met: mapped.filter((control) => control.status === 'met').length,
        partial: mapped.filter((control) => control.status === 'partial').length,
        not_met: mapped.filter((control) => control.status === 'not_met').length,
        not_applicable: mapped.filter((control) => control.status === 'not_applicable').length,
      },
      controlIds: mapped.map((control) => control.id),
    };
  });

  const roles = roleBreakdown(snapshot.members);
  return {
    generatedAt: snapshot.generatedAt,
    assurance: 'self-assessment',
    version: ENTERPRISE_VERSION,
    disclaimer: COMPLIANCE_DISCLAIMER,
    organization: {
      id: snapshot.organization.id,
      name: snapshot.organization.name,
      slug: snapshot.organization.slug,
      plan: snapshot.organization.plan,
    },
    scope: { frameworks: selected },
    summary,
    frameworks,
    controls,
    verification: summarizeVerification(snapshot),
    inventory: {
      activeMembers: Object.values(roles).reduce((sum, count) => sum + count, 0),
      activeOwners: roles.owner ?? 0,
      activeIssuers: snapshot.issuers.filter((issuer) => issuer.status === 'active').length,
      activeIssuerKeys: snapshot.issuers
        .filter((issuer) => issuer.status === 'active')
        .reduce((sum, issuer) => sum + issuer.keys.filter((key) => key.status === 'active').length, 0),
      publishedPolicies: snapshot.policies.filter((policy) => policy.status === 'published').length,
      activeVerifiers: snapshot.verifiers.filter((verifier) => verifier.status === 'active').length,
      activeCredentials: snapshot.credentials.filter((credential) => credential.status === 'active').length,
      revokedCredentials: snapshot.credentials.filter((credential) => credential.status === 'revoked').length,
      activeApiKeys: snapshot.apiKeys.filter((key) => key.status === 'active').length,
      auditEvents: snapshot.audit.totalEvents,
      persistence: snapshot.persistence,
    },
    limitations: [...COMPLIANCE_LIMITATIONS],
  };
}
