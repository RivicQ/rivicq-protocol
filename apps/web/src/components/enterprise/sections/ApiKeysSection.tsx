'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Plus, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Callout } from '@/components/ui/Callout';
import { Checkbox, Field, Input, Select } from '@/components/ui/Input';
import { api } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import { ALL_PERMISSIONS, ASSIGNABLE_ROLES, ROLE_LABELS, type ApiKeyRecord, type Role } from '../types';
import { CopyField, Empty, ErrorNote, FormCard, LoadingBlock, NotPermitted, Table } from '../ui';

export function ApiKeysSection() {
  const { can } = useEnterprise();
  const canRead = can('apikey.read');
  const canManage = can('apikey.manage');
  const [keys, setKeys] = useState<ApiKeyRecord[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('developer');
  const [scopes, setScopes] = useState<string[]>([]);
  const [expiresInDays, setExpiresInDays] = useState('');
  const [created, setCreated] = useState<{ token: string; key: ApiKeyRecord } | null>(null);

  const load = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ keys: ApiKeyRecord[] }>('/api-keys');
      setKeys(data.keys);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead && !canManage) return <NotPermitted permission="apikey.manage" />;

  const toggleScope = (permission: string) => {
    setScopes((current) => (current.includes(permission) ? current.filter((item) => item !== permission) : [...current, permission]));
  };

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setActionError(null);
    setCreated(null);
    try {
      const result = await api<{ key: ApiKeyRecord; token: string; warning: string }>('/api-keys', {
        method: 'POST',
        body: {
          name,
          role,
          ...(scopes.length > 0 ? { scopes } : {}),
          ...(expiresInDays.trim() ? { expiresInDays: Number(expiresInDays) } : {}),
        },
      });
      setCreated({ token: result.token, key: result.key });
      setName('');
      setScopes([]);
      setExpiresInDays('');
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (key: ApiKeyRecord) => {
    setBusy(true);
    setActionError(null);
    try {
      await api(`/api-keys/${key.id}`, { method: 'DELETE' });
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
        <p className="text-sm text-muted">
          API keys authenticate machine clients with <span className="font-mono">x-api-key</span>. A key acts with its role&apos;s permissions,
          narrowed to the scopes you select, and can be revoked at any time.
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {error ? <ErrorNote error={error} /> : null}
      {actionError ? <ErrorNote error={actionError} /> : null}

      {created ? (
        <FormCard title={`API key “${created.key.name}” created`} description="Copy the token now. Only a hash is stored on the server, so it cannot be displayed again." tone="warning">
          <Callout variant="warning" title="One-time secret">
            Treat this token like a password. Use it from a server-side integration, never in browser code or public repositories.
          </Callout>
          <CopyField label="API key token" value={created.token} />
          <div className="flex flex-wrap gap-2 text-2xs text-muted">
            <span>prefix: <span className="font-mono">{created.key.prefix}</span></span>
            <span>role: {ROLE_LABELS[created.key.role]}</span>
            <span>scopes: {created.key.scopes.length > 0 ? created.key.scopes.join(', ') : 'role default'}</span>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={() => setCreated(null)}>
            I have stored the key
          </Button>
        </FormCard>
      ) : null}

      {loading && !keys ? <LoadingBlock label="Loading API keys…" /> : null}

      {keys ? (
        <Card>
          <CardHeader title="API keys" description={`${keys.length} key(s)`} />
          {keys.length === 0 ? (
            <Empty>No API keys yet.</Empty>
          ) : (
            <Table headers={['Name', 'Prefix', 'Role', 'Scopes', 'Status', 'Last used', 'Expires', 'Actions']}>
              {keys.map((key) => (
                <tr key={key.id} className="align-top">
                  <td className="px-4 py-3 font-medium text-ink">{key.name}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-muted">{key.prefix}…</td>
                  <td className="px-4 py-3 text-muted">{ROLE_LABELS[key.role]}</td>
                  <td className="max-w-[240px] px-4 py-3 text-2xs text-muted">{key.scopes.length > 0 ? key.scopes.join(', ') : 'role default'}</td>
                  <td className="px-4 py-3">
                    <Badge variant={key.status === 'active' ? 'success' : 'danger'}>{key.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-muted">{key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString() : 'never'}</td>
                  <td className="px-4 py-3 text-muted">{key.expiresAt ? new Date(key.expiresAt).toLocaleDateString() : 'never'}</td>
                  <td className="px-4 py-3">
                    {canManage && key.status === 'active' ? (
                      <Button type="button" size="sm" variant="danger" onClick={() => void revoke(key)} disabled={busy}>
                        Revoke
                      </Button>
                    ) : (
                      <span className="text-2xs text-faint">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      ) : null}

      {canManage ? (
        <FormCard title="Create API key" description="Choose a role no higher than your own. Optional scopes further restrict what the key can do; leave all unchecked to inherit the role's default permissions.">
          <form onSubmit={(event) => void create(event)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Key name" htmlFor="key-name">
                <Input id="key-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={60} placeholder="Production verification service" />
              </Field>
              <Field label="Role" htmlFor="key-role">
                <Select id="key-role" value={role} onChange={(event) => setRole(event.target.value as Role)}>
                  {ASSIGNABLE_ROLES.map((item) => (
                    <option key={item} value={item}>
                      {ROLE_LABELS[item]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Expires in (days)" hint="Optional" htmlFor="key-expiry">
                <Input id="key-expiry" type="number" min={1} max={730} value={expiresInDays} onChange={(event) => setExpiresInDays(event.target.value)} placeholder="90" />
              </Field>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-muted">Scopes (optional narrowing)</legend>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ALL_PERMISSIONS.map((permission) => (
                  <label key={permission} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2/40 px-3 py-1.5 font-mono text-[11px] text-ink">
                    <Checkbox checked={scopes.includes(permission)} onChange={() => toggleScope(permission)} />
                    {permission}
                  </label>
                ))}
              </div>
            </fieldset>
            <Button type="submit" variant="primary" disabled={busy}>
              <KeyRound className="h-3.5 w-3.5" /> {busy ? 'Creating…' : 'Create API key'}
            </Button>
          </form>
        </FormCard>
      ) : (
        <div className="flex items-center gap-2 text-2xs text-faint">
          <Plus className="h-3 w-3" /> Your role can inspect API keys but not create or revoke them.
        </div>
      )}
    </div>
  );
}
