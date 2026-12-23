'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Plus, RefreshCw, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Callout } from '@/components/ui/Callout';
import { Field, Input } from '@/components/ui/Input';
import { api } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import type { Issuer, IssuerKey } from '../types';
import { CopyField, Empty, ErrorNote, FormCard, LoadingBlock, Mono, NotPermitted, Table } from '../ui';

interface NewKeyState {
  issuerName: string;
  key: IssuerKey;
  extra?: string;
}

export function IssuersSection() {
  const { can } = useEnterprise();
  const canRead = can('issuer.read');
  const canManage = can('issuer.manage');
  const canRotate = can('issuer.key.rotate');
  const canDisable = can('issuer.disable');
  const [issuers, setIssuers] = useState<Issuer[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [newKey, setNewKey] = useState<NewKeyState | null>(null);
  const [statusList, setStatusList] = useState<{ issuerId: string; token: string; kid: string; bits: number; version: number } | null>(null);

  const load = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ issuers: Issuer[] }>('/issuers');
      setIssuers(data.issuers);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, [canRead]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return <NotPermitted permission="issuer.read" />;

  const register = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setActionError(null);
    try {
      const result = await api<{ issuer: Issuer; key: IssuerKey; warning: string }>('/issuers', {
        method: 'POST',
        body: { name },
      });
      setNewKey({ issuerName: result.issuer.name, key: result.key, extra: result.warning });
      setName('');
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const act = async (issuer: Issuer, action: 'rotate' | 'disable' | 'enable') => {
    setBusy(true);
    setActionError(null);
    try {
      const result = await api<{ key?: IssuerKey; note?: string }>(`/issuers/${issuer.id}`, { method: 'PATCH', body: { action } });
      if (action === 'rotate' && result.key) {
        setNewKey({ issuerName: issuer.name, key: result.key, extra: result.note });
      }
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const showStatusList = async (issuer: Issuer) => {
    setBusy(true);
    setActionError(null);
    try {
      const result = await api<{ token: string; kid: string; list: { bits: number; version: number } }>(`/issuers/${issuer.id}/status-list`);
      setStatusList({ issuerId: issuer.id, token: result.token, kid: result.kid, bits: result.list.bits, version: result.list.version });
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
          Issuers sign credential roots with secp256k1 keys sealed at rest. Rotating a key retires the old key; earlier credentials stay
          verifiable against it.
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {error ? <ErrorNote error={error} /> : null}
      {actionError ? <ErrorNote error={actionError} /> : null}

      {newKey ? (
        <FormCard title={`Issuer key for ${newKey.issuerName}`} description="This is the only time the signed status-list binding can be requested per key. Keys are held server-side sealed; nothing is shown twice from this panel." tone="warning">
          <Callout variant="warning" title="Software-managed key (pilot)">
            {newKey.extra ?? 'The signing key is managed by the pilot KMS. External KMS/HSM support is not implemented in this build.'}
          </Callout>
          <CopyField label="Key ID (kid)" value={newKey.key.kid} />
          <CopyField label="Public key (secp256k1, compressed)" value={newKey.key.publicKey} />
          <Button type="button" size="sm" variant="secondary" onClick={() => setNewKey(null)}>
            Hide
          </Button>
        </FormCard>
      ) : null}

      {statusList ? (
        <FormCard title="Signed status-list token" description="Distribute this token to verifiers that cannot call the API. Bits are set on revocation and the list version is incremented.">
          <CopyField label="Status list JWT" value={statusList.token} />
          <div className="flex flex-wrap gap-3 text-2xs text-muted">
            <span>kid: <Mono>{statusList.kid}</Mono></span>
            <span>bits: {statusList.bits}</span>
            <span>version: {statusList.version}</span>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={() => setStatusList(null)}>
            Hide
          </Button>
        </FormCard>
      ) : null}

      {loading && !issuers ? <LoadingBlock label="Loading issuers…" /> : null}

      {issuers ? (
        <Card>
          <CardHeader title="Registered issuers" description={`${issuers.length} issuer(s) in this organisation`} />
          {issuers.length === 0 ? (
            <Empty>No issuers yet. Register one below to start signing credentials.</Empty>
          ) : (
            <Table headers={['Issuer', 'Status', 'Active key', 'Status list', 'Created', 'Actions']}>
              {issuers.map((issuer) => {
                const activeKey = issuer.keys.find((key) => key.status === 'active');
                return (
                  <tr key={issuer.id} className="align-top">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{issuer.name}</div>
                      <Mono>{issuer.did}</Mono>
                      <div className="mt-0.5 text-2xs text-faint">{issuer.kmsProvider === 'software' ? 'software key' : issuer.kmsProvider}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={issuer.status === 'active' ? 'success' : 'danger'}>{issuer.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {activeKey ? (
                        <>
                          <div className="text-ink">{activeKey.kid}</div>
                          <Mono title={activeKey.publicKey}>{`${activeKey.publicKey.slice(0, 18)}…`}</Mono>
                          <div className="text-2xs text-faint">{issuer.keys.length} key(s) total</div>
                        </>
                      ) : (
                        <span className="text-danger">none</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {issuer.statusList ? (
                        <>
                          <div className="text-ink">v{issuer.statusList.version}</div>
                          <div className="text-2xs text-faint">{issuer.statusList.bits} bits</div>
                        </>
                      ) : (
                        <span className="text-faint">not created</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">{new Date(issuer.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button type="button" size="sm" variant="secondary" onClick={() => void showStatusList(issuer)} disabled={busy}>
                          Status list
                        </Button>
                        {canRotate || canDisable ? (
                          <>
                            {canRotate ? (
                              <Button type="button" size="sm" variant="secondary" onClick={() => void act(issuer, 'rotate')} disabled={busy}>
                                <RotateCcw className="h-3.5 w-3.5" /> Rotate
                              </Button>
                            ) : null}
                            {canDisable && issuer.status === 'active' ? (
                              <Button type="button" size="sm" variant="danger" onClick={() => void act(issuer, 'disable')} disabled={busy}>
                                Disable
                              </Button>
                            ) : null}
                            {canDisable && issuer.status !== 'active' ? (
                              <Button type="button" size="sm" variant="secondary" onClick={() => void act(issuer, 'enable')} disabled={busy}>
                                Enable
                              </Button>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      ) : null}

      {canManage ? (
        <FormCard title="Register issuer" description="Creates an issuer DID, a sealed secp256k1 signing key, and a status-list slot for revocation.">
          <form onSubmit={(event) => void register(event)} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Issuer name" htmlFor="issuer-name" className="flex-1">
              <Input id="issuer-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} placeholder="Example University Registrar" />
            </Field>
            <Button type="submit" variant="primary" disabled={busy}>
              <Plus className="h-3.5 w-3.5" /> {busy ? 'Working…' : 'Register issuer'}
            </Button>
          </form>
          <p className="flex items-start gap-2 text-2xs leading-relaxed text-faint">
            <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Requires an encrypted master key (RIVICQ_ENTERPRISE_MASTER_KEY) so issuer keys can be sealed at rest. Without it registration returns
            503 KMS_NOT_CONFIGURED. External KMS/HSM signing is not implemented yet.
          </p>
        </FormCard>
      ) : (
        <Callout variant="neutral" title="Read-only access">
          Your role can inspect issuers but not register, rotate, disable or enable them.
        </Callout>
      )}
    </div>
  );
}
