'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { api } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import type { AuditEvent } from '../types';
import { Empty, ErrorNote, LoadingBlock, Mono, NotPermitted, Table } from '../ui';

export function AuditSection() {
  const { can } = useEnterprise();
  const allowed = can('audit.read');
  const [events, setEvents] = useState<AuditEvent[] | null>(null);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (before?: string) => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ events: AuditEvent[]; nextBefore: string | null }>(`/audit?limit=100${before ? `&before=${encodeURIComponent(before)}` : ''}`);
      setEvents((current) => (before && current ? [...current, ...data.events] : data.events));
      setNextBefore(data.nextBefore);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, [allowed]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!events) return [];
    const needle = filter.trim().toLowerCase();
    if (!needle) return events;
    return events.filter((event) => JSON.stringify(event).toLowerCase().includes(needle));
  }, [events, filter]);

  if (!allowed) return <NotPermitted permission="audit.read" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Append-only organisation audit trail. Events include every authentication, issuance, verification attempt, role change and API-key
          lifecycle action. Attribute values are never recorded.
        </p>
        <div className="flex items-center gap-2">
          <Input aria-label="Filter audit events" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter action, outcome, metadata…" className="w-60" />
          <Button type="button" size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      {error ? <ErrorNote error={error} /> : null}
      {loading && !events ? <LoadingBlock label="Loading audit events…" /> : null}

      {events ? (
        <Card>
          <CardHeader title="Audit events" description={`${filtered.length} of ${events.length} loaded event(s)`} />
          {filtered.length === 0 ? (
            <Empty>No audit events match.</Empty>
          ) : (
            <Table headers={['When', 'Action', 'Actor', 'Outcome', 'Target', 'Metadata']}>
              {filtered.map((event) => (
                <tr key={event.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-2.5 text-muted">{new Date(event.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-medium text-ink">{event.action}</td>
                  <td className="px-4 py-2.5">
                    <div className="text-muted">{event.actorType}</div>
                    <Mono>{event.actorId}</Mono>
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge variant={event.outcome === 'success' ? 'success' : event.outcome === 'denied' ? 'warning' : 'danger'}>{event.outcome}</Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="text-muted">{event.targetType}</div>
                    <Mono>{event.targetId}</Mono>
                  </td>
                  <td className="max-w-[320px] px-4 py-2.5">
                    <code className="block max-h-16 overflow-hidden break-all font-mono text-[10px] leading-relaxed text-faint" title={JSON.stringify(event.metadata)}>
                      {JSON.stringify(event.metadata)}
                    </code>
                  </td>
                </tr>
              ))}
            </Table>
          )}
          {nextBefore ? (
            <div className="border-t border-line px-4 py-3">
              <Button type="button" size="sm" variant="secondary" onClick={() => void load(nextBefore)} disabled={loading}>
                {loading ? 'Loading…' : 'Load older events'}
              </Button>
            </div>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
