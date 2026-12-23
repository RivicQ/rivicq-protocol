'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Eye, PlayCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { presentCredential } from '@rivicq/protocol-core';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Callout } from '@/components/ui/Callout';
import { Checkbox, Field, Select, Textarea } from '@/components/ui/Input';
import { ResultBanner } from '@/components/ui/ResultBanner';
import { api } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import type { ChallengeResult, Verifier, VerifyResult } from '../types';
import { CopyField, ErrorNote, Mono, NotPermitted } from '../ui';

export function VerifySection() {
  const { session, can, draft } = useEnterprise();
  const allowed = can('verification.create');
  const [verifiers, setVerifiers] = useState<Verifier[]>([]);
  const [verifierId, setVerifierId] = useState('');
  const [challenge, setChallenge] = useState<ChallengeResult | null>(null);
  const [credentialText, setCredentialText] = useState(() => (draft ? JSON.stringify(draft.credential, null, 2) : ''));
  const [vaultText, setVaultText] = useState(() => (draft ? JSON.stringify(draft.vault, null, 2) : ''));
  const [holderPrivateKey, setHolderPrivateKey] = useState(() => draft?.holderPrivateKey ?? '');
  const [disclose, setDisclose] = useState<string[]>([]);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const loadVerifiers = useCallback(async () => {
    if (!can('verifier.read')) return;
    try {
      const data = await api<{ verifiers: Verifier[] }>('/verifiers');
      const active = data.verifiers.filter((verifier) => verifier.status === 'active');
      setVerifiers(active);
      setVerifierId((current) => current || active[0]?.id || '');
    } catch {
      setVerifiers([]);
    }
  }, [can]);

  useEffect(() => {
    void loadVerifiers();
  }, [loadVerifiers]);

  const attributeNames = useMemo(() => {
    try {
      const parsed = JSON.parse(credentialText) as { attributeNames?: unknown };
      return Array.isArray(parsed.attributeNames) ? parsed.attributeNames.filter((name): name is string => typeof name === 'string') : [];
    } catch {
      return [];
    }
  }, [credentialText]);

  const effectiveDisclose = disclose.length > 0 ? disclose : attributeNames.slice(0, 1);

  if (!allowed) return <NotPermitted permission="verification.create" />;

  const createChallenge = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const created = await api<ChallengeResult>('/challenges', {
        method: 'POST',
        body: { verifierId: verifierId || null },
      });
      setChallenge(created);
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const toggleAttribute = (name: string) => {
    setDisclose((current) => {
      const base = current.length > 0 ? current : attributeNames.slice(0, 1);
      return base.includes(name) ? base.filter((item) => item !== name) : [...base, name];
    });
  };

  const runVerification = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!challenge) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const credential = JSON.parse(credentialText) as unknown;
      const vault = JSON.parse(vaultText) as Parameters<typeof presentCredential>[0]['vault'];
      const presentation = presentCredential({
        credential: credential as Parameters<typeof presentCredential>[0]['credential'],
        vault,
        holderPrivateKey: holderPrivateKey.trim(),
        disclose: effectiveDisclose,
        nonce: challenge.nonce,
      });
      const verified = await api<VerifyResult>('/verify', {
        method: 'POST',
        body: { challengeId: challenge.challengeId, nonce: challenge.nonce, presentation },
      });
      setResult(verified);
      setChallenge(null);
    } catch (caught) {
      if (caught instanceof SyntaxError) {
        setError('Credential or vault is not valid JSON. Paste the objects issued by the credentials page.');
      } else {
        setError(caught);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Run the verifier side end-to-end in the browser: request a single-use nonce, build a selective-disclosure presentation locally with the
        holder key, and submit it. The server sees only the disclosed attributes.
      </p>

      {error ? <ErrorNote error={error} /> : null}

      {!draft ? (
        <Callout variant="info" title="No credential loaded from the credentials page">
          You can still paste a credential, its attribute vault and the holder private key below. Issue a credential first if you need test data.
        </Callout>
      ) : (
        <Callout variant="neutral" title={`Loaded from issuance: ${draft.label ?? 'credential'}`}>
          The credential, vault and{!draft.holderPrivateKey ? ' (no holder private key was captured — paste it below)' : ' holder private key'} were
          handed over in memory only and are not stored by the console.
        </Callout>
      )}

      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <Card>
          <CardHeader title="1 · Challenge" description="Challenges are single-use and expire. Creating one does not consume verification quota until verify runs." />
          <CardBody className="space-y-4">
            <Field label="Verifier application" hint={verifiers.length === 0 ? 'No active verifier' : undefined} htmlFor="verify-verifier">
              <Select id="verify-verifier" value={verifierId} onChange={(event) => setVerifierId(event.target.value)} disabled={Boolean(challenge)}>
                <option value="">None (no trust policy)</option>
                {verifiers.map((verifier) => (
                  <option key={verifier.id} value={verifier.id}>
                    {verifier.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="primary" onClick={() => void createChallenge()} disabled={busy || Boolean(challenge)}>
                <PlayCircle className="h-3.5 w-3.5" /> {challenge ? 'Challenge active' : busy ? 'Creating…' : 'Create challenge'}
              </Button>
              {challenge ? (
                <Button type="button" variant="secondary" onClick={() => setChallenge(null)} disabled={busy}>
                  Discard
                </Button>
              ) : null}
              <Button type="button" variant="secondary" size="sm" onClick={() => void loadVerifiers()} disabled={busy}>
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
            {challenge ? (
              <div className="space-y-3 rounded-lg border border-primary/25 bg-primary/[0.05] p-3">
                <CopyField label="Nonce (single use)" value={challenge.nonce} />
                <div className="grid gap-1 text-2xs text-muted">
                  <span>Challenge <Mono>{challenge.challengeId}</Mono></span>
                  <span>Expires {new Date(challenge.expiresAt).toLocaleTimeString()}</span>
                  <span>Purpose {challenge.purpose}</span>
                </div>
              </div>
            ) : (
              <p className="text-2xs leading-relaxed text-faint">A new challenge is required for every verification attempt. Reusing a nonce or challenge returns 409.</p>
            )}
            {verifierId ? (
              <p className="text-2xs leading-relaxed text-faint">
                With a verifier selected, the organisation&apos;s published policy is enforced (issuer, schema, freshness, status list and required
                attributes).
              </p>
            ) : null}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="2 · Presentation" description="Built locally in your browser with the holder key. Nothing is sent except the resulting presentation." />
          <CardBody>
            <form onSubmit={(event) => void runVerification(event)} className="space-y-4">
              <Field label="Credential JSON" htmlFor="verify-credential">
                <Textarea id="verify-credential" rows={7} value={credentialText} onChange={(event) => setCredentialText(event.target.value)} placeholder='{"id":"…","schema":"…","attributeNames":["age_over_18"]}' required />
              </Field>
              <Field label="Attribute vault JSON (contains private openings)" htmlFor="verify-vault">
                <Textarea id="verify-vault" rows={5} value={vaultText} onChange={(event) => setVaultText(event.target.value)} placeholder='[{"name":"age_over_18","value":"true","blinding":"…"}]' required />
              </Field>
              <Field label="Holder private key" htmlFor="verify-holder-key">
                <Textarea id="verify-holder-key" rows={2} value={holderPrivateKey} onChange={(event) => setHolderPrivateKey(event.target.value)} placeholder="0x…" required className="min-h-[52px]" />
              </Field>

              <fieldset className="space-y-2">
                <legend className="flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Eye className="h-3.5 w-3.5" /> Attributes to disclose
                </legend>
                {attributeNames.length === 0 ? (
                  <p className="text-2xs text-faint">Paste a credential JSON above to list its attributes.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {attributeNames.map((name) => (
                      <label key={name} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2/40 px-3 py-1.5 text-xs text-ink">
                        <Checkbox checked={effectiveDisclose.includes(name)} onChange={() => toggleAttribute(name)} />
                        <span className="font-mono text-[11px]">{name}</span>
                      </label>
                    ))}
                  </div>
                )}
                <p className="text-2xs text-faint">Only checked attributes are revealed. Everything else remains hidden inside the signed commitment.</p>
              </fieldset>

              <Button type="submit" variant="primary" disabled={busy || !challenge}>
                <ShieldCheck className="h-3.5 w-3.5" /> {busy ? 'Verifying…' : challenge ? 'Build presentation & verify' : 'Create a challenge first'}
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>

      {result ? (
        <Card>
          <CardHeader title="3 · Result" description={`Request ${result.requestId}`} />
          <CardBody className="space-y-3">
            <ResultBanner valid={result.valid} reason={result.valid ? undefined : result.reason} durationMs={result.durationMs} title={result.valid ? 'Presentation accepted' : 'Presentation rejected'} />
            <div className="grid gap-2 text-xs text-muted sm:grid-cols-2">
              <div>
                Disclosed: <span className="font-mono text-ink">{result.disclosed.length > 0 ? result.disclosed.join(', ') : 'none'}</span>
              </div>
              <div>
                Duration: <span className="text-ink">{result.durationMs} ms</span>
              </div>
              <div>
                Policy: <Mono>{result.policyId ?? 'none'}</Mono>
              </div>
              <div>
                Issuer: <Mono>{result.issuerId ?? 'unknown'}</Mono>
              </div>
            </div>
            {result.reason ? (
              <div className="rounded-lg border border-line bg-surface-2/50 p-3 text-xs text-muted">
                <span className="font-semibold text-ink">Reason code: </span>
                <span className="font-mono text-[11px]">{result.reason}</span>
              </div>
            ) : null}
            <p className="text-2xs leading-relaxed text-faint">
              Every attempt is written to the audit log (success or denied) with request ID and reason — never attribute values. Signed in as{' '}
              {session?.user.email}.
            </p>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
