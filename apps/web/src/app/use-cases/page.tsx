import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Eye, EyeOff, Layers, ShieldCheck } from 'lucide-react';
import { useCases } from '@/content/use-cases';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Use Cases',
  description:
    'Seven privacy-preserving verification workflows mapped to real prototype surfaces, with explicit evidence status, data revealed and data withheld.',
};

const badgeVariant = {
  PASS: 'implemented',
  PARTIAL: 'warning',
  PLANNED: 'planned',
} as const;

export default function UseCasesPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-8">
      <PageHeader
        kicker={<><Layers className="h-3.5 w-3.5" /> Use cases</>}
        badge={<Badge variant="neutral">Evidence-labelled</Badge>}
        title="Seven workflows. Honest boundaries."
        description="Each workflow maps to a working prototype surface and states what the verifier learns, what stays hidden and which steps are demonstration-only. PASS / PARTIAL / PLANNED describes this repository, not a compliance certification."
      />
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {useCases.map((useCase) => (
          <article key={useCase.id} className="rounded-xl border border-line bg-surface/70 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-2xs font-semibold uppercase tracking-[0.1em] text-primary-strong">{useCase.audience}</div>
                <h2 className="mt-1 text-base font-semibold text-ink">{useCase.title}</h2>
              </div>
              <Badge variant={badgeVariant[useCase.status]} dot>{useCase.status}</Badge>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">{useCase.problem}</p>

            <ol className="mt-3 space-y-1.5">
              {useCase.workflow.map((step, index) => (
                <li key={step} className="flex items-start gap-2 text-2xs leading-relaxed text-muted">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-line bg-black/20 text-[10px] font-semibold text-ink">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-line bg-black/20 p-2.5 text-2xs">
                <div className="flex items-center gap-1.5 font-semibold text-ink"><Eye className="h-3.5 w-3.5 text-success" /> Verifier learns</div>
                <p className="mt-1 leading-relaxed text-muted">{useCase.revealed}</p>
              </div>
              <div className="rounded-lg border border-line bg-black/20 p-2.5 text-2xs">
                <div className="flex items-center gap-1.5 font-semibold text-ink"><EyeOff className="h-3.5 w-3.5 text-primary-strong" /> Stays hidden</div>
                <p className="mt-1 leading-relaxed text-muted">{useCase.withheld}</p>
              </div>
            </div>

            <div className="mt-3 flex items-start gap-1.5 text-2xs leading-relaxed text-muted">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-strong" />
              <span><span className="font-medium text-ink">Mechanism:</span> {useCase.mechanism}</span>
            </div>
            <div className="mt-2 rounded-lg border border-line bg-black/20 px-2.5 py-2 text-2xs leading-relaxed text-muted">
              <span className="font-semibold text-ink">{useCase.status}:</span> {useCase.statusNote}
            </div>
            <Link href={useCase.href} className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary-strong hover:underline underline-offset-2">
              {useCase.cta} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
