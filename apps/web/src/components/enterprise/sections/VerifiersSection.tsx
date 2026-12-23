'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Input';
import { api } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import type { TrustPolicy, Verifier } from '../types';
import { Empty, ErrorNote, FormCard, LoadingBlock, NotPermitted, Table } from '../ui';

export function VerifiersSection() {
  const { can } = useEnterprise();
  const canRead = can('verifier.read');
  const canManage = can('verifier.manage');
  const [verifiers, setVerifiers] = useState<Verifier[] | null>(null);
  const [policies, setPolicies] = useState<TrustPolicy[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [policyId, setPolicyId] = useState('');

  const load = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ verifiers: Verifier[] }>('/verifiers');
      setVerifiers(data.verifiers);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
    if (can('policy.read')) {
      try {
        const policyData = await api<{ policies: TrustPolicy[] }>('/policies');
        setPolicies(policyData.policies);
      } catch {
        setPolicies([]);
      }
    }
  }, [canRead, can]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <NotPermitted permission="verifier.read" />;

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await api('/verifiers', { method: 'POST', body: { name, policyId: policyId || null } });
      setNotice('Verifier application created. Have the verifier request a challenge and verify presentations against it.');
      setName('');
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const update = async (verifier: Verifier, patch: { policyId?: string | null; status?: 'active' | 'disabled' }) => {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await api(`/verifiers/${verifier.id}`, { method: 'PATCH', body: patch });
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const published = policies.filter((policy) => policy.status === 'published');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          A verifier application binds a published trust policy to a challenge-issuing endpoint. Challenges expire and can be consumed once.
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {error ? <ErrorNote error={error} /> : null}
      {actionError ? <ErrorNote error={actionError} /> : null}
      {notice ? <div className="rounded-lg border border-success/30 bg-success/[0.07] px-4 py-2.5 text-xs text-success">{notice}</div> : null}

      {loading && !verifiers ? <LoadingBlock label="Loading verifiers…" /> : null}

      {verifiers ? (
        <Card>
          <CardHeader title="Verifier applications" description={`${verifiers.length} verifier(s)`} />
          {verifiers.length === 0 ? (
            <Empty>No verifiers yet. Create one below and bind a published policy.</Empty>
          ) : (
            <Table headers={['Verifier', 'Status', 'Policy', 'DID', 'Created', 'Actions']}>
              {verifiers.map((verifier) => {
                const policy = policies.find((item) => item.id === verifier.policyId);
                return (
                  <tr key={verifier.id} className="align-top">
                    <td className="px-4 py-3 font-medium text-ink">{verifier.name}</td>
                    <td className="px-4 py-3">
                      <Badge variant={verifier.status === 'active' ? 'success' : 'danger'}>{verifier.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {canManage ? (
                        <Select
                          aria-label={`Policy for ${verifier.name}`}
                          value={verifier.policyId ?? ''}
                          onChange={(event) => void update(verifier, { policyId: event.target.value || null })}
                          disabled={busy}
                          className="max-w-[220px]"
                        >
                          <option value="">No policy</option>
                          {published.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name} (v{item.version})
                            </option>
                          ))}
                          {policy && policy.status !== 'published' ? <option value={policy.id}>{policy.name} ({policy.status})</option> : null}
                        </Select>
                      ) : policy ? (
                        `${policy.name} (v${policy.version})`
                      ) : (
                        <span className="text-faint">No policy</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px] text-faint">{verifier.did}</td>
                    <td className="px-4 py-3 text-muted">{new Date(verifier.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      {canManage ? (
                        <Button
                          type="button"
                          size="sm"
                          variant={verifier.status === 'active' ? 'danger' : 'secondary'}
                          onClick={() => void update(verifier, { status: verifier.status === 'active' ? 'disabled' : 'active' })}
                          disabled={busy}
                        >
                          {verifier.status === 'active' ? 'Disable' : 'Enable'}
                        </Button>
                      ) : (
                        <span className="text-2xs text-faint">read-only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      ) : null}

      {canManage ? (
        <FormCard title="Create verifier application" description="Bind a published trust policy. Verifiers can only verify presentations against published policies.">
          <form onSubmit={(event) => void create(event)} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Verifier name" htmlFor="verifier-name">
              <Input id="verifier-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} placeholder="Member onboarding portal" />
            </Field>
            <Field label="Trust policy" hint={published.length === 0 ? 'Publish a policy first' : undefined} htmlFor="verifier-policy">
              <Select id="verifier-policy" value={policyId} onChange={(event) => setPolicyId(event.target.value)}>
                <option value="">No policy (bind later)</option>
                {published.map((policy) => (
                  <option key={policy.id} value={policy.id}>
                    {policy.name} (v{policy.version})
                  </option>
                ))}
              </Select>
            </Field>
            <Button type="submit" variant="primary" disabled={busy}>
              <Plus className="h-3.5 w-3.5" /> {busy ? 'Working…' : 'Create verifier'}
            </Button>
          </form>
        </FormCard>
      ) : (
        <div className="text-2xs text-faint">Your role can inspect verifiers but not create, re-bind or disable them.</div>
      )}
    </div>
  );
}
