'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Building2, RefreshCw, Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input } from '@/components/ui/Input';
import { api } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import { ROLE_LABELS, type OverviewData, type UsageSummary } from '../types';
import { ErrorNote, FormCard, LoadingBlock, Mono, NotPermitted } from '../ui';

const METRIC_LABELS: Record<string, string> = {
  verification: 'Verifications per day',
  issuance: 'Credential issuances per day',
  challenge: 'Challenges per day',
};

export function SettingsSection() {
  const { session, can, refresh } = useEnterprise();
  const canRead = can('org.read');
  const canManage = can('org.manage');
  const canUsage = can('usage.read');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [orgName, setOrgName] = useState('');
  const [quotas, setQuotas] = useState<Record<string, string>>({});
  const [error, setError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api<OverviewData>('/org');
      setOverview(data);
      setOrgName(data.organization.name);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
    if (canUsage) {
      try {
        const usageData = await api<UsageSummary>('/usage');
        setUsage(usageData);
        const initial: Record<string, string> = {};
        for (const item of usageData.items) initial[item.metric] = item.limit === null ? '' : String(item.limit);
        setQuotas(initial);
      } catch {
        setUsage(null);
      }
    }
  }, [canRead, canUsage]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <NotPermitted permission="org.read" />;

  const renameOrg = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await api('/org', { method: 'PATCH', body: { name: orgName } });
      setNotice('Organisation updated.');
      await Promise.all([load(), refresh()]);
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const saveQuota = async (metric: string) => {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const raw = quotas[metric] ?? '';
      const value = Number(raw);
      if (raw.trim() === '' || !Number.isFinite(value)) {
        throw new Error('Enter a whole number between 0 and 1,000,000.');
      }
      await api('/quotas', { method: 'POST', body: { metric, dailyLimit: Math.floor(value) } });
      setNotice(`Daily ${metric} quota updated to ${Math.floor(value)}.`);
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">Organisation profile, projects, daily quotas and your account boundary.</p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {error ? <ErrorNote error={error} /> : null}
      {actionError ? <ErrorNote error={actionError} /> : null}
      {notice ? <div className="rounded-lg border border-success/30 bg-success/[0.07] px-4 py-2.5 text-xs text-success">{notice}</div> : null}

      {loading && !overview ? <LoadingBlock label="Loading organisation settings…" /> : null}

      {overview ? (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            <FormCard title="Organisation profile" description="Shown to members and in the console header.">
              <form onSubmit={(event) => void renameOrg(event)} className="space-y-4">
                <Field label="Organisation name" htmlFor="org-name">
                  <Input id="org-name" value={orgName} onChange={(event) => setOrgName(event.target.value)} required minLength={2} maxLength={80} disabled={!canManage} />
                </Field>
                <div className="grid gap-2 text-2xs text-muted sm:grid-cols-2">
                  <div>Slug: <Mono>{overview.organization.slug}</Mono></div>
                  <div>Plan: <span className="text-ink">{overview.organization.plan}</span></div>
                  <div>Status: <span className="text-ink">{overview.organization.status}</span></div>
                  <div>Created: <span className="text-ink">{new Date(overview.organization.createdAt).toLocaleDateString()}</span></div>
                </div>
                {canManage ? (
                  <Button type="submit" variant="primary" disabled={busy}>
                    <Save className="h-3.5 w-3.5" /> {busy ? 'Saving…' : 'Save organisation'}
                  </Button>
                ) : (
                  <p className="text-2xs text-faint">Your role cannot rename the organisation (org.manage required).</p>
                )}
              </form>
            </FormCard>

            <Card>
              <CardHeader title="Account boundary" description="Who you are signed in as in this console." />
              <div className="space-y-2 p-5 text-xs text-muted">
                <div>Name: <span className="text-ink">{session?.user.name}</span></div>
                <div>Email: <span className="text-ink">{session?.user.email}</span></div>
                <div>Role: <span className="text-ink">{session ? ROLE_LABELS[session.user.role] : '—'}</span></div>
                <div>Session: httpOnly cookie + CSRF double-submit for mutations</div>
                <div>API base: <Mono>/api/enterprise/v1</Mono></div>
                <div>Console build: <Mono>{session?.version ?? 'unknown'}</Mono></div>
                <p className="pt-1 text-2xs leading-relaxed text-faint">
                  Machine clients should use an API key with <span className="font-mono">x-api-key</span>. Session cookies are only for this
                  browser console.
                </p>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader title="Projects" description="Credentials and verifications can be scoped to a project. The default sandbox project is created with the organisation." />
            <div className="divide-y divide-line/70">
              {overview.projects.map((project) => (
                <div key={project.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                    <Building2 className="h-3.5 w-3.5" /> {project.name}
                  </span>
                  <Mono>{project.slug}</Mono>
                  <span className="text-muted">{project.environment}</span>
                </div>
              ))}
            </div>
          </Card>

          {usage ? (
            <FormCard title="Daily quotas" description="Soft limits enforced per organisation per UTC day. Set a metric to 0 to block it entirely for the rest of the day.">
              <div className="space-y-3">
                {usage.items.map((item) => (
                  <div key={item.metric} className="grid gap-3 sm:grid-cols-[1fr_140px_140px_auto] sm:items-end">
                    <div>
                      <div className="text-xs font-medium text-ink">{METRIC_LABELS[item.metric] ?? item.metric}</div>
                      <div className="text-2xs text-faint">
                        Used {item.count} today{item.limit !== null ? ` of ${item.limit}` : ' · unlimited'}
                      </div>
                    </div>
                    <Field label="Daily limit" htmlFor={`quota-${item.metric}`}>
                      <Input
                        id={`quota-${item.metric}`}
                        type="number"
                        min={0}
                        max={1000000}
                        value={quotas[item.metric] ?? ''}
                        onChange={(event) => setQuotas((current) => ({ ...current, [item.metric]: event.target.value }))}
                        disabled={!canManage}
                        placeholder="unlimited"
                      />
                    </Field>
                    <div className="text-2xs text-muted">
                      {item.limit !== null ? `${Math.max(0, item.limit - item.count)} remaining` : 'No limit set'}
                    </div>
                    {canManage ? (
                      <Button type="button" variant="secondary" size="sm" onClick={() => void saveQuota(item.metric)} disabled={busy}>
                        Save
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
              <div className="text-2xs text-faint">Window started {new Date(usage.windowStart).toLocaleString()}.</div>
            </FormCard>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
