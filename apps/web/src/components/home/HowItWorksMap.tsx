'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Split,
  Workflow,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const nodes = [
  {
    id: 'issuer',
    label: 'Issuer',
    short: 'Attests source claims',
    description: 'A configured issuer signs the credential. The verifier later decides whether that issuer is trusted for this policy.',
    status: 'Implemented with demo issuers',
    icon: BadgeCheck,
    href: '/docs/PROTOCOL_ARCHITECTURE',
  },
  {
    id: 'credential',
    label: 'Credential',
    short: 'Signed claim set',
    description: 'The credential binds issuer attestations, holder public key, DID and a Merkleized attributes root.',
    status: 'Implemented',
    icon: KeyRound,
    href: '/credentials',
  },
  {
    id: 'holder',
    label: 'Holder',
    short: 'Controls the vault',
    description: 'The holder keeps the credential and private opening material in the session wallet. Nothing is persisted by the app.',
    status: 'Session-only by design',
    icon: Fingerprint,
    href: '/identity',
  },
  {
    id: 'boundary',
    label: 'Private data boundary',
    short: 'Witnesses stay local',
    description: 'Attribute values, salts, blindings and holder keys must remain on the holder side. The verifier receives none of them.',
    status: 'Core privacy boundary',
    icon: LockKeyhole,
    href: '/docs/SECURITY_MODEL',
  },
  {
    id: 'proof',
    label: 'Proof engine',
    short: 'Generates the proof',
    description: 'Local code constructs the cryptographic presentation: holder proof, selected Merkle openings and range proofs.',
    status: 'Implemented · real artifacts',
    icon: Workflow,
    href: '/studio',
  },
  {
    id: 'disclosure',
    label: 'Selective disclosure',
    short: 'Choose the minimum',
    description: 'The holder chooses which claims or predicates the verifier may learn for this specific request.',
    status: 'Implemented · demo issuer',
    icon: Split,
    href: '/disclosure',
  },
  {
    id: 'challenge',
    label: 'Challenge',
    short: 'Fresh nonce',
    description: 'A verifier challenge binds the presentation to this session and limits replay. The API can issue a single-use challenge.',
    status: 'Implemented · per-instance store',
    icon: Sparkles,
    href: '/api#challenges',
  },
  {
    id: 'verifier',
    label: 'Verifier',
    short: 'Independent checks',
    description: 'The verifier re-parses artifacts and checks signatures, proofs, holder binding, nonce and policy for itself.',
    status: 'Implemented',
    icon: ShieldCheck,
    href: '/explorer',
  },
  {
    id: 'trust',
    label: 'Trust policy',
    short: 'Configured allowlist',
    description: 'Issuer keys, required level and accepted context are deployment policy. They are distinct from cryptographic validity.',
    status: 'Configurable · limitations apply',
    icon: CheckCircle2,
    href: '/docs/THREAT_MODEL',
  },
  {
    id: 'result',
    label: 'Verification result',
    short: 'Minimum disclosed',
    description: 'The outcome states what was verified and what was disclosed — without implying that source data or identity is universally true.',
    status: 'Implemented',
    icon: CheckCircle2,
    href: '/docs/PROOF_LIFECYCLE',
  },
] as const;

const lanes = [
  { label: '1 · Credential issuance', ids: ['issuer', 'credential'], direction: 'Issuer → Holder' },
  { label: '2 · Holder-side operations', ids: ['holder', 'boundary', 'disclosure', 'proof'], direction: 'Minimum claim selection → proof generation' },
  { label: '3 · Verification request', ids: ['challenge', 'verifier'], direction: 'Verifier → Holder: request + nonce' },
  { label: '4 · Verification & result', ids: ['trust', 'result'], direction: 'Proof → independent checks → outcome' },
] as const;

export function HowItWorksMap() {
  const [selected, setSelected] = useState<(typeof nodes)[number]['id']>('issuer');
  const selectedNode = nodes.find((node) => node.id === selected) ?? nodes[0];
  const Icon = selectedNode.icon;

  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong bg-surface/55">
      <div className="grid lg:grid-cols-[1fr_340px]">
        <div className="relative p-4 sm:p-6">
          <div className="pointer-events-none absolute inset-0 home-dot-grid opacity-30" aria-hidden="true" />
          <div className="relative space-y-4">
            {lanes.map((lane) => (
              <div key={lane.label}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">{lane.label}</div>
                  <div className="mono text-[9px] text-faint/80">{lane.direction}</div>
                </div>
                <div className="mt-2 flex flex-wrap items-stretch gap-1.5">
                  {lane.ids.map((id, index) => {
                    const node = nodes.find((candidate) => candidate.id === id)!;
                    const NodeIcon = node.icon;
                    const active = selected === id;
                    return (
                      <div key={id} className="flex min-w-0 flex-1 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelected(id)}
                          aria-pressed={active}
                          className={cn(
                            'group flex min-h-[66px] w-full min-w-[128px] items-start gap-2.5 rounded-xl border p-2.5 text-left transition-all',
                            active
                              ? 'border-primary/55 bg-primary/[0.09] shadow-[0_0_0_1px_rgba(124,77,219,0.12)]'
                              : 'border-line bg-bg-elevated/70 hover:border-primary/35 hover:bg-surface',
                          )}
                        >
                          <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border', active ? 'border-primary/40 bg-primary/10 text-primary-strong' : 'border-line text-faint group-hover:text-muted')}>
                            <NodeIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[11.5px] font-medium leading-tight text-ink">{node.label}</span>
                            <span className="mt-1 block text-[9.5px] leading-snug text-faint">{node.short}</span>
                          </span>
                        </button>
                        {index < lane.ids.length - 1 ? (
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-line-strong" aria-hidden="true" />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="relative mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-[9px] text-faint">
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-success" /> implemented</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-warning" /> configurable / limits</span>
            <span className="inline-flex items-center gap-1.5"><ArrowRight className="h-3 w-3" /> selected direction of information</span>
          </div>
        </div>

        <aside className="border-t border-line bg-bg-elevated/60 p-5 lg:border-l lg:border-t-0" aria-live="polite">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-primary-strong">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/[0.08]">
              <Icon className="h-4 w-4" />
            </span>
            Component detail
          </div>
          <h3 className="mt-4 text-[20px] font-semibold tracking-[-0.025em] text-ink">{selectedNode.label}</h3>
          <p className="mt-2 text-[11.5px] leading-relaxed text-muted">{selectedNode.description}</p>
          <div className="mt-4 rounded-lg border border-line bg-surface/60 px-3 py-2">
            <div className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">Implementation</div>
            <div className="mt-1 text-[10.5px] text-muted">{selectedNode.status}</div>
          </div>
          <Link href={selectedNode.href} className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium text-primary-strong hover:underline">
            Inspect this component <ArrowRight className="h-3 w-3" />
          </Link>
          <div className="mt-5 border-t border-line pt-3">
            <div className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">Explore every component</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {nodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelected(node.id)}
                  className={cn(
                    'rounded-full border px-2 py-1 text-[9.5px] transition-colors',
                    selected === node.id ? 'border-primary/40 bg-primary/10 text-primary-strong' : 'border-line text-faint hover:text-muted',
                  )}
                >
                  {node.label}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
