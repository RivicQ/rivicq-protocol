'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FileCheck2, Pencil, Plus, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Checkbox, Field, Input } from '@/components/ui/Input';
import { api } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import type { Issuer, TrustPolicy, TrustPolicyRules } from '../types';
import { Empty, ErrorNote, FormCard, LoadingBlock, Mono, NotPermitted, Table } from '../ui';

function csv(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function PoliciesSection() {
  const { can } = useEnterprise();
  const canRead = can('policy.read');
  const canManage = can('policy.manage');
  const [policies, setPolicies] = useState<TrustPolicy[] | null>(null);
  const [issuers, setIssuers] = useState<Issuer[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [schemas, setSchemas] = useState('');
  const [required, setRequired] = useState('');
  const [maxAge, setMaxAge] = useState('');
  const [requireStatusList, setRequireStatusList] = useState(true);
  const [allowedIssuers, setAllowedIssuers] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ policies: TrustPolicy[] }>('/policies');
      setPolicies(data.policies);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
    if (can('issuer.read')) {
      try {
        const issuerData = await api<{ issuers: Issuer[] }>('/issuers');
        setIssuers(issuerData.issuers);
      } catch {
        setIssuers([]);
      }
    }
  }, [canRead, can]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <NotPermitted permission="policy.read" />;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSchemas('');
    setRequired('');
    setMaxAge('');
    setRequireStatusList(true);
    setAllowedIssuers([]);
  };

  const startEdit = (policy: TrustPolicy) => {
    setEditingId(policy.id);
    setName(policy.name);
    setSchemas((policy.rules.allowedSchemas ?? []).join(', '));
    setRequired((policy.rules.requiredAttributes ?? []).join(', '));
    setMaxAge(policy.rules.maxCredentialAgeDays !== undefined ? String(policy.rules.maxCredentialAgeDays) : '');
    setRequireStatusList(policy.rules.requireStatusList !== false);
    setAllowedIssuers(policy.rules.allowedIssuerIds ?? []);
  };

  const buildRules = (): TrustPolicyRules => {
    const rules: TrustPolicyRules = {};
    if (schemas.trim()) rules.allowedSchemas = csv(schemas);
    if (required.trim()) rules.requiredAttributes = csv(required);
    if (maxAge.trim()) rules.maxCredentialAgeDays = Number(maxAge);
    rules.requireStatusList = requireStatusList;
    if (allowedIssuers.length > 0) rules.allowedIssuerIds = allowedIssuers;
    return rules;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const rules = buildRules();
      if (editingId) {
        await api(`/policies/${editingId}`, { method: 'PATCH', body: { rules } });
        setNotice('Policy revised. Revisions return to draft until published.');
      } else {
        await api('/policies', { method: 'POST', body: { name, rules } });
        setNotice('Policy created as draft. Publish it before verifiers can enforce it.');
      }
      resetForm();
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const publish = async (policy: TrustPolicy) => {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await api(`/policies/${policy.id}`, { method: 'PATCH', body: { action: 'publish' } });
      setNotice(`Published “${policy.name}” version ${policy.version}.`);
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const toggleIssuer = (id: string) => {
    setAllowedIssuers((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Trust policies define which issuers, credential schemas, attributes and freshness rules a verification accepts. Only published
          policies are enforced.
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {error ? <ErrorNote error={error} /> : null}
      {actionError ? <ErrorNote error={actionError} /> : null}
      {notice ? <div className="rounded-lg border border-success/30 bg-success/[0.07] px-4 py-2.5 text-xs text-success">{notice}</div> : null}

      {loading && !policies ? <LoadingBlock label="Loading trust policies…" /> : null}

      {policies ? (
        <Card>
          <CardHeader title="Trust policies" description={`${policies.length} policy record(s)`} />
          {policies.length === 0 ? (
            <Empty>No policies yet. Create a draft below, then publish it.</Empty>
          ) : (
            <Table headers={['Policy', 'Status', 'Allowed issuers', 'Schemas', 'Required attributes', 'Freshness', 'Actions']}>
              {policies.map((policy) => (
                <tr key={policy.id} className="align-top">
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">{policy.name}</div>
                    <div className="text-2xs text-faint">
                      v{policy.version} · <Mono>{policy.id.slice(0, 8)}</Mono>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={policy.status === 'published' ? 'success' : policy.status === 'draft' ? 'warning' : 'neutral'}>{policy.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {policy.rules.allowedIssuerIds?.length
                      ? policy.rules.allowedIssuerIds
                          .map((id) => issuers.find((issuer) => issuer.id === id)?.name ?? `${id.slice(0, 8)}…`)
                          .join(', ')
                      : 'Any in organisation'}
                  </td>
                  <td className="px-4 py-3 text-muted">{policy.rules.allowedSchemas?.join(', ') || 'Any'}</td>
                  <td className="px-4 py-3 text-muted">{policy.rules.requiredAttributes?.join(', ') || '—'}</td>
                  <td className="px-4 py-3 text-muted">
                    {policy.rules.maxCredentialAgeDays !== undefined ? `≤ ${policy.rules.maxCredentialAgeDays}d` : 'No limit'}
                    <div className="text-2xs text-faint">{policy.rules.requireStatusList === false ? 'status list optional' : 'status list required'}</div>
                  </td>
                  <td className="px-4 py-3">
                    {canManage ? (
                      <div className="flex flex-wrap gap-1.5">
                        {policy.status !== 'published' ? (
                          <Button type="button" size="sm" variant="primary" onClick={() => void publish(policy)} disabled={busy}>
                            <FileCheck2 className="h-3.5 w-3.5" /> Publish
                          </Button>
                        ) : null}
                        <Button type="button" size="sm" variant="secondary" onClick={() => startEdit(policy)} disabled={busy}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                      </div>
                    ) : (
                      <span className="text-2xs text-faint">read-only</span>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      ) : null}

      {canManage ? (
        <FormCard
          title={editingId ? 'Revise policy' : 'Create trust policy'}
          description="Leave issuer or schema lists empty to allow any value within your organisation. Required attributes must be disclosed at verification time."
        >
          <form onSubmit={(event) => void submit(event)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Policy name" htmlFor="policy-name">
                <Input id="policy-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} placeholder="Age-gated onboarding" disabled={Boolean(editingId)} />
              </Field>
              <Field label="Maximum credential age (days)" hint="Optional" htmlFor="policy-age">
                <Input id="policy-age" type="number" min={1} max={3650} value={maxAge} onChange={(event) => setMaxAge(event.target.value)} placeholder="e.g. 90" />
              </Field>
              <Field label="Allowed schemas" hint="Comma-separated" htmlFor="policy-schemas">
                <Input id="policy-schemas" value={schemas} onChange={(event) => setSchemas(event.target.value)} placeholder="age-eligibility, kyc-tier" />
              </Field>
              <Field label="Required attributes" hint="Comma-separated" htmlFor="policy-required">
                <Input id="policy-required" value={required} onChange={(event) => setRequired(event.target.value)} placeholder="age_over_18" />
              </Field>
            </div>

            {issuers.length > 0 ? (
              <fieldset className="space-y-2">
                <legend className="text-xs font-medium text-muted">Restrict to issuers (optional)</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {issuers.map((issuer) => (
                    <label key={issuer.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2/40 px-3 py-2 text-xs text-ink">
                      <Checkbox checked={allowedIssuers.includes(issuer.id)} onChange={() => toggleIssuer(issuer.id)} />
                      <span className="truncate">{issuer.name}</span>
                      <Badge variant={issuer.status === 'active' ? 'neutral' : 'danger'} className="ml-auto">
                        {issuer.status}
                      </Badge>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}

            <label className="flex items-center gap-2 text-xs text-ink">
              <Checkbox checked={requireStatusList} onChange={(event) => setRequireStatusList(event.target.checked)} />
              Require status-list check (recommended)
            </label>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="primary" disabled={busy}>
                {editingId ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {busy ? 'Saving…' : editingId ? 'Save revision' : 'Create draft policy'}
              </Button>
              {editingId ? (
                <Button type="button" variant="secondary" onClick={resetForm} disabled={busy}>
                  Cancel edit
                </Button>
              ) : null}
            </div>
          </form>
        </FormCard>
      ) : (
        <div className="text-2xs text-faint">Your role can inspect policies but not create, revise or publish them.</div>
      )}
    </div>
  );
}
