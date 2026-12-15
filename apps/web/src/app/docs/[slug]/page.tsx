import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { marked } from 'marked';
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink } from 'lucide-react';
import { docs, docNeighbours, findDoc } from '@/content/docs';
import { rewriteDocLinks } from '@/lib/docs-links';
import { Badge } from '@/components/ui/Badge';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return docs.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const doc = findDoc(slug);
  if (!doc) return { title: 'Documentation' };
  return {
    title: doc.title,
    description: doc.description,
  };
}

async function loadMarkdown(slug: string): Promise<string | null> {
  try {
    return await readFile(path.join(process.cwd(), 'public', 'docs', `${slug}.md`), 'utf8');
  } catch {
    return null;
  }
}

export default async function DocPage({ params }: PageProps) {
  const { slug } = await params;
  const doc = findDoc(slug);
  if (!doc) notFound();
  const markdown = await loadMarkdown(doc.slug);
  const html = markdown ? rewriteDocLinks(marked.parse(markdown, { async: false }) as string) : null;
  const { previous, next } = docNeighbours(doc.slug);

  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-8">
      <div className="mb-5 flex items-center gap-2 text-2xs text-faint">
        <Link href="/docs" className="inline-flex items-center gap-1 hover:text-ink">
          <ArrowLeft className="h-3 w-3" /> Documentation
        </Link>
        <span>/</span>
        <span className="mono text-muted">{doc.slug}</span>
      </div>

      <div className="grid gap-8 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-[108px] space-y-5">
            <div>
              <div className="flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.12em] text-faint">
                <BookOpen className="h-3 w-3" /> Documents
              </div>
              <nav className="mt-2 max-h-[70vh] space-y-0.5 overflow-auto pr-1">
                {docs.map((entry) => (
                  <Link
                    key={entry.slug}
                    href={`/docs/${entry.slug}`}
                    className={`block truncate rounded px-2 py-1.5 text-[11px] transition-colors ${
                      entry.slug === doc.slug ? 'bg-primary/10 text-primary-strong' : 'text-muted hover:bg-white/[0.03] hover:text-ink'
                    }`}
                    title={entry.title}
                  >
                    {entry.title}
                  </Link>
                ))}
              </nav>
            </div>
            <div className="rounded-lg border border-line bg-surface/60 p-3 text-2xs leading-relaxed text-faint">
              Applies to <span className="text-muted">v0.2.0-pilot.1</span>. Documents describe this repository, not aspirational
              capabilities.
            </div>
          </div>
        </aside>

        <article className="min-w-0">
          <header className="border-b border-line pb-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">{doc.category}</Badge>
              <span className="mono text-[10px] text-faint">docs/{doc.slug}.md</span>
            </div>
            <h1 className="mt-2.5 text-2xl font-semibold tracking-[-0.02em] text-ink">{doc.title}</h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">{doc.description}</p>
          </header>

          {html ? (
            <div className="prose-rivicq mt-6 max-w-none" dangerouslySetInnerHTML={{ __html: html }} />
          ) : (
            <div className="mt-6 rounded-xl border border-warning/25 bg-warning/[0.05] p-5 text-sm text-muted">
              This document has not been published in this build. Run <span className="mono text-ink">npm run build</span> from the
              repository root so the docs sync step populates <span className="mono text-ink">public/docs</span>.
            </div>
          )}

          <div className="mt-10 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            <a
              href={`https://github.com/RivicQ/rivicq-protocol/blob/main/docs/${doc.slug}.md`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-2xs text-faint hover:text-ink"
            >
              Edit on GitHub <ExternalLink className="h-3 w-3" />
            </a>
            <div className="flex gap-2">
              {previous ? (
                <Link
                  href={`/docs/${previous.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-2xs text-muted hover:border-primary/40 hover:text-ink"
                >
                  <ArrowLeft className="h-3 w-3" /> {previous.title}
                </Link>
              ) : null}
              {next ? (
                <Link
                  href={`/docs/${next.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-2xs text-muted hover:border-primary/40 hover:text-ink"
                >
                  {next.title} <ArrowRight className="h-3 w-3" />
                </Link>
              ) : null}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
