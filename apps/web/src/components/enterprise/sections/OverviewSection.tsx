'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Circle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { api } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import type { OverviewData } from '../types';
import { Empty, ErrorNote, LoadingBlock, Mono, Table } from '../ui';

function StatTile({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <Card>
      <div className="p-4">
        <div className="text-2xs font-semibold uppercase tracking-[0.1em] text-faint">{label}</div>
        <div className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink">{value}</div>
        {hint ? <div className="mt-0.5 text-2xs text-faint">{hint}</div> : null}
      </div>
    </Card>
  );
}

export function OverviewSection() {
  const { session, can } = useEnterprise();
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api<OverviewData>('/org'));
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) return <LoadingBlock label="Loading workspace overview…" />;
  if (error && !data) return <ErrorNote error={error} />;
  if (!data) return null;

  const usageByMetric = new Map(data.usage.map((item) => [item.metric, item]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Signed in as <span className="font-medium text-ink">{session?.user.name}</span> ({session?.user.email}) in{' '}
          <span className="font-medium text-ink">{data.organization.name}</span>.
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {error ? <ErrorNote error={error} /> : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Issuers" value={data.counts.issuers} hint={`${data.counts.activeKeys} active signing key(s)`} />
        <StatTile label="Trust policies" value={data.counts.policies} hint="Draft and published" />
        <StatTile label="Verifiers" value={data.counts.verifiers} />
        <StatTile label="Credentials" value={data.counts.credentials} hint="Active, revoked and expired" />
        <StatTile label="Members" value={data.counts.members} />
        <StatTile label="Challenges" value={data.counts.challenges} hint="Single-use verification nonces" />
        <StatTile label="Verifications today" value={usageByMetric.get('verification')?.count ?? 0} hint={usageByMetric.get('verification')?.limit ? `Limit ${usageByMetric.get('verification')?.limit}` : undefined} />
        <StatTile label="Issuances today" value={usageByMetric.get('issuance')?.count ?? 0} hint={usageByMetric.get('issuance')?.limit ? `Limit ${usageByMetric.get('issuance')?.limit}` : undefined} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <Card>
          <CardHeader title="Pilot setup checklist" description="A quick path from an empty organisation to a verified presentation." />
          <CardBody className="space-y-2">
            {data.setup.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="flex items-center gap-2.5 rounded-lg border border-line bg-surface-2/40 px-3 py-2.5 text-xs text-ink transition-colors hover:border-primary/40"
              >
                {item.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" /> : <Circle className="h-4 w-4 shrink-0 text-faint" />}
                <span className={item.done ? 'text-muted line-through' : 'font-medium'}>{item.label}</span>
                <ArrowRight className="ml-auto h-3.5 w-3.5 text-faint" />
              </Link>
            ))}
            <p className="pt-1 text-2xs leading-relaxed text-faint">
              The setup order is a guide, not a gate. Issuing a credential requires an active issuer and an available encrypted master key
              (RIVICQ_ENTERPRISE_MASTER_KEY) so the attribute vault can be encrypted for one-time delivery.
            </p>
          </CardBody>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Daily usage" description="Per-organisation counters reset at UTC midnight." />
            <CardBody className="space-y-3">
              {data.usage.map((item) => {
                const pct = item.limit ? Math.min(100, Math.round((item.count / item.limit) * 100)) : null;
                return (
                  <div key={item.metric}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium capitalize text-ink">{item.metric}</span>
                      <span className="text-muted">
                        {item.count}
                        {item.limit !== null ? ` / ${item.limit}` : ' · unlimited'}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <div
                        className={`h-full rounded-full ${pct !== null && pct >= 90 ? 'bg-danger' : 'bg-primary-strong'}`}
                        style={{ width: pct === null ? '8%' : `${Math.max(2, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardBody>
          </Card>

          {can('audit.read') ? (
            <Card>
              <CardHeader
                title="Recent activity"
                action={
                  <Link href="/enterprise/audit" className="text-2xs font-medium text-primary-strong hover:underline">
                    Open audit log
                  </Link>
                }
              />
              {data.recentAudit.length === 0 ? (
                <Empty>No audit events yet.</Empty>
              ) : (
                <Table headers={['When', 'Action', 'Outcome', 'Target']}>
                  {data.recentAudit.map((event) => (
                    <tr key={event.id}>
                      <td className="px-4 py-2 text-muted">{new Date(event.createdAt).toLocaleTimeString()}</td>
                      <td className="px-4 py-2 font-medium text-ink">{event.action}</td>
                      <td className="px-4 py-2">
                        <span className={event.outcome === 'success' ? 'text-success' : 'text-danger'}>{event.outcome}</span>
                      </td>
                      <td className="px-4 py-2">
                        <Mono>{event.targetType}</Mono>
                      </td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
