'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Download, KeyRound, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { generateKeyPair } from '@rivicq/protocol-core';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Callout } from '@/components/ui/Callout';
import { Field, Input, Select } from '@/components/ui/Input';
import { api, downloadJson } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import type { CredentialRecord, CredentialVaultEntry, IssuedCredential, Issuer } from '../types';
import { CopyField, Empty, ErrorNote, FormCard, LoadingBlock, Mono, NotPermitted, Table } from '../ui';

interface AttributeRow {
  name: string;
  value: string;
}

export function CredentialsSection() {
  const { can, setDraft } = useEnterprise();
  const canRead = can('credential.read');
  const canIssue = can('credential.issue');
  const canRevoke = can('credential.revoke');
  const [credentials, setCredentials] = useState<CredentialRecord[] | null>(null);
  const [issuers, setIssuers] = useState<Issuer[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [issuerId, setIssuerId] = useState('');
  const [schema, setSchema] = useState('age-eligibility');
  const [holderPublicKey, setHolderPublicKey] = useState('');
  const [holderPrivateKey, setHolderPrivateKey] = useState<string | null>(null);
  const [attributes, setAttributes] = useState<AttributeRow[]>([
    { name: 'age_over_18', value: 'true' },
    { name: 'date_of_birth', value: '1990-01-01' },
  ]);
  const [expiresInDays, setExpiresInDays] = useState('');
  const [issued, setIssued] = useState<IssuedCredential | null>(null);

  const load = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ credentials: CredentialRecord[] }>('/credentials');
      setCredentials(data.credentials);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
    if (canIssue) {
      try {
        const issuerData = await api<{ issuers: Issuer[] }>('/issuers');
        const active = issuerData.issuers.filter((issuer) => issuer.status === 'active');
        setIssuers(active);
        setIssuerId((current) => current || active[0]?.id || '');
      } catch {
        setIssuers([]);
      }
    }
  }, [canRead, canIssue]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead && !canIssue) return <NotPermitted permission="credential.read" />;

  const generateHolder = () => {
    const pair = generateKeyPair();
    setHolderPublicKey(pair.publicKey);
    setHolderPrivateKey(pair.privateKey);
  };

  const updateAttribute = (index: number, patch: Partial<AttributeRow>) => {
    setAttributes((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const issue = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const result = await api<IssuedCredential>('/credentials', {
        method: 'POST',
        body: {
          issuerId,
          holderPublicKey: holderPublicKey.trim(),
          schema: schema.trim(),
          attributes: attributes
            .filter((row) => row.name.trim() && row.value.trim() !== '')
            .map((row) => ({ name: row.name.trim(), value: row.value })),
          ...(expiresInDays.trim() ? { expiresInDays: Number(expiresInDays) } : {}),
        },
      });
      setIssued(result);
      setDraft({
        credential: result.credential,
        vault: result.vault,
        ...(holderPrivateKey ? { holderPrivateKey } : {}),
        holderPublicKey: holderPublicKey.trim(),
        label: `${schema} · ${result.record.id.slice(0, 8)}`,
      });
      setNotice('Credential issued. The attribute vault below is shown once and never stored by the server.');
      await load();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (record: CredentialRecord) => {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await api(`/credentials/${record.id}`, { method: 'DELETE' });
      setNotice(`Credential ${record.id.slice(0, 8)} revoked. Its status-list bit is set immediately.`);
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
          Issued credentials are signed selectively-disclosable commitments. Holder attribute openings are delivered once as a vault and never
          persisted server-side.
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {error ? <ErrorNote error={error} /> : null}
      {actionError ? <ErrorNote error={actionError} /> : null}
      {notice ? <div className="rounded-lg border border-success/30 bg-success/[0.07] px-4 py-2.5 text-xs text-success">{notice}</div> : null}

      {issued ? (
        <FormCard title="Credential issued — one-time delivery" description="Hand the credential and vault to the holder over a trusted channel, together with the holder private key you generated. The server will never show this vault again." tone="warning">
          <Callout variant="warning" title={issued.warning}>
            Losing the vault means the holder cannot prove attributes. Sharing the holder private key lets anyone holding it present the credential.
          </Callout>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={() => downloadJson(`rivicq-credential-${issued.record.id.slice(0, 8)}.json`, issued.credential)}>
              <Download className="h-3.5 w-3.5" /> Download credential
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={() => downloadJson(`rivicq-vault-${issued.record.id.slice(0, 8)}.json`, issued.vault)}>
              <Download className="h-3.5 w-3.5" /> Download attribute vault
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                setDraft({
                  credential: issued.credential,
                  vault: issued.vault,
                  ...(holderPrivateKey ? { holderPrivateKey } : {}),
                  holderPublicKey,
                  label: `Issued ${issued.record.id.slice(0, 8)}`,
                })
              }
            >
              Use in verification simulator
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={() => setIssued(null)}>
              Hide
            </Button>
          </div>
          {holderPrivateKey ? <CopyField label="Holder private key (generated in this browser)" value={holderPrivateKey} /> : null}
          <div>
            <div className="mb-1 text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Attribute vault (one-time)</div>
            <pre className="max-h-56 overflow-auto rounded-lg border border-line bg-surface-2/60 p-3 font-mono text-[11px] text-muted">
              {JSON.stringify(issued.vault as CredentialVaultEntry[], null, 2)}
            </pre>
          </div>
          <div>
            <div className="mb-1 text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Signed credential</div>
            <pre className="max-h-56 overflow-auto rounded-lg border border-line bg-surface-2/60 p-3 font-mono text-[11px] text-muted">
              {JSON.stringify(issued.credential, null, 2)}
            </pre>
          </div>
        </FormCard>
      ) : null}

      {loading && !credentials ? <LoadingBlock label="Loading credentials…" /> : null}

      {credentials ? (
        <Card>
          <CardHeader title="Issued credentials" description={`${credentials.length} credential record(s)`} />
          {credentials.length === 0 ? (
            <Empty>No credentials issued yet.</Empty>
          ) : (
            <Table headers={['Credential', 'Schema', 'Status', 'Holder key', 'Issued', 'Expires', 'Actions']}>
              {credentials.map((record) => (
                <tr key={record.id} className="align-top">
                  <td className="px-4 py-3">
                    <Mono>{record.id}</Mono>
                    <div className="text-2xs text-faint">status bit #{record.statusIndex}</div>
                  </td>
                  <td className="px-4 py-3 text-ink">{record.schema}</td>
                  <td className="px-4 py-3">
                    <Badge variant={record.status === 'active' ? 'success' : record.status === 'revoked' ? 'danger' : 'neutral'}>{record.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Mono title={record.holderPublicKey}>{`${record.holderPublicKey.slice(0, 16)}…`}</Mono>
                    <div className="text-2xs text-faint">{record.holderDid}</div>
                  </td>
                  <td className="px-4 py-3 text-muted">{new Date(record.issuedAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-muted">{new Date(record.expiresAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    {canRevoke && record.status === 'active' ? (
                      <Button type="button" size="sm" variant="danger" onClick={() => void revoke(record)} disabled={busy}>
                        <Trash2 className="h-3.5 w-3.5" /> Revoke
                      </Button>
                    ) : (
                      <span className="text-2xs text-faint">{record.status === 'revoked' ? `revoked ${record.revokedAt ? new Date(record.revokedAt).toLocaleDateString() : ''}` : '—'}</span>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      ) : null}

      {canIssue ? (
        <FormCard title="Issue credential" description="Pick an active issuer, a schema and the holder's public key. Generate a test holder keypair in the browser if you do not have one.">
          <form onSubmit={(event) => void issue(event)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Issuer" hint={issuers.length === 0 ? 'Register an active issuer first' : undefined} htmlFor="cred-issuer">
                <Select id="cred-issuer" value={issuerId} onChange={(event) => setIssuerId(event.target.value)} required>
                  {issuers.length === 0 ? <option value="">No active issuer</option> : null}
                  {issuers.map((issuer) => (
                    <option key={issuer.id} value={issuer.id}>
                      {issuer.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Schema" htmlFor="cred-schema">
                <Input id="cred-schema" value={schema} onChange={(event) => setSchema(event.target.value)} required minLength={2} maxLength={80} placeholder="age-eligibility" />
              </Field>
            </div>

            <Field label="Holder public key (secp256k1)" hint="Compressed or uncompressed hex" htmlFor="cred-holder">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input id="cred-holder" value={holderPublicKey} onChange={(event) => { setHolderPublicKey(event.target.value); setHolderPrivateKey(null); }} required minLength={60} maxLength={140} placeholder="0x04…" className="font-mono text-xs" />
                <Button type="button" variant="secondary" onClick={generateHolder} disabled={busy}>
                  <KeyRound className="h-3.5 w-3.5" /> Generate holder keypair
                </Button>
              </div>
            </Field>
            {holderPrivateKey ? (
              <CopyField label="Holder private key (browser-only, copy now)" value={holderPrivateKey} />
            ) : null}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted">Attributes</span>
                <Button type="button" size="sm" variant="secondary" onClick={() => setAttributes((rows) => [...rows, { name: '', value: '' }])} disabled={attributes.length >= 16}>
                  <Plus className="h-3.5 w-3.5" /> Add attribute
                </Button>
              </div>
              {attributes.map((row, index) => (
                <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <Input aria-label={`Attribute ${index + 1} name`} value={row.name} onChange={(event) => updateAttribute(index, { name: event.target.value })} placeholder="attribute_name" maxLength={64} />
                  <Input aria-label={`Attribute ${index + 1} value`} value={row.value} onChange={(event) => updateAttribute(index, { value: event.target.value })} placeholder="value" maxLength={200} />
                  <Button type="button" size="sm" variant="secondary" onClick={() => setAttributes((rows) => rows.filter((_, i) => i !== index))} disabled={attributes.length <= 1}>
                    Remove
                  </Button>
                </div>
              ))}
              <p className="text-2xs text-faint">Attribute values are encrypted into the per-holder vault and are never written to the database.</p>
            </div>

            <Field label="Expires in (days)" hint="Optional — defaults to 365" htmlFor="cred-expiry">
              <Input id="cred-expiry" type="number" min={1} max={3650} value={expiresInDays} onChange={(event) => setExpiresInDays(event.target.value)} placeholder="365" className="max-w-[160px]" />
            </Field>

            <Button type="submit" variant="primary" disabled={busy || issuers.length === 0}>
              <Plus className="h-3.5 w-3.5" /> {busy ? 'Issuing…' : 'Issue credential'}
            </Button>
          </form>
        </FormCard>
      ) : (
        <div className="text-2xs text-faint">Your role can inspect credentials but not issue or revoke them.</div>
      )}
    </div>
  );
}
