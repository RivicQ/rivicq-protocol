'use client';

import { useState } from 'react';
import { ArrowRight, Check, Database, Eye, EyeOff, FileWarning, ShieldCheck, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';

const modes = [
  { id: 'conventional', label: 'Conventional verification' },
  { id: 'rivicq', label: 'Privacy-preserving verification' },
] as const;

const conventionalFields = [
  { label: 'Full name', value: 'A. Example' },
  { label: 'Date of birth', value: '1988-04-12' },
  { label: 'Home address', value: 'Example Street 14' },
  { label: 'Document number', value: 'ID-8829-...' },
  { label: 'Membership tier', value: 'gold' },
];

const privacyFields = [
  { label: 'Required condition', value: 'age ≥ 18' },
  { label: 'Deliberately disclosed', value: 'country = DE' },
  { label: 'Proof binding', value: 'fresh nonce' },
];

export function PrivacyComparison() {
  const [mode, setMode] = useState<'conventional' | 'rivicq'>('conventional');
  const privacy = mode === 'rivicq';

  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong bg-surface/55">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">
          <LayersIcon />
          Disclosure comparison
        </div>
        <div className="flex rounded-lg border border-line bg-bg/60 p-0.5" role="group" aria-label="Verification comparison mode">
          {modes.map((item) => {
            const selected = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                aria-pressed={selected}
                className={cn(
                  'rounded-[6px] px-2.5 py-1.5 text-[10.5px] font-medium transition-colors sm:px-3',
                  selected ? 'bg-surface text-ink shadow-sm' : 'text-faint hover:text-muted',
                )}
              >
                {item.id === 'conventional' ? 'Conventional' : 'RivicQ'}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[1fr_auto_1fr]">
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg border', privacy ? 'border-success/30 bg-success/[0.08] text-success' : 'border-warning/30 bg-warning/[0.08] text-warning')}>
                {privacy ? <ShieldCheck className="h-4 w-4" /> : <FileWarning className="h-4 w-4" />}
              </span>
              <div>
                <div className="text-[13px] font-semibold text-ink">{privacy ? 'Minimal presentation' : 'Complete record'}</div>
                <div className="text-[10px] text-faint">{privacy ? 'Prove the condition, not the person' : 'A familiar over-disclosure pattern'}</div>
              </div>
            </div>
            <span className={cn('rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em]', privacy ? 'border-success/30 text-success' : 'border-warning/30 text-warning')}>
              {privacy ? 'Minimum necessary' : 'Full disclosure'}
            </span>
          </div>

          <div className="mt-4 min-h-[208px] rounded-xl border border-line bg-bg-elevated/75 p-3">
            <div className="flex items-center justify-between border-b border-line pb-2.5">
              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">
                <UserRound className="h-3.5 w-3.5" />
                {privacy ? 'Presentation payload' : 'Identity document'}
              </div>
              <div className={cn('h-1.5 w-1.5 rounded-full', privacy ? 'bg-success' : 'bg-warning')} />
            </div>
            <div className="mt-2 space-y-1.5">
              {(privacy ? privacyFields : conventionalFields).map((field) => (
                <div key={field.label} className="flex items-center justify-between gap-3 rounded-md border border-line/70 bg-surface/45 px-2.5 py-1.5">
                  <span className="text-[10.5px] text-faint">{field.label}</span>
                  <span className="mono max-w-[55%] truncate text-[10px] text-ink">{field.value}</span>
                </div>
              ))}
              {!privacy ? (
                <div className="flex items-center justify-between gap-3 rounded-md border border-dashed border-warning/25 bg-warning/[0.035] px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5 text-[10.5px] text-warning"><Eye className="h-3 w-3" /> Verifier receives</span>
                  <span className="text-[10px] text-muted">everything above</span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-md border border-dashed border-success/25 bg-success/[0.035] px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5 text-[10.5px] text-success"><Check className="h-3 w-3" /> Condition result</span>
                  <span className="text-[10px] text-muted">verified · nonce bound</span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-lg border border-line bg-surface/45 px-3 py-2 text-[10.5px] leading-relaxed text-muted">
            {privacy ? <EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" /> : <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />}
            {privacy
              ? 'The full vault, date of birth, exact age and unrelated claims remain within the holder boundary.'
              : 'The verifier receives and may need to store far more personal data than the decision requires.'}
          </div>
        </div>

        <div className="hidden items-center justify-center border-x border-line px-4 lg:flex">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/30 bg-primary/[0.08] text-primary-strong">
            <ArrowRight className="h-4 w-4" />
          </div>
        </div>

        <div className="border-t border-line p-4 sm:p-5 lg:border-t-0">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">What changes</div>
          <div className="mt-3 space-y-3">
            {[
              {
                title: 'Excessive data sharing',
                detail: 'A decision that needs one condition no longer requires a complete personal record.',
              },
              {
                title: 'Repeated exposure',
                detail: 'Each verification can use a fresh presentation instead of resending the same credential everywhere.',
              },
              {
                title: 'Unneeded central storage',
                detail: 'The verifier keeps the proof result and disclosed minimum, not a reusable copy of the entire credential.',
              },
            ].map((item, index) => (
              <div key={item.title} className="flex gap-3">
                <span className="mono mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/[0.07] text-[9px] text-primary-strong">
                  0{index + 1}
                </span>
                <div>
                  <div className="text-[11.5px] font-medium text-ink">{item.title}</div>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 border-t border-line pt-3 text-[10px] leading-relaxed text-faint">
            Illustrative comparison. Not every conventional identity system over-shares in exactly this way. Proof validity is
            separate from issuer trust and source-data accuracy.
          </p>
        </div>
      </div>
    </div>
  );
}

function LayersIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 1.5 14 5 8 8.5 2 5l6-3.5Z" stroke="currentColor" strokeWidth="1.2" />
      <path d="m2 8 6 3.5L14 8M2 11l6 3.5L14 11" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
