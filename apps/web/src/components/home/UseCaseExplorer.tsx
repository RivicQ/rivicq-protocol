'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Check, Eye, EyeOff, Layers3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';

const useCases = [
  {
    id: 'age',
    title: 'Age and eligibility',
    audience: 'Regulated content · venues · marketplaces',
    problem: 'A service needs to know whether a threshold is met, but a full date of birth is more information than the decision requires.',
    workflow: ['Issuer attests the age claim.', 'Holder proves age ≥ 18 with an issuer-bound commitment.', 'Verifier checks the range proof and nonce.'],
    disclosed: 'The predicate result and only deliberately selected claims, such as country.',
    retained: 'Date of birth, exact age, full name, vault openings and blindings.',
    result: 'Condition verified without learning the exact age.',
    status: 'PASS' as const,
    href: '/passport',
    cta: 'Open Privacy Passport',
  },
  {
    id: 'membership',
    title: 'Membership verification',
    audience: 'Member networks · gated services · communities',
    problem: 'Access should depend on tier and jurisdiction, not on handing over a member directory or complete profile.',
    workflow: ['Credential issuer signs membership claims.', 'Holder selects country and tier only.', 'Verifier checks the holder proof, claim openings and nonce.'],
    disclosed: 'Selected membership claims and the credential issuer identity.',
    retained: 'Full name, member ID, join year, other attributes and Merkle openings.',
    result: 'Membership condition verified with a minimal disclosure.',
    status: 'PASS' as const,
    href: '/disclosure',
    cta: 'Explore Selective Disclosure',
  },
  {
    id: 'professional',
    title: 'Professional credentials',
    audience: 'Employers · marketplaces · vendor onboarding',
    problem: 'A verifier needs a qualification and specialty without receiving identity documents or unrelated personal history.',
    workflow: ['An issuer signs certification, specialty and status claims.', 'Holder discloses only the requested fields.', 'Verifier evaluates proof and issuer trust separately.'],
    disclosed: 'Certification, specialty and status where selected.',
    retained: 'Identity details, certification identifier and all unselected claims.',
    result: 'Attested claim verified; background checks and revocation remain out of scope.',
    status: 'PARTIAL' as const,
    href: '/credentials',
    cta: 'Open Credential Manager',
  },
  {
    id: 'supplier',
    title: 'Supplier eligibility',
    audience: 'Procurement · enterprise onboarding · consortiums',
    problem: 'Eligibility checks can expose commercial identifiers that are unrelated to the procurement requirement.',
    workflow: ['Issuer signs tier, jurisdiction and coverage claims.', 'Holder discloses only policy-required fields.', 'Verifier checks the presentation and configured issuer allowlist.'],
    disclosed: 'Procurement-relevant tier, jurisdiction and selected limits.',
    retained: 'Company name, registration number and private witness material.',
    result: 'Eligibility evidence verified within the configured trust policy.',
    status: 'PARTIAL' as const,
    href: '/use-cases',
    cta: 'Read the use-case guide',
  },
  {
    id: 'onboarding',
    title: 'Privacy-preserving onboarding',
    audience: 'Financial services · enterprise pilots',
    problem: 'Onboarding often collects every attribute up front, even when a later step only needs a narrow eligibility decision.',
    workflow: ['Credential and passport claims are issued by configured demo issuers.', 'Holder selects the minimum claims and predicates per step.', 'Each verification uses a fresh nonce and receives a separate result.'],
    disclosed: 'Step-specific claims or predicate results only.',
    retained: 'Raw values, income and age witnesses, and the complete credential.',
    result: 'A holder-controlled onboarding workflow with separate verification events.',
    status: 'PARTIAL' as const,
    href: '/passport',
    cta: 'Try the guided passport flow',
  },
  {
    id: 'integrity',
    title: 'Data integrity & inclusion',
    audience: 'Developers · data pipelines · audit trails',
    problem: 'A consumer may need to verify that a record belongs to a committed dataset without receiving the entire dataset.',
    workflow: ['Build a Poseidon Merkle tree over field elements.', 'Provide the leaf and inclusion path.', 'Verifier recomputes the root and checks the path independently.'],
    disclosed: 'A leaf, its index and the inclusion path.',
    retained: 'Other leaves and any data outside the committed set.',
    result: 'Inclusion verified against the claimed root.',
    status: 'PASS' as const,
    href: '/merkle',
    cta: 'Open Merkle Workbench',
  },
];

const statusVariant = { PASS: 'implemented', PARTIAL: 'warning' } as const;

export function UseCaseExplorer() {
  const firstUseCase = useCases[0]!;
  const [activeId, setActiveId] = useState(firstUseCase.id);
  const active = useCases.find((item) => item.id === activeId) ?? firstUseCase;

  return (
    <div className="grid gap-4 lg:grid-cols-[310px_1fr]">
      <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0" role="tablist" aria-label="Use cases">
        {useCases.map((item, index) => {
          const selected = item.id === active.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="use-case-panel"
              onClick={() => setActiveId(item.id)}
              className={cn(
                'min-w-[240px] rounded-xl border p-3 text-left transition-all lg:min-w-0',
                selected
                  ? 'border-primary/45 bg-primary/[0.075]'
                  : 'border-line bg-surface/50 hover:border-primary/25 hover:bg-surface/80',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={cn('mono text-[9px]', selected ? 'text-primary-strong' : 'text-faint')}>0{index + 1}</span>
                <Badge variant={statusVariant[item.status]}>{item.status}</Badge>
              </div>
              <div className="mt-2 text-[12px] font-semibold text-ink">{item.title}</div>
              <div className="mt-1 text-[9.5px] leading-snug text-faint">{item.audience}</div>
            </button>
          );
        })}
      </div>

      <div id="use-case-panel" role="tabpanel" className="rounded-xl border border-line bg-surface/55 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-primary-strong">{active.audience}</div>
            <h3 className="mt-1.5 text-[21px] font-semibold tracking-[-0.025em] text-ink">{active.title}</h3>
          </div>
          <Badge variant={statusVariant[active.status]}>{active.status === 'PASS' ? 'Implemented' : 'Partial · pilot'}</Badge>
        </div>

        <div className="mt-4 rounded-lg border border-line bg-bg-elevated/60 p-3">
          <div className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">Problem</div>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{active.problem}</p>
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-success/20 bg-success/[0.035] p-3">
            <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-success">
              <Eye className="h-3 w-3" /> Verifier learns
            </div>
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">{active.disclosed}</p>
          </div>
          <div className="rounded-lg border border-primary/20 bg-primary/[0.035] p-3">
            <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-primary-strong">
              <EyeOff className="h-3 w-3" /> Remains private
            </div>
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">{active.retained}</p>
          </div>
        </div>

        <div className="mt-4">
          <div className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">Protocol workflow</div>
          <ol className="mt-2 grid gap-1.5 sm:grid-cols-3">
            {active.workflow.map((step, index) => (
              <li key={step} className="rounded-lg border border-line bg-bg-elevated/55 p-2.5 text-[10px] leading-relaxed text-muted">
                <span className="mono mb-1 block text-[9px] text-primary-strong">0{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div className="flex items-start gap-2 text-[10.5px] text-muted">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
            <span><span className="font-medium text-ink">Result:</span> {active.result}</span>
          </div>
          <Link href={active.href} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary-strong hover:underline">
            {active.cta} <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-md border border-warning/20 bg-warning/[0.035] px-2.5 py-2 text-[9.5px] leading-relaxed text-faint">
          <Layers3 className="mt-0.5 h-3 w-3 shrink-0 text-warning" />
          <span>Proof validity establishes the defined cryptographic statement. It does not establish issuer trustworthiness, source-data truth, revocation status or real-world identity.</span>
        </div>
      </div>
    </div>
  );
}
