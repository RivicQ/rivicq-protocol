import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Braces } from 'lucide-react';
import { apiEndpoints, apiGroups, commonHeaders } from '@/content/api';
import { errorCodes } from '@/content/protocol';
import { Badge } from '@/components/ui/Badge';
import { Callout } from '@/components/ui/Callout';
import { PageHeader, Section } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'API Reference',
  description: 'RivicQ Protocol API v1 endpoints, request shapes, response fields, headers and error taxonomy.',
};

const byId = new Map(apiEndpoints.map((endpoint) => [endpoint.id, endpoint]));

export default function ApiReferencePage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Braces className="h-3.5 w-3.5" /> API reference
          </>
        }
        badge={<Badge variant="neutral">v1</Badge>}
        title="A deliberately small verification surface"
        description="Eight endpoints. Public artifacts in, verdicts out. No witness upload, no artifact storage, no account system."
        actions={
          <Link
            href="/playground"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Try live requests <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="mt-6 space-y-8">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="text-2xs uppercase tracking-[0.1em] text-faint">Base path</div>
            <div className="mono mt-1.5 text-sm text-ink">/api/v1</div>
          </div>
          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="text-2xs uppercase tracking-[0.1em] text-faint">Body limit</div>
            <div className="mt-1.5 text-sm text-ink">96 KiB</div>
          </div>
          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="text-2xs uppercase tracking-[0.1em] text-faint">Rate limit</div>
            <div className="mt-1.5 text-sm text-ink">60 req/min · per instance</div>
          </div>
        </div>

        {apiGroups.map((group) => (
          <Section key={group.title} title={group.title}>
            <div className="space-y-3">
              {group.ids.map((id) => {
                const endpoint = byId.get(id);
                if (!endpoint) return null;
                return (
                  <div key={id} className="rounded-xl border border-line bg-surface/60 p-4" id={id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={endpoint.method === 'GET' ? 'info' : 'brand'}>{endpoint.method}</Badge>
                      <span className="mono text-xs text-ink">{endpoint.path}</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{endpoint.summary}</p>
                    {endpoint.notes ? <p className="mt-1.5 text-2xs leading-relaxed text-warning/90">{endpoint.notes}</p> : null}
                    <div className="mt-3 grid gap-3 lg:grid-cols-2">
                      <div>
                        <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Request body</div>
                        <pre className="mono mt-1.5 max-h-56 overflow-auto rounded-lg border border-line bg-[#07070c] p-3 text-[10.5px] leading-relaxed text-[#c9c9dd]">
                          {endpoint.body ?? '// no request body'}
                        </pre>
                      </div>
                      <div>
                        <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Response fields</div>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted">{endpoint.response}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>
        ))}

        <Section title="Headers">
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-surface-2 text-2xs uppercase tracking-[0.08em] text-faint">
                <tr>
                  <th className="px-3 py-2.5">Header</th>
                  <th className="px-3 py-2.5">Value</th>
                  <th className="px-3 py-2.5">Applies to</th>
                </tr>
              </thead>
              <tbody>
                {commonHeaders.map((header) => (
                  <tr key={header.name} className="border-t border-line">
                    <td className="mono px-3 py-2.5 text-[11px] text-ink">{header.name}</td>
                    <td className="px-3 py-2.5 text-muted">{header.value}</td>
                    <td className="px-3 py-2.5 text-faint">{header.applies}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Error codes" description="Errors are structured; messages never echo witness material.">
          <div className="grid gap-2 md:grid-cols-2">
            {errorCodes.map((entry) => (
              <div key={entry.code} className="flex items-start justify-between gap-3 rounded-lg border border-line bg-surface/60 px-3 py-2">
                <div>
                  <div className="mono text-[11px] text-ink">{entry.code}</div>
                  <div className="mt-0.5 text-2xs text-muted">{entry.meaning}</div>
                </div>
                <span className="shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] tabular text-faint">{entry.status}</span>
              </div>
            ))}
          </div>
        </Section>

        <Callout variant="info" title="Authentication is opt-in on external-service routes">
          eIDAS and TON routes can require an API key or OIDC bearer token and fail closed when the gate is enabled without
          configuration. The core demo API remains public by design. Do not expose demo issuance or commitment opening as a
          production authorisation boundary.
        </Callout>
      </div>
    </div>
  );
}
