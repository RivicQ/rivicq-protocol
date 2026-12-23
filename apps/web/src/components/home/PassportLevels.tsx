'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BadgeCheck, Fingerprint, LockKeyhole, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';

interface PassportLevel {
  level: number;
  name: string;
  description: string;
  minAttestations: number;
  minPredicateCommitments: number;
  minPredicateProofs: number;
  minDistinctPredicateClaims: number;
  confidentialRequired: boolean;
  maxValidityDays: number;
}

export function PassportLevels({ levels }: { levels: PassportLevel[] }) {
  const [level, setLevel] = useState(2);
  const policy = levels.find((candidate) => candidate.level === level) ?? levels[0]!;

  return (
    <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
      <div className="rounded-2xl border border-line-strong bg-surface/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">Passport level</div>
          <Badge variant="warning">Demo issuer keys</Badge>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5" role="group" aria-label="Select Privacy Passport level">
          {levels.map((candidate) => {
            const active = candidate.level === level;
            return (
              <button
                key={candidate.level}
                type="button"
                onClick={() => setLevel(candidate.level)}
                aria-pressed={active}
                className={cn(
                  'rounded-lg border px-1 py-2 text-center transition-colors',
                  active ? 'border-primary/55 bg-primary/[0.1]' : 'border-line bg-bg-elevated/55 hover:border-primary/25',
                )}
              >
                <span className={cn('mono block text-[13px] font-semibold', active ? 'text-primary-strong' : 'text-muted')}>L{candidate.level}</span>
                <span className="mt-0.5 block truncate text-[8px] uppercase tracking-[0.04em] text-faint">{candidate.name}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 rounded-xl border border-line bg-bg-elevated/70 p-3">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-primary/35 bg-primary/[0.08]">
                <Fingerprint className="h-4 w-4 text-primary-strong" />
              </span>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink">Privacy Passport</div>
                <div className="mono text-[8.5px] text-faint">did:key:z6Mk…holder</div>
              </div>
            </div>
            <div className="text-right">
              <div className="mono text-[15px] font-semibold text-primary-strong">L{policy.level}</div>
              <div className="text-[8px] uppercase tracking-[0.1em] text-faint">{policy.name}</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-md border border-line/70 bg-surface/50 px-2.5 py-2">
              <div className="text-[8px] uppercase tracking-[0.1em] text-faint">Issuer attestations</div>
              <div className="mono mt-1 text-[12px] text-ink">{policy.minAttestations === 0 ? 'self-asserted' : `≥ ${policy.minAttestations}`}</div>
            </div>
            <div className="rounded-md border border-line/70 bg-surface/50 px-2.5 py-2">
              <div className="text-[8px] uppercase tracking-[0.1em] text-faint">Predicate proofs</div>
              <div className="mono mt-1 text-[12px] text-ink">{policy.minPredicateProofs === 0 ? 'optional' : `≥ ${policy.minPredicateProofs}`}</div>
            </div>
            <div className="rounded-md border border-line/70 bg-surface/50 px-2.5 py-2">
              <div className="text-[8px] uppercase tracking-[0.1em] text-faint">Distinct claims</div>
              <div className="mono mt-1 text-[12px] text-ink">{policy.minDistinctPredicateClaims === 0 ? 'not required' : `≥ ${policy.minDistinctPredicateClaims}`}</div>
            </div>
            <div className="rounded-md border border-line/70 bg-surface/50 px-2.5 py-2">
              <div className="text-[8px] uppercase tracking-[0.1em] text-faint">Sealed reference</div>
              <div className="mono mt-1 text-[12px] text-ink">{policy.confidentialRequired ? 'required' : 'not required'}</div>
            </div>
          </div>
          <div className="mt-3 space-y-1.5">
            {[
              { label: 'Holder binding', value: 'did:key + key possession', shown: true },
              { label: 'Disclosed claims', value: policy.level >= 2 ? 'country + predicate results' : 'selected claims only', shown: true },
              { label: 'Raw age / income', value: 'stays in holder vault', shown: false },
              { label: 'Full credential', value: 'never transmitted', shown: false },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-3 rounded-md border border-line/50 px-2.5 py-1.5">
                <span className="text-[9.5px] text-faint">{row.label}</span>
                <span className={cn('mono flex items-center gap-1 text-[8.5px]', row.shown ? 'text-success' : 'text-primary-strong')}>
                  {row.shown ? <ShieldCheck className="h-2.5 w-2.5" /> : <LockKeyhole className="h-2.5 w-2.5" />}
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-3 text-[9.5px] leading-relaxed text-faint">
          Passport levels describe protocol requirements, not a guarantee of real-world identity. Demo issuers are public and
          L3 sealed-claims currently uses a local research simulation.
        </p>
      </div>

      <div className="flex flex-col rounded-2xl border border-line-strong bg-surface/55 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-primary-strong">Level {policy.level} · {policy.name}</div>
          <Badge variant={policy.level === 3 ? 'experimental' : 'implemented'}>{policy.level === 3 ? 'Research path' : 'Implemented'}</Badge>
        </div>
        <h3 className="mt-3 text-[22px] font-semibold tracking-[-0.025em] text-ink">{policy.description}</h3>
        <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
          {policy.level === 0
            ? 'A pseudonymous session can bind claims to a holder key without issuer attestation. It is useful for explicit self-assertion and demonstrations — not trusted eligibility.'
            : policy.level === 1
              ? 'One trusted issuer attests the claims root. Selective disclosure limits what the verifier sees, while issuer trust remains a separate policy decision.'
              : policy.level === 2
                ? 'Issuer-bound Pedersen commitments let the holder prove thresholds in range. The verifier gets a predicate result, not the raw value or opening.'
                : 'A multi-issuer quorum plus at least two predicate proofs supports higher-assurance pilot flows. Confidential claims are simulated locally, not executed by the Arcium network.'}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-line bg-bg-elevated/55 p-3">
            <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
              <BadgeCheck className="h-3 w-3" /> Verification path
            </div>
            <div className="mt-1.5 text-[10.5px] text-muted">Issuer checks → disclosure openings → holder proof → nonce → level policy</div>
          </div>
          <div className="rounded-lg border border-line bg-bg-elevated/55 p-3">
            <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
              <ShieldCheck className="h-3 w-3" /> Validity window
            </div>
            <div className="mt-1.5 text-[10.5px] text-muted">At most {policy.maxValidityDays} days in the current policy. Revocation is not implemented.</div>
          </div>
        </div>

        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          <Link href="/passport" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[11.5px] font-medium text-white transition-colors hover:bg-primary-strong">
            Explore Privacy Passport <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link href="/docs/PRIVACY_PASSPORT" className="inline-flex h-9 items-center rounded-lg border border-line-strong bg-surface px-3.5 text-[11.5px] font-medium text-muted transition-colors hover:text-ink">
            Read the specification
          </Link>
        </div>
      </div>
    </div>
  );
}
