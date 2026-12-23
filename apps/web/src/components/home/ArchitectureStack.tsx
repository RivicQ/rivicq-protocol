'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, Braces, Boxes, Code2, Layers, LockKeyhole, ServerCog, ShieldCheck, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';

const layers = [
  {
    id: 'web',
    name: 'Web application',
    tech: 'Next.js 16 · React 19',
    layer: 'Experience',
    status: 'Controlled pilot',
    tone: 'implemented' as const,
    icon: Layers,
    detail: 'Guided workbenches for passports, credentials, disclosure, proofs, Merkle trees, verification and documentation. Private wallet material stays in the session.',
    href: '/architecture',
  },
  {
    id: 'sdk',
    name: 'TypeScript SDK',
    tech: '@rivicq/protocol-sdk',
    layer: 'Integration',
    status: 'Source available',
    tone: 'experimental' as const,
    icon: Code2,
    detail: 'Typed client for challenges, proofs, credentials, passports, Merkle and confidential research routes. npm publication is pending release approval.',
    href: '/docs/SDK_GUIDE',
  },
  {
    id: 'api',
    name: 'API services',
    tech: '/api/v1 · 19 routes',
    layer: 'Service boundary',
    status: 'Implemented',
    tone: 'implemented' as const,
    icon: ServerCog,
    detail: 'Schema-validated, rate-limited verification endpoints with request IDs, single-use challenges and structured errors. Core demo endpoints are public.',
    href: '/api',
  },
  {
    id: 'verification',
    name: 'Verification layer',
    tech: 'Independent verifier',
    layer: 'Verification',
    status: 'Implemented',
    tone: 'implemented' as const,
    icon: ShieldCheck,
    detail: 'Re-parses artifacts and validates signatures, proofs, nonce binding and configured issuer policy. It does not trust a frontend-generated valid flag.',
    href: '/explorer',
  },
  {
    id: 'credentials',
    name: 'Credential workflows',
    tech: '@rivicq/protocol-core',
    layer: 'Protocol',
    status: 'Experimental',
    tone: 'experimental' as const,
    icon: Braces,
    detail: 'Signed attributes root, Merkle disclosure openings and nonce-bound holder proof. No production issuer onboarding, revocation or tenant lifecycle yet.',
    href: '/disclosure',
  },
  {
    id: 'passport',
    name: 'Privacy Passport',
    tech: 'Levels L0–L3',
    layer: 'Protocol',
    status: 'Experimental',
    tone: 'experimental' as const,
    icon: Sparkles,
    detail: 'Issuer attestations, selective disclosure, issuer-bound range predicates, multi-issuer quorum and a local sealed-claims simulation.',
    href: '/passport',
  },
  {
    id: 'core',
    name: 'Core cryptographic engine',
    tech: '@rivicq/protocol-core',
    layer: 'Protocol',
    status: 'Implemented primitives',
    tone: 'implemented' as const,
    icon: Boxes,
    detail: 'Schnorr knowledge proofs, CDS94 range proofs, Pedersen commitments, Poseidon Merkle trees, ECIES and strict artifact validation in TypeScript.',
    href: '/studio',
  },
];

const groups = [
  { title: 'Experience & integration', ids: ['web', 'sdk'] },
  { title: 'Service & verification', ids: ['api', 'verification'] },
  { title: 'Protocol core', ids: ['credentials', 'passport', 'core'] },
];

export function ArchitectureStack() {
  const [selectedId, setSelectedId] = useState('web');
  const selected = layers.find((layer) => layer.id === selectedId) ?? layers[0]!;
  const SelectedIcon = selected.icon;

  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong bg-surface/50">
      <div className="grid lg:grid-cols-[1fr_330px]">
        <div className="relative p-4 sm:p-6">
          <div className="pointer-events-none absolute inset-0 home-fine-grid opacity-40" aria-hidden="true" />
          <div className="relative space-y-3">
            {groups.map((group, groupIndex) => (
              <div key={group.title}>
                <div className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.12em] text-faint">
                  <span className="mono text-primary-strong">0{groupIndex + 1}</span> {group.title}
                </div>
                <div className={cn('mt-2 grid gap-2', group.ids.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
                  {group.ids.map((id) => {
                    const layer = layers.find((candidate) => candidate.id === id)!;
                    const Icon = layer.icon;
                    const active = selected.id === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedId(id)}
                        aria-pressed={active}
                        className={cn(
                          'flex min-h-[78px] flex-col rounded-xl border p-3 text-left transition-all',
                          active ? 'border-primary/55 bg-primary/[0.085]' : 'border-line bg-bg-elevated/60 hover:border-primary/30 hover:bg-surface',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg border', active ? 'border-primary/40 bg-primary/10 text-primary-strong' : 'border-line text-faint')}>
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <Badge variant={layer.tone}>{layer.status}</Badge>
                        </div>
                        <span className="mt-2 text-[11.5px] font-semibold leading-tight text-ink">{layer.name}</span>
                        <span className="mono mt-1 text-[8.5px] text-faint">{layer.tech}</span>
                      </button>
                    );
                  })}
                </div>
                {groupIndex < groups.length - 1 ? (
                  <div className="mt-2 flex justify-center text-line-strong" aria-hidden="true">
                    <ArrowDown className="h-3.5 w-3.5" />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          <div className="relative mt-4 flex items-center gap-2 rounded-lg border border-primary/25 bg-primary/[0.04] px-3 py-2 text-[9.5px] text-muted">
            <LockKeyhole className="h-3.5 w-3.5 shrink-0 text-primary-strong" />
            Witness boundary: private values, salts, blindings and holder keys remain on the holder side. Verification uses public artifacts.
          </div>
        </div>

        <aside className="border-t border-line bg-bg-elevated/65 p-5 lg:border-l lg:border-t-0" aria-live="polite">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/[0.08] text-primary-strong">
              <SelectedIcon className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">{selected.layer}</div>
              <div className="text-[12px] font-semibold text-ink">{selected.name}</div>
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">{selected.detail}</p>
          <div className="mt-3 rounded-lg border border-line bg-surface/55 px-3 py-2">
            <div className="mono text-[9px] text-faint">implementation</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="mono text-[9.5px] text-muted">{selected.tech}</span>
              <Badge variant={selected.tone}>{selected.status}</Badge>
            </div>
          </div>
          <Link href={selected.href} className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium text-primary-strong hover:underline">
            Open related surface <ArrowRight className="h-3 w-3" />
          </Link>
          <div className="mt-5 border-t border-line pt-3 text-[9px] leading-relaxed text-faint">
            Implemented means code exists and is exercised by the product or tests. It does not mean independently audited,
            certified or production-hardened.
          </div>
        </aside>
      </div>
    </div>
  );
}
