import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, FileText } from 'lucide-react';
import { docCategories, docs } from '@/content/docs';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Documentation',
  description:
    'RivicQ Protocol documentation: product overview, architecture, proof lifecycle, security model, audit, API, SDK, deployment and roadmap.',
};

const startHere = ['ZKP_CORE_IDEA', 'PRODUCT_OVERVIEW', 'PROTOCOL_ARCHITECTURE', 'SECURITY_MODEL', 'API_REFERENCE'];

export default function DocsIndexPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <BookOpen className="h-3.5 w-3.5" /> Documentation
          </>
        }
        badge={<Badge variant="neutral">{docs.length} documents</Badge>}
        title="Everything, including the inconvenient parts"
        description="Architecture and onboarding alongside the audit, threat model, known limitations and go-live checklist. Documents describe this repository as it is."
      />

      <div className="mt-6 space-y-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {startHere.map((slug, index) => {
            const doc = docs.find((entry) => entry.slug === slug)!;
            return (
              <Link
                key={slug}
                href={`/docs/${slug}`}
                className="group rounded-xl border border-line bg-surface/70 p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between">
                  <span className="mono text-2xs text-primary-strong">0{index + 1}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                </div>
                <div className="mt-2.5 text-sm font-medium text-ink">{doc.title}</div>
                <p className="mt-1 text-2xs leading-relaxed text-muted">{doc.description}</p>
              </Link>
            );
          })}
        </div>

        <div className="rounded-lg border border-warning/25 bg-warning/[0.05] px-4 py-3 text-2xs leading-relaxed text-muted">
          <span className="font-semibold text-warning">Read this first:</span> v0.2.0-pilot.1 has not been independently audited. The{' '}
          <Link href="/docs/PROTOCOL_AUDIT" className="text-primary-strong underline underline-offset-2">
            protocol audit
          </Link>{' '}
          documents the state of the repository as received, including the legacy prototype. The{' '}
          <Link href="/docs/GO_LIVE_CHECKLIST" className="text-primary-strong underline underline-offset-2">
            go-live checklist
          </Link>{' '}
          lists the blocking items for production.
        </div>

        {docCategories.map((category) => {
          const entries = docs.filter((doc) => doc.category === category);
          if (entries.length === 0) return null;
          return (
            <section key={category} className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-ink">{category}</h2>
                <span className="h-px flex-1 bg-line" />
                <span className="text-2xs tabular text-faint">{entries.length}</span>
              </div>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {entries.map((doc) => (
                  <Link
                    key={doc.slug}
                    href={`/docs/${doc.slug}`}
                    className="group flex flex-col rounded-xl border border-line bg-surface/60 p-4 transition-colors hover:border-primary/35"
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-faint" />
                      <span className="mono text-[9.5px] text-faint">{doc.slug}.md</span>
                    </div>
                    <div className="mt-2 text-xs font-semibold text-ink group-hover:text-primary-strong">{doc.title}</div>
                    <p className="mt-1 text-2xs leading-relaxed text-muted">{doc.description}</p>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
