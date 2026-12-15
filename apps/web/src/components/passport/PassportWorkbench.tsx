'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Circle,
  Clock3,
  Eye,
  EyeOff,
  Fingerprint,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Stamp,
  XCircle,
} from 'lucide-react';
import {
  PASSPORT_LEVEL_NAMES,
  PASSPORT_LEVEL_POLICIES,
  generateKeyPair,
  getDemoPassportIssuers,
  presentPrivacyPassport,
  verifyPrivacyPassportPresentation,
  type PassportLevel,
  type PassportPredicateRequest,
  type PassportVault,
  type PrivacyPassport,
  type PrivacyPassportPresentation,
} from '@rivicq/protocol-core';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Checkbox, Field, Input, Select } from '@/components/ui/Input';
import { CodeBlock, CopyButton } from '@/components/ui/CodeBlock';
import { ResultBanner } from '@/components/ui/ResultBanner';
import { fetchJson, generateNonce, requestVerificationChallenge } from '@/lib/client/http';
import { recordActivity } from '@/lib/client/activity';
import { preflightPassportPresentation, type PreflightCheck } from '@/lib/passport-preflight';
import { shortHex } from '@/lib/utils';

interface IssueResponse {
  passport?: PrivacyPassport;
  vault?: PassportVault;
  warning?: string;
  requestId?: string;
  error?: { message: string };
}

interface VerifyResponse {
  valid?: boolean;
  reason?: string;
  level?: PassportLevel;
  levelName?: string;
  holderDid?: string;
  disclosed?: Record<string, string>;
  predicates?: Array<{ claim: string; operator: string; threshold: string; satisfied: boolean }>;
  issuers?: string[];
  confidential?: { sessionId: string; digest: string; envelopeVerified: boolean };
  requestId?: string;
  verificationMs?: number;
  error?: { message: string };
}

interface Verdict {
  valid: boolean;
  reason?: string;
  level?: PassportLevel;
  levelName?: string;
  disclosed?: Record<string, string>;
  predicates?: Array<{ claim: string; operator: string; threshold: string; satisfied: boolean }>;
  issuers?: string[];
  confidential?: { sessionId: string; digest: string; envelopeVerified: boolean };
  requestId?: string;
  verificationMs?: number;
  source: 'local' | 'api';
}

interface PassportAttribute {
  name: string;
  value: string;
}

interface PassportScenario {
  id: string;
  label: string;
  eyebrow: string;
  description: string;
  purpose: string;
  level: PassportLevel;
  attributes: PassportAttribute[];
  disclose: string[];
  thresholds: { age?: number; incomeK?: number };
}

const scenarios: PassportScenario[] = [
  {
    id: 'age',
    label: 'Age-restricted access',
    eyebrow: 'L2 · range proof',
    description: 'Prove age ≥ 18 without revealing exact age; disclose only country.',
    purpose: 'age-eligibility-demo',
    level: 2,
    attributes: [
      { name: 'fullName', value: 'Ada Lovelace (fictional demo subject)' },
      { name: 'country', value: 'DE' },
      { name: 'age', value: '36' },
      { name: 'incomeK', value: '72' },
      { name: 'membershipTier', value: 'gold' },
    ],
    disclose: ['country'],
    thresholds: { age: 18 },
  },
  {
    id: 'membership',
    label: 'Community membership',
    eyebrow: 'L1 · selective disclosure',
    description: 'Verify an issuer-attested membership tier and jurisdiction; hide name and member details.',
    purpose: 'membership-access-demo',
    level: 1,
    attributes: [
      { name: 'fullName', value: 'Ada Lovelace (fictional demo subject)' },
      { name: 'country', value: 'DE' },
      { name: 'membershipTier', value: 'gold' },
      { name: 'memberSince', value: '2023' },
    ],
    disclose: ['country', 'membershipTier'],
    thresholds: {},
  },
  {
    id: 'premium',
    label: 'Premium eligibility',
    eyebrow: 'L3 · quorum + sealed reference',
    description: 'Combine two demo issuer attestations, age and income thresholds, and a sealed-claims reference.',
    purpose: 'premium-eligibility-demo',
    level: 3,
    attributes: [
      { name: 'fullName', value: 'Ada Lovelace (fictional demo subject)' },
      { name: 'country', value: 'DE' },
      { name: 'age', value: '36' },
      { name: 'incomeK', value: '72' },
      { name: 'membershipTier', value: 'gold' },
    ],
    disclose: ['country', 'membershipTier'],
    thresholds: { age: 18, incomeK: 50 },
  },
  {
    id: 'pseudonymous',
    label: 'Pseudonymous session',
    eyebrow: 'L0 · no issuer',
    description: 'Holder-bound DID with self-asserted claims and no issuer attestation.',
    purpose: 'pseudonymous-session-demo',
    level: 0,
    attributes: [
      { name: 'handle', value: 'quiet-builder-27' },
      { name: 'country', value: 'DE' },
      { name: 'membershipTier', value: 'visitor' },
    ],
    disclose: ['country'],
    thresholds: {},
  },
];

const initialScenario = scenarios[0]!;

function stripAttributes(attributes: PassportAttribute[]) {
  return attributes.map((attribute) => ({ ...attribute }));
}

function levelBadge(level: PassportLevel): 'neutral' | 'implemented' | 'experimental' | 'brand' {
  if (level === 0) return 'neutral';
  if (level === 1) return 'implemented';
  if (level === 2) return 'experimental';
  return 'brand';
}

function StepCard({
  step,
  title,
  description,
  complete,
  active,
  children,
}: {
  step: number;
  title: string;
  description?: string;
  complete: boolean;
  active: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section
      id={`passport-step-${step}`}
      aria-labelledby={`passport-step-heading-${step}`}
      className={`rounded-xl border p-4 transition-colors ${
        active ? 'border-primary/45 bg-primary/[0.035]' : 'border-line bg-surface/70'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold ${
              complete
                ? 'border-success/40 bg-success/10 text-success'
                : active
                  ? 'border-primary/50 bg-primary/15 text-primary-strong'
                  : 'border-line text-faint'
            }`}
          >
            {complete ? <CheckCircle2 className="h-3 w-3" /> : step}
          </span>
          <div>
            <h2 id={`passport-step-heading-${step}`} className="text-sm font-semibold text-ink">{title}</h2>
            {description ? <p className="mt-0.5 text-2xs leading-relaxed text-muted">{description}</p> : null}
          </div>
        </div>
        {active && !complete ? <Badge variant="demo">Current step</Badge> : null}
      </div>
      {children ? <div className="mt-3">{children}</div> : null}
    </section>
  );
}

type DisplayCheck = Omit<PreflightCheck, 'status'> & { status: 'pass' | 'fail' | 'pending'; final?: boolean };

function CheckRow({ check }: { check: DisplayCheck }) {
  const icon =
    check.status === 'pass' ? (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
    ) : check.status === 'fail' ? (
      <XCircle className="h-4 w-4 shrink-0 text-danger" />
    ) : (
      <Clock3 className="h-4 w-4 shrink-0 text-faint" />
    );
  return (
    <div className="flex items-start gap-2 rounded-lg border border-line bg-black/20 px-3 py-2">
      {icon}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink">
          {check.label}
          {check.final ? <Badge variant="brand">Authoritative</Badge> : <Badge variant="neutral">Preflight</Badge>}
          {check.status === 'pending' ? <Badge variant="neutral">Not tested</Badge> : null}
        </div>
        <div className="mt-0.5 text-2xs leading-relaxed text-muted">{check.detail}</div>
      </div>
    </div>
  );
}

export function PassportWorkbench() {
  const [holder, setHolder] = useState<{ privateKey: string; publicKey: string } | null>(null);
  const [scenarioId, setScenarioId] = useState(initialScenario.id);
  const [level, setLevel] = useState<PassportLevel>(initialScenario.level);
  const [purpose, setPurpose] = useState(initialScenario.purpose);
  const [attributes, setAttributes] = useState<PassportAttribute[]>(() => stripAttributes(initialScenario.attributes));
  const [thresholds, setThresholds] = useState<{ age?: number; incomeK?: number }>({ ...initialScenario.thresholds });
  const [issued, setIssued] = useState<{ passport: PrivacyPassport; vault: PassportVault } | null>(null);
  const [issueRequestId, setIssueRequestId] = useState<string | null>(null);
  const [disclose, setDisclose] = useState<string[]>(initialScenario.disclose);
  const [nonce, setNonce] = useState('');
  const [requestNonce, setRequestNonce] = useState('');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [challengeInfo, setChallengeInfo] = useState<string | null>(null);
  const [presentation, setPresentation] = useState<PrivacyPassportPresentation | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState<'issue' | 'present' | 'challenge' | 'local' | 'api' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tampered, setTampered] = useState<string | null>(null);

  useEffect(() => {
    setHolder(generateKeyPair());
    setNonce(generateNonce());
  }, []);

  const scenario = scenarios.find((entry) => entry.id === scenarioId) ?? initialScenario;
  const policy = PASSPORT_LEVEL_POLICIES[level];
  const predicateRequests = useMemo<PassportPredicateRequest[]>(() => {
    if (level < 2) return [];
    const list: PassportPredicateRequest[] = [];
    if (thresholds.age !== undefined) list.push({ claim: 'age', operator: 'gte', threshold: thresholds.age });
    if (level === 3 && thresholds.incomeK !== undefined) list.push({ claim: 'incomeK', operator: 'gte', threshold: thresholds.incomeK });
    return list;
  }, [level, thresholds]);

  const requiresPredicateCommitments = level >= 2;
  const claimNames = issued?.passport.claimNames ?? [];
  const passportJson = issued ? JSON.stringify(issued.passport, null, 2) : '';
  const vaultJson = issued ? JSON.stringify(issued.vault, null, 2) : '';
  const presentationJson = presentation ? JSON.stringify(presentation, null, 2) : '';
  const disclosedNames = disclose.filter((name) => claimNames.includes(name) || !issued);
  const hiddenNames = issued?.passport.claimNames.filter((name) => !disclose.includes(name)) ?? attributes.map((attribute) => attribute.name);
  const disclosedValues = disclosedNames.map((name) => ({
    name,
    value: attributes.find((attribute) => attribute.name === name)?.value ?? '',
  }));

  const steps = [
    { n: 1, label: 'Scenario', done: !!scenario },
    { n: 2, label: 'Configure', done: !!holder && attributes.length > 0 },
    { n: 3, label: 'Privacy preview', done: !!holder },
    { n: 4, label: 'Issue demo', done: !!issued },
    { n: 5, label: 'Minimal disclosure', done: !!issued },
    { n: 6, label: 'Presentation', done: !!presentation },
    { n: 7, label: 'Verifier checks', done: !!verdict },
    { n: 8, label: 'Inspect', done: !!presentation },
  ];
  const currentStep = steps.find((step) => !step.done)?.n ?? 8;

  const preflightChecks = useMemo(() => {
    if (!presentation) return [];
    return preflightPassportPresentation({
      presentation,
      nonce: requestNonce,
      requiredLevel: level,
      requiredPredicates: predicateRequests,
    });
  }, [presentation, requestNonce, level, predicateRequests]);

  async function issue() {
    if (!holder) return;
    if (requiresPredicateCommitments) {
      const needed = level === 3 ? ['age', 'incomeK'] : ['age'];
      for (const name of needed) {
        const attribute = attributes.find((entry) => entry.name === name);
        if (!attribute || !/^\d+$/.test(attribute.value)) {
          setError(`Attribute "${name}" must be a non-negative integer for range proofs.`);
          return;
        }
      }
    }
    setBusy('issue');
    setError(null);
    setVerdict(null);
    setPresentation(null);
    setTampered(null);
    try {
      const result = await fetchJson<IssueResponse>('/api/v1/passport/issue-demo', {
        method: 'POST',
        body: JSON.stringify({
          level,
          holderPublicKey: holder.publicKey,
          attributes,
          predicateAttributes: requiresPredicateCommitments
            ? [
                { name: 'age', bits: 8 },
                ...(level === 3 ? [{ name: 'incomeK', bits: 8 }] : []),
              ]
            : [],
          purpose,
        }),
      });
      if (!result.body.passport || !result.body.vault) {
        throw new Error(result.body.error?.message ?? 'Passport issuance failed.');
      }
      setIssued({ passport: result.body.passport, vault: result.body.vault });
      setIssueRequestId(result.body.requestId ?? null);
      setNonce(generateNonce());
      setRequestNonce('');
      setChallengeId(null);
      setChallengeInfo(null);
      setDisclose(disclose.filter((name) => result.body.passport!.claimNames.includes(name)));
      recordActivity({ kind: 'credential', algorithm: 'privacy-passport-issue', outcome: 'success' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Passport issuance failed.');
      recordActivity({ kind: 'credential', algorithm: 'privacy-passport-issue', outcome: 'failure' });
    } finally {
      setBusy(null);
    }
  }

  async function obtainServerChallenge() {
    setBusy('challenge');
    setError(null);
    try {
      const challenge = await requestVerificationChallenge();
      setNonce(challenge.nonce);
      setChallengeId(challenge.challengeId);
      setChallengeInfo(`Single-use server challenge issued · expires ${new Date(challenge.expiresAt).toLocaleTimeString()}`);
      setPresentation(null);
      setVerdict(null);
      setRequestNonce('');
      setTampered(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not obtain a verification challenge.');
    } finally {
      setBusy(null);
    }
  }

  function createPresentation() {
    if (!issued || !holder) return;
    setBusy('present');
    setError(null);
    setVerdict(null);
    setTampered(null);
    try {
      if (nonce.trim().length < 8) throw new Error('Provide a fresh verifier nonce of at least 8 characters.');
      if (level >= 2 && predicateRequests.length === 0) throw new Error('Define at least one range threshold for this level.');
      const next = presentPrivacyPassport({
        passport: issued.passport,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose,
        predicates: predicateRequests,
        nonce,
      });
      setPresentation(next);
      setRequestNonce(nonce);
      recordActivity({ kind: 'credential', algorithm: next.algorithm, outcome: 'success' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Presentation failed.');
      recordActivity({ kind: 'credential', algorithm: 'privacy-passport-present', outcome: 'failure' });
    } finally {
      setBusy(null);
    }
  }

  function verifyLocal() {
    if (!presentation) return;
    setBusy('local');
    try {
      const result = verifyPrivacyPassportPresentation(presentation, {
        trustedIssuers: getDemoPassportIssuers().map((issuer) => issuer.publicKey),
        requiredLevel: level,
        expectedNonce: requestNonce,
        ...(predicateRequests.length > 0 ? { requiredPredicates: predicateRequests } : {}),
      });
      setVerdict({ ...result, source: 'local' });
      recordActivity({
        kind: 'verification',
        algorithm: 'privacy-passport',
        outcome: result.valid ? 'success' : 'failure',
      });
    } finally {
      setBusy(null);
    }
  }

  async function verifyApi() {
    if (!presentation) return;
    setBusy('api');
    setError(null);
    try {
      const activeChallengeId = challengeId;
      if (activeChallengeId) setChallengeId(null);
      const result = await fetchJson<VerifyResponse>('/api/v1/passport/verify', {
        method: 'POST',
        body: JSON.stringify({
          presentation,
          nonce: requestNonce,
          requiredLevel: level,
          ...(activeChallengeId ? { challengeId: activeChallengeId } : {}),
        }),
      });
      if (activeChallengeId) {
        setChallengeInfo(result.ok
          ? 'Server challenge consumed. Request a new server nonce for another API verification.'
          : 'Server challenge was rejected or already consumed. Request a new server nonce and recreate the presentation.');
      }
      const valid = result.body.valid === true;
      setVerdict({
        valid,
        reason: result.body.reason ?? result.body.error?.message,
        level: result.body.level,
        levelName: result.body.levelName,
        disclosed: result.body.disclosed,
        predicates: result.body.predicates,
        issuers: result.body.issuers,
        confidential: result.body.confidential,
        requestId: result.body.requestId,
        verificationMs: result.body.verificationMs,
        source: 'api',
      });
      recordActivity({
        kind: 'verification',
        algorithm: 'privacy-passport',
        outcome: valid ? 'success' : 'failure',
        durationMs: result.body.verificationMs,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Passport verification failed.');
    } finally {
      setBusy(null);
    }
  }

  function tamperDisclosed() {
    if (!presentation) return;
    if (presentation.disclosed.length === 0) {
      setError('No disclosed attribute is present to tamper with.');
      return;
    }
    setPresentation({
      ...presentation,
      disclosed: presentation.disclosed.map((entry, index) =>
        index === 0 ? { ...entry, value: `${entry.value}-tampered` } : entry,
      ),
    });
    setVerdict(null);
    setTampered('disclosed attribute value');
  }

  function tamperPredicate() {
    if (!presentation || presentation.predicates.length === 0) return;
    setPresentation({
      ...presentation,
      predicates: presentation.predicates.map((predicate, index) =>
        index === 0 ? { ...predicate, threshold: '0' } : predicate,
      ),
    });
    setVerdict(null);
    setTampered('predicate threshold');
  }

  function tamperAttestation() {
    if (!presentation) return;
    const attestations = presentation.passport.attestations;
    if (attestations.length === 0) {
      setError('Level 0 passports have no issuer attestation to tamper with.');
      return;
    }
    setPresentation({
      ...presentation,
      passport: {
        ...presentation.passport,
        attestations: attestations.map((attestation, index) =>
          index === 0
            ? {
                ...attestation,
                signature:
                  attestation.signature.slice(0, -1) + (attestation.signature.endsWith('0') ? '1' : '0'),
              }
            : attestation,
        ),
      },
    });
    setVerdict(null);
    setTampered('issuer attestation signature');
  }

  function tamperNonce() {
    setRequestNonce(generateNonce());
    setVerdict(null);
    setTampered('verifier nonce');
  }

  function clearDerivedState() {
    setIssued(null);
    setPresentation(null);
    setVerdict(null);
    setError(null);
    setTampered(null);
    setIssueRequestId(null);
    setRequestNonce('');
    setChallengeId(null);
    setChallengeInfo(null);
  }

  function chooseScenario(nextId: string) {
    const next = scenarios.find((entry) => entry.id === nextId);
    if (!next) return;
    clearDerivedState();
    setScenarioId(next.id);
    setLevel(next.level);
    setPurpose(next.purpose);
    setAttributes(stripAttributes(next.attributes));
    setThresholds({ ...next.thresholds });
    setDisclose([...next.disclose]);
    setNonce(generateNonce());
  }

  function changeLevel(next: PassportLevel) {
    if (next === level) return;
    clearDerivedState();
    setLevel(next);
    if (next < 2) setThresholds({});
    if (next === 2) setThresholds((current) => ({ age: current.age ?? 18 }));
    if (next === 3) setThresholds((current) => ({ age: current.age ?? 18, incomeK: current.incomeK ?? 50 }));
  }

  function updateAttribute(name: string, value: string) {
    setAttributes((current) => current.map((attribute) => (attribute.name === name ? { ...attribute, value } : attribute)));
  }

  function reset() {
    clearDerivedState();
    setHolder(generateKeyPair());
    setNonce(generateNonce());
    chooseScenario(scenarioId);
  }

  return (
    <div className="space-y-5">
      <Callout variant="danger" title="Demo issuers — not an identity authority">
        Every passport level on this page is signed with public, deterministic demo issuer keys. Anyone can mint them.
        The workbench demonstrates issuer binding, selective disclosure, issuer-bound range predicates, multi-issuer
        quorum and sealed claims mechanics only. It is not KYC, government identity, eIDAS or revocation.
      </Callout>

      <section aria-labelledby="passport-scenario-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="passport-scenario-heading" className="text-sm font-semibold text-ink">Step 1 · Choose a privacy scenario</h2>
            <p className="mt-1 text-2xs text-muted">Presets adjust claims, level, predicates and suggested disclosure. You can edit every value below.</p>
          </div>
          <Link href="/use-cases" className="text-2xs font-medium text-primary-strong hover:underline">Compare use cases</Link>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4" role="group" aria-label="Privacy scenario presets">
          {scenarios.map((entry) => {
            const selected = entry.id === scenarioId;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => chooseScenario(entry.id)}
                aria-pressed={selected}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  selected ? 'border-primary/50 bg-primary/[0.08]' : 'border-line bg-surface/60 hover:border-line-strong'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-primary-strong">{entry.eyebrow}</span>
                  {selected ? <CheckCircle2 className="h-3.5 w-3.5 text-primary-strong" /> : null}
                </div>
                <div className="mt-1.5 text-xs font-semibold text-ink">{entry.label}</div>
                <p className="mt-1 text-2xs leading-relaxed text-muted">{entry.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      <ol className="flex flex-wrap gap-1.5 rounded-xl border border-line bg-surface/60 p-2" aria-label="Passport workflow progress">
        {steps.map((step) => (
          <li
            key={step.n}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-2xs ${
              step.n === currentStep
                ? 'bg-primary/15 font-semibold text-primary-strong'
                : step.done
                  ? 'text-success'
                  : 'text-faint'
            }`}
          >
            {step.done ? <CheckCircle2 className="h-3 w-3" /> : step.n === currentStep ? <Circle className="h-3 w-3" /> : <span className="w-3 text-center">{step.n}</span>}
            <span>{step.label}</span>
          </li>
        ))}
      </ol>

      <div className="grid gap-4 xl:grid-cols-[0.98fr_1.02fr]">
        <div className="space-y-4">
          <StepCard step={2} title="Configure holder, level & claims" description="Keys are generated in this tab. The holder private key never leaves memory." complete={!!holder && attributes.length > 0} active={currentStep === 2}>
            <div className="space-y-3">
              <Field label="Holder public key" hint="Session-only keypair">
                <Input readOnly value={holder?.publicKey ?? 'Generating…'} className="mono text-[11px]" aria-label="Holder public key" />
              </Field>
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Passport level" hint={`${policy.maxValidityDays}-day max validity`}>
                  <Select value={level} onChange={(event) => changeLevel(Number(event.target.value) as PassportLevel)} aria-label="Passport level">
                    {[0, 1, 2, 3].map((candidate) => (
                      <option key={candidate} value={candidate}>
                        L{candidate} — {PASSPORT_LEVEL_NAMES[candidate as PassportLevel]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Purpose binding" hint="Bound into passport metadata">
                  <Input value={purpose} onChange={(event) => setPurpose(event.target.value)} aria-label="Passport purpose" />
                </Field>
              </div>
              <p className="rounded-md border border-line bg-black/20 px-2.5 py-1.5 text-2xs leading-relaxed text-muted">{policy.description}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {attributes.map((attribute) => (
                  <Field key={attribute.name} label={attribute.name} hint={requiresPredicateCommitments && (attribute.name === 'age' || attribute.name === 'incomeK') ? 'integer' : undefined}>
                    <Input
                      value={attribute.value}
                      aria-label={attribute.name}
                      inputMode={requiresPredicateCommitments && (attribute.name === 'age' || attribute.name === 'incomeK') ? 'numeric' : undefined}
                      onChange={(event) => updateAttribute(attribute.name, event.target.value)}
                    />
                  </Field>
                ))}
              </div>
            </div>
          </StepCard>

          <StepCard step={3} title="Review what the verifier will learn" description="Inspect the disclosure statement before signing anything. Disclosed values are revealed; predicate inputs are not." complete={!!holder} active={currentStep === 3}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-line bg-black/20 p-3">
                <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.08em] text-ink"><Eye className="h-3.5 w-3.5 text-success" /> Revealed values</div>
                <div className="mt-2 space-y-1 text-2xs">
                  {disclosedValues.length === 0 ? <div className="text-faint">Nothing selected yet.</div> : null}
                  {disclosedValues.map((entry) => (
                    <div key={entry.name} className="flex justify-between gap-2">
                      <span className="mono text-muted">{entry.name}</span>
                      <span className="mono text-right text-ink">{entry.value}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-lg border border-primary/25 bg-primary/[0.05] p-3">
                <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.08em] text-primary-strong"><ShieldCheck className="h-3.5 w-3.5" /> Proven in zero knowledge</div>
                <div className="mt-2 space-y-1 text-2xs text-muted">
                  {predicateRequests.length === 0 ? <div className="text-faint">No range predicates at this level.</div> : null}
                  {predicateRequests.map((predicate) => (
                    <div key={`${predicate.claim}-${predicate.operator}-${predicate.threshold}`} className="mono">
                      {predicate.claim} {predicate.operator === 'gte' ? '≥' : '≤'} {predicate.threshold}
                    </div>
                  ))}
                  {level === 3 ? <div>Two issuer attestations + sealed-claims reference</div> : null}
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-start gap-2 rounded-lg border border-line bg-black/20 px-3 py-2 text-2xs leading-relaxed text-muted">
              <EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-strong" />
              <span><span className="font-medium text-ink">Never sent:</span> {hiddenNames.length ? hiddenNames.join(', ') : 'vault, salts, Merkle paths and predicate witnesses always stay in memory'}.</span>
            </div>
            {disclose.includes('fullName') && level !== 0 ? (
              <div className="mt-2 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/[0.06] px-3 py-2 text-2xs text-warning">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> fullName is identifying data. Consider hiding it and disclosing only the claims the verifier requests.
              </div>
            ) : null}
          </StepCard>

          <StepCard step={4} title="Issue demo passport" description={`Signed by public demo issuer${level === 3 ? 's' : ''} for level ${level}. No real-world assurance is created.`} complete={!!issued} active={currentStep === 4}>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" size="sm" onClick={issue} disabled={busy !== null || !holder}>
                {busy === 'issue' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Stamp className="h-3.5 w-3.5" />}
                Issue level {level} passport
              </Button>
              <Button size="sm" variant="ghost" onClick={reset} disabled={busy !== null}>
                <RefreshCw className="h-3.5 w-3.5" /> Reset session
              </Button>
              {issued ? <Badge variant="implemented" dot>Issued · {issued.passport.id}</Badge> : null}
            </div>
            {issueRequestId ? <div className="mt-2 mono text-2xs text-faint">issuance requestId {issueRequestId}</div> : null}
            {issued ? (
              <div className="mt-2 text-2xs text-muted">
                Expires {new Date(issued.passport.expiresAt).toLocaleString()} · root <span className="mono">{shortHex(issued.passport.claimsRoot, 14, 8)}</span> · {issued.passport.attestations.length} attestation{issued.passport.attestations.length === 1 ? '' : 's'}
              </div>
            ) : null}
          </StepCard>

          <StepCard step={5} title="Choose minimal disclosure & thresholds" description="Disclose only claimed values the verifier needs. Range thresholds stay hidden inside the proof statement." complete={!!issued} active={currentStep === 5}>
            <div className="space-y-2">
              {issued ? (
                issued.passport.claimNames.map((name) => (
                  <label key={name} className="flex cursor-pointer items-center gap-2 rounded-md border border-line bg-black/20 px-2.5 py-1.5 text-xs text-muted">
                    <Checkbox
                      checked={disclose.includes(name)}
                      onChange={(event) =>
                        setDisclose((current) => (event.target.checked ? [...current, name] : current.filter((item) => item !== name)))
                      }
                    />
                    <span className="mono">{name}</span>
                    <span className="ml-auto text-2xs text-faint">{disclose.includes(name) ? 'disclosed' : 'hidden'}</span>
                  </label>
                ))
              ) : (
                <div className="rounded-md border border-dashed border-line px-3 py-5 text-center text-2xs text-faint">Issue the passport first.</div>
              )}
            </div>
            {requiresPredicateCommitments ? (
              <div className="mt-3 rounded-md border border-primary/25 bg-primary/[0.05] px-3 py-2">
                <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-primary-strong">Prove thresholds without revealing inputs</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Field label="age ≥">
                    <Input
                      type="number"
                      min={0}
                      max={255}
                      value={thresholds.age ?? 18}
                      onChange={(event) => setThresholds((current) => ({ ...current, age: Number(event.target.value) }))}
                      aria-label="Minimum age threshold"
                    />
                  </Field>
                  {level === 3 ? (
                    <Field label="incomeK ≥">
                      <Input
                        type="number"
                        min={0}
                        max={255}
                        value={thresholds.incomeK ?? 50}
                        onChange={(event) => setThresholds((current) => ({ ...current, incomeK: Number(event.target.value) }))}
                        aria-label="Minimum income threshold"
                      />
                    </Field>
                  ) : null}
                </div>
              </div>
            ) : null}
          </StepCard>

          <StepCard step={6} title="Create nonce-bound presentation" description="A fresh verifier nonce binds the holder proof and range proofs to this verification request." complete={!!presentation} active={currentStep === 6}>
            <div className="space-y-2">
              <Field label="Verifier nonce" hint={`${challengeId ? 'Single-use server challenge' : 'Fresh per verification'} · 8+ characters`}>
                <div className="flex flex-wrap gap-2">
                  <Input
                    value={nonce}
                    onChange={(event) => {
                      setNonce(event.target.value);
                      setChallengeId(null);
                      setChallengeInfo(null);
                    }}
                    className="mono min-w-[180px] flex-1 text-[11px]"
                    aria-label="Verifier nonce"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setNonce(generateNonce());
                      setChallengeId(null);
                      setChallengeInfo(null);
                    }}
                    disabled={!issued}
                  >
                    New
                  </Button>
                  <Button size="sm" variant="primary" onClick={obtainServerChallenge} disabled={!issued || busy !== null}>
                    {busy === 'challenge' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LockKeyhole className="h-3.5 w-3.5" />}
                    Server nonce
                  </Button>
                </div>
              </Field>
              {challengeInfo ? (
                <div className="rounded-md border border-primary/25 bg-primary/[0.04] px-2.5 py-1.5 text-2xs text-muted">
                  {challengeInfo}
                </div>
              ) : null}
              <Button size="sm" variant="primary" onClick={createPresentation} disabled={!issued || busy !== null}>
                {busy === 'present' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LockKeyhole className="h-3.5 w-3.5" />}
                Create presentation
              </Button>
              {presentation ? (
                <div className="rounded-lg border border-success/25 bg-success/[0.05] px-3 py-2 text-2xs text-muted">
                  Presentation created with nonce <span className="mono text-ink">{shortHex(presentation.nonce, 12, 6)}</span>, {presentation.disclosed.length} disclosed value{presentation.disclosed.length === 1 ? '' : 's'} and {presentation.predicates.length} range proof{presentation.predicates.length === 1 ? '' : 's'}. The verifier panel is now active.
                </div>
              ) : null}
            </div>
          </StepCard>
        </div>

        <div className="space-y-4">
          <section className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <BadgeCheck className="h-4 w-4 text-primary-strong" /> Level policy
              </h2>
              <Badge variant={levelBadge(level)}>L{level}</Badge>
            </div>
            <div className="mt-2 space-y-1.5">
              {[0, 1, 2, 3].map((candidate) => {
                const levelPolicy = PASSPORT_LEVEL_POLICIES[candidate as PassportLevel];
                return (
                  <div key={candidate} className={`rounded-md border px-2.5 py-1.5 text-2xs ${candidate === level ? 'border-primary/30 bg-primary/[0.06]' : 'border-line bg-black/20'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">L{candidate} {levelPolicy.name}</span>
                      <span className="text-faint">
                        ≥{levelPolicy.minAttestations} issuers · ≥{levelPolicy.minPredicateProofs} proofs
                        {levelPolicy.confidentialRequired ? ' · sealed' : ''}
                      </span>
                    </div>
                    <div className="mt-0.5 text-faint">{levelPolicy.description}</div>
                  </div>
                );
              })}
            </div>
          </section>

          <StepCard step={7} title="Independent verifier panel" description="Separate from the holder controls. Preflight checks are structural; the final check is the authoritative cryptographic verdict." complete={!!verdict} active={currentStep === 7}>
            <div className="space-y-2">
              <Field label="Verifier nonce used for this request">
                <Input value={requestNonce} readOnly className="mono text-[11px]" placeholder="Created with the presentation" aria-label="Request nonce" />
              </Field>
              <div className="rounded-md border border-line bg-black/20 px-2.5 py-1.5 text-2xs text-faint">
                {challengeId
                  ? 'A single-use server challenge is attached to the next API verification request. Failed attempts also consume it.'
                  : 'Using the nonce bound at presentation creation. Fetch a server nonce and recreate the presentation for a server-tracked single-use challenge.'}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={verifyLocal} disabled={!presentation || busy !== null}>
                  <ShieldCheck className="h-3.5 w-3.5" /> Verify locally
                </Button>
                <Button size="sm" variant="secondary" onClick={verifyApi} disabled={!presentation || busy !== null}>
                  {busy === 'api' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Fingerprint className="h-3.5 w-3.5" />}
                  Verify via API
                </Button>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-line pt-2">
                <Button size="sm" variant="ghost" onClick={tamperDisclosed} disabled={!presentation}>
                  <AlertTriangle className="h-3.5 w-3.5" /> Tamper disclosure
                </Button>
                <Button size="sm" variant="ghost" onClick={tamperPredicate} disabled={!presentation || presentation.predicates.length === 0}>
                  <AlertTriangle className="h-3.5 w-3.5" /> Tamper predicate
                </Button>
                <Button size="sm" variant="ghost" onClick={tamperAttestation} disabled={!presentation}>
                  <AlertTriangle className="h-3.5 w-3.5" /> Tamper attestation
                </Button>
                <Button size="sm" variant="ghost" onClick={tamperNonce} disabled={!presentation}>
                  <AlertTriangle className="h-3.5 w-3.5" /> Wrong nonce
                </Button>
              </div>
              {tampered ? (
                <Callout variant="warning" title={`Modified ${tampered}`}>
                  The presentation is bound end-to-end: attestation signatures cover the claims and commitments, range
                  proofs are bound to the verifier nonce, and the holder proof covers the whole presentation. Any
                  modification must be rejected.
                </Callout>
              ) : null}
              {error ? <Callout variant="danger" title="Error">{error}</Callout> : null}

              {presentation ? (
                <div className="space-y-2">
                  <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Verifier check breakdown — Level {level} gate</div>
                  <div className="space-y-1.5" aria-live="polite">
                    {preflightChecks.map((check) => <CheckRow key={check.id} check={check} />)}
                    <CheckRow
                      check={{
                        id: 'crypto',
                        label: 'Cryptographic verification',
                        status: verdict ? (verdict.valid ? 'pass' : 'fail') : 'pending',
                        detail: verdict
                          ? verdict.valid
                            ? `${verdict.source === 'api' ? 'API' : 'Local'} verifier accepted issuer signatures, Merkle openings, range-proof binding, holder proof, level policy and nonce${verdict.verificationMs !== undefined ? ` in ${verdict.verificationMs} ms` : ''}.`
                            : verdict.reason ?? 'Verifier rejected the presentation.'
                          : 'NOT TESTED — run a verifier. Preflight passing is not a verification result.',
                        final: true,
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-line-strong bg-white/[0.02] px-3.5 py-2.5 text-xs text-muted">
                  <Clock3 className="h-4 w-4" /> Create a presentation to activate the verifier panel.
                </div>
              )}

              {verdict ? (
                <div className="space-y-2">
                  <ResultBanner
                    valid={verdict.valid}
                    title={verdict.valid ? `${verdict.levelName ?? 'Passport'} accepted · ${verdict.source} verifier` : 'Presentation rejected'}
                    reason={verdict.reason}
                    durationMs={verdict.verificationMs}
                  />
                  {verdict.valid ? (
                    <div className="rounded-lg border border-line bg-black/20 p-3 text-2xs">
                      <div className="flex justify-between gap-3">
                        <span className="text-faint">Level</span>
                        <span className="text-muted">{verdict.level} — {verdict.levelName}</span>
                      </div>
                      <div className="mt-1 flex justify-between gap-3">
                        <span className="text-faint">Issuers</span>
                        <span className="mono text-muted">{verdict.issuers?.length ? verdict.issuers.join(', ') : 'none (self-asserted)'}</span>
                      </div>
                      {verdict.disclosed && Object.keys(verdict.disclosed).length > 0 ? (
                        <div className="mt-2 border-t border-line pt-2">
                          <div className="uppercase tracking-[0.08em] text-faint">Disclosed</div>
                          {Object.entries(verdict.disclosed).map(([name, disclosedValue]) => (
                            <div key={name} className="mt-1 flex justify-between gap-3">
                              <span className="text-muted">{name}</span>
                              <span className="mono text-right text-ink">{disclosedValue}</span>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {verdict.predicates && verdict.predicates.length > 0 ? (
                        <div className="mt-2 border-t border-line pt-2">
                          <div className="uppercase tracking-[0.08em] text-faint">Predicates satisfied</div>
                          {verdict.predicates.map((predicate) => (
                            <div key={`${predicate.claim}-${predicate.operator}`} className="mt-1 flex justify-between gap-3">
                              <span className="mono text-muted">{predicate.claim} {predicate.operator === 'gte' ? '≥' : '≤'} {predicate.threshold}</span>
                              <span className="text-success">{predicate.satisfied ? 'proved' : 'failed'}</span>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {verdict.confidential ? (
                        <div className="mt-2 border-t border-line pt-2">
                          <div className="uppercase tracking-[0.08em] text-faint">Sealed claims</div>
                          <div className="mt-1 flex justify-between gap-3">
                            <span className="text-muted">envelope</span>
                            <span className="mono">{verdict.confidential.envelopeVerified ? 'digest verified' : 'digest reference only'}</span>
                          </div>
                          <div className="mt-1 flex justify-between gap-3">
                            <span className="text-muted">session</span>
                            <span className="mono">{shortHex(verdict.confidential.sessionId, 12, 8)}</span>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  {verdict.requestId ? <div className="mono text-2xs text-faint">requestId {verdict.requestId}</div> : null}
                </div>
              ) : null}
            </div>
          </StepCard>

          <StepCard step={8} title="Inspect signed artifacts" description="Public passport and presentation are shareable. The holder vault is private witness material and must never be uploaded wholesale." complete={!!presentation} active={currentStep === 8}>
            <div className="space-y-3">
              <CodeBlock
                title="passport.json — signed public document"
                code={passportJson || '// Issue a passport to inspect the signed public document.'}
                maxHeight={230}
              />
              <CodeBlock
                title="presentation.json — what the verifier receives"
                code={presentationJson || '// Create a presentation to inspect it.'}
                maxHeight={260}
              />
              <div className="rounded-lg border border-warning/25 bg-warning/[0.03] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-warning">vault.json — private witness</div>
                  {vaultJson ? <CopyButton value={vaultJson} label="Copy vault" /> : null}
                </div>
                <p className="mt-1 text-2xs leading-relaxed text-muted">
                  Attribute openings, salts, Merkle paths and predicate blindings. Keep in the holder client; only selected openings and proofs leave it.
                </p>
                <div className="mt-2">
                  <CodeBlock title="vault.json — never sent" code={vaultJson || '// Vault appears after issuance.'} maxHeight={180} />
                </div>
              </div>
            </div>
          </StepCard>
        </div>
      </div>
    </div>
  );
}
