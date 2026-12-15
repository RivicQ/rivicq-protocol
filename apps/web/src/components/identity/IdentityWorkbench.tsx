'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Eye, EyeOff, Fingerprint, KeyRound, Loader2, LockKeyhole, RefreshCw, ShieldCheck, Stamp } from 'lucide-react';
import {
  DEMO_ISSUER,
  PRESENTATION_ALGORITHM,
  presentCredential,
  verifyCredentialPresentation,
  type Credential,
  type CredentialPresentation,
} from '@rivicq/protocol-core';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Checkbox, Field, Input, Select } from '@/components/ui/Input';
import { CodeBlock, CopyButton } from '@/components/ui/CodeBlock';
import { ResultBanner } from '@/components/ui/ResultBanner';
import { useWallet } from '@/components/providers/WalletProvider';
import { fetchJson, generateNonce, requestVerificationChallenge } from '@/lib/client/http';
import { recordActivity } from '@/lib/client/activity';
import { shortHex } from '@/lib/utils';

interface IssueResponse {
  credential?: Credential;
  vault?: import('@rivicq/protocol-core').AttributeVaultEntry[];
  warning?: string;
  requestId?: string;
  error?: { message: string };
}

interface VerifyResponse {
  valid?: boolean;
  reason?: string;
  disclosed?: Record<string, string>;
  issuer?: string;
  requestId?: string;
  verificationMs?: number;
  error?: { message: string };
}

const initialAttributes = [
  { name: 'fullName', value: 'Ada Lovelace (fictional demo subject)' },
  { name: 'country', value: 'DE' },
  { name: 'birthYear', value: '1990' },
  { name: 'membershipTier', value: 'gold' },
];

const verifierPresets = [
  { id: 'membership', label: 'Membership check', claims: ['country', 'membershipTier'] },
  { id: 'minimal', label: 'Minimal (country only)', claims: ['country'] },
] as const;

export function IdentityWorkbench() {
  const { holder, credentials, selectedCredentialId, selectCredential, addCredential } = useWallet();
  const selected = useMemo(
    () => credentials.find((entry) => entry.id === selectedCredentialId) ?? credentials[0] ?? null,
    [credentials, selectedCredentialId],
  );
  const [attributes, setAttributes] = useState(initialAttributes);
  const [disclose, setDisclose] = useState<string[]>(['country', 'membershipTier']);
  const [nonce, setNonce] = useState('');
  const [requestNonce, setRequestNonce] = useState('');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [challengeInfo, setChallengeInfo] = useState<string | null>(null);
  const [presentation, setPresentation] = useState<CredentialPresentation | null>(null);
  const [verdict, setVerdict] = useState<{ valid: boolean; reason?: string; disclosed?: Record<string, string>; requestId?: string; verificationMs?: number; source: 'local' | 'api' } | null>(null);
  const [busy, setBusy] = useState<'issue' | 'present' | 'challenge' | 'local' | 'api' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tampered, setTampered] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) return;
    setPresentation(null);
    setVerdict(null);
    setError(null);
    setTampered(null);
    setNonce(generateNonce());
    setRequestNonce('');
    setChallengeId(null);
    setChallengeInfo(null);
    const available = selected.credential.attributeNames;
    const defaults = ['country', 'membershipTier'].filter((name) => available.includes(name));
    setDisclose(defaults.length > 0 ? defaults : available.slice(0, 1));
  }, [selected]);

  async function obtainServerChallenge() {
    setBusy('challenge');
    setError(null);
    try {
      const challenge = await requestVerificationChallenge();
      setNonce(challenge.nonce);
      setChallengeId(challenge.challengeId);
      setChallengeInfo(`Single-use server challenge issued · expires ${new Date(challenge.expiresAt).toLocaleTimeString()}`);
      setPresentation(null);
      setVerdict(null);
      setRequestNonce('');
      setTampered(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not obtain a verification challenge.');
    } finally {
      setBusy(null);
    }
  }

  async function issue() {
    if (!holder) return;
    setBusy('issue');
    setError(null);
    setVerdict(null);
    setPresentation(null);
    setTampered(null);
    try {
      const result = await fetchJson<IssueResponse>('/api/v1/credentials/issue-demo', {
        method: 'POST',
        body: JSON.stringify({
          holderPublicKey: holder.publicKey,
          attributes,
          schema: 'rivicq.demo.attributes.v1',
        }),
      });
      if (!result.body.credential || !result.body.vault) {
        throw new Error(result.body.error?.message ?? 'Demo issuance failed.');
      }
      addCredential({
        templateId: 'identity-demo',
        label: 'Identity Workbench credential',
        credential: result.body.credential,
        vault: result.body.vault,
      });
      recordActivity({ kind: 'credential', algorithm: 'demo-issuance', outcome: 'success' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Demo issuance failed.');
      recordActivity({ kind: 'credential', algorithm: 'demo-issuance', outcome: 'failure' });
    } finally {
      setBusy(null);
    }
  }

  function createPresentation() {
    if (!selected || !holder) return;
    setBusy('present');
    setError(null);
    setVerdict(null);
    setTampered(null);
    try {
      if (disclose.length === 0) throw new Error('Select at least one attribute to disclose.');
      if (nonce.trim().length < 8) throw new Error('Provide a verifier nonce of at least 8 characters.');
      const next = presentCredential({
        credential: selected.credential,
        vault: selected.vault,
        holderPrivateKey: holder.privateKey,
        disclose,
        nonce,
      });
      setPresentation(next);
      setRequestNonce(nonce);
      recordActivity({ kind: 'credential', algorithm: PRESENTATION_ALGORITHM, outcome: 'success' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Presentation failed.');
      recordActivity({ kind: 'credential', algorithm: PRESENTATION_ALGORITHM, outcome: 'failure' });
    } finally {
      setBusy(null);
    }
  }

  function verifyLocal() {
    if (!presentation) return;
    setBusy('local');
    try {
      const result = verifyCredentialPresentation(presentation, { trustedIssuers: [DEMO_ISSUER.publicKey] });
      const nonceMatches = presentation.nonce === requestNonce;
      const valid = result.valid && nonceMatches;
      setVerdict({
        ...result,
        valid,
        reason: valid ? result.reason : result.reason ?? 'Presentation does not bind the verifier nonce.',
        source: 'local',
      });
      recordActivity({ kind: 'verification', algorithm: PRESENTATION_ALGORITHM, outcome: valid ? 'success' : 'failure' });
    } finally {
      setBusy(null);
    }
  }

  async function verifyApi() {
    if (!presentation) return;
    setBusy('api');
    setError(null);
    try {
      const activeChallengeId = challengeId;
      if (activeChallengeId) setChallengeId(null);
      const result = await fetchJson<VerifyResponse>('/api/v1/credentials/verify', {
        method: 'POST',
        body: JSON.stringify({
          presentation,
          nonce: requestNonce,
          ...(activeChallengeId ? { challengeId: activeChallengeId } : {}),
        }),
      });
      if (activeChallengeId) {
        setChallengeInfo(result.ok
          ? 'Server challenge consumed. Request a new server nonce for another API verification.'
          : 'Server challenge was rejected or already consumed. Request a new server nonce and recreate the presentation.');
      }
      const valid = result.body.valid === true;
      setVerdict({
        valid,
        reason: result.body.reason ?? result.body.error?.message,
        disclosed: result.body.disclosed,
        requestId: result.body.requestId,
        verificationMs: result.body.verificationMs,
        source: 'api',
      });
      recordActivity({ kind: 'verification', algorithm: PRESENTATION_ALGORITHM, outcome: valid ? 'success' : 'failure', durationMs: result.body.verificationMs });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Verification request failed.');
    } finally {
      setBusy(null);
    }
  }

  function tamperValue() {
    if (!presentation) return;
    if (presentation.disclosed.length === 0) {
      setError('No disclosed attribute exists to tamper with.');
      return;
    }
    const next = { ...presentation, disclosed: presentation.disclosed.map((entry, index) => (index === 0 ? { ...entry, value: `${entry.value}-tampered` } : entry)) };
    setPresentation(next);
    setVerdict(null);
    setTampered('disclosed attribute value');
  }

  function tamperNonce() {
    setRequestNonce(generateNonce());
    setVerdict(null);
    setTampered('verifier nonce');
  }

  function resetPresentation() {
    setPresentation(null);
    setVerdict(null);
    setError(null);
    setTampered(null);
    setRequestNonce('');
    setChallengeId(null);
    setChallengeInfo(null);
    setNonce(generateNonce());
  }

  const credentialJson = selected ? JSON.stringify(selected.credential, null, 2) : '';
  const vaultJson = selected ? JSON.stringify(selected.vault, null, 2) : '';
  const presentationJson = presentation ? JSON.stringify(presentation, null, 2) : '';
  const attributeNames = selected?.credential.attributeNames ?? [];
  const disclosedNow = attributeNames.filter((name) => disclose.includes(name));
  const withheldNow = attributeNames.filter((name) => !disclose.includes(name));

  return (
    <div className="space-y-4">
      <Callout variant="danger" title="Demo issuer — not an identity authority">
        Credentials on this page are signed with a public, deterministic demo key. Anyone can mint them. This demonstrates
        selective disclosure and proof mechanics only; it provides no KYC, government identity, eIDAS, revocation or real-world
        assurance. All attribute values are fictional.
      </Callout>

      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <div className="space-y-4">
          <section className="rounded-xl border border-line bg-surface/70 p-4" aria-labelledby="disclosure-vault-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="disclosure-vault-heading" className="text-sm font-semibold text-ink">1 · Holder credential</h2>
                <p className="mt-0.5 text-2xs text-faint">Session wallet · in memory only · cleared on refresh</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={selected ? 'implemented' : 'neutral'} dot>{selected ? 'Credential loaded' : 'No credential yet'}</Badge>
                <Link href="/credentials" className="text-2xs font-medium text-primary-strong hover:underline">Manage credentials</Link>
              </div>
            </div>

            <div className="mt-3 space-y-3">
              {credentials.length > 0 ? (
                <Field label="Active credential" hint={`${credentials.length} in session wallet`}>
                  <Select
                    value={selected?.id ?? ''}
                    onChange={(event) => selectCredential(event.target.value)}
                    aria-label="Active credential"
                  >
                    {credentials.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.label} · {entry.credential.attributeNames.length} claims
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : null}
              <Field label="Holder public key" hint="Session-only keypair">
                <Input readOnly value={holder?.publicKey ?? 'Generating…'} className="mono text-[11px]" aria-label="Holder public key" />
              </Field>

              {!selected ? (
                <div className="rounded-lg border border-dashed border-line px-3 py-4">
                  <div className="flex gap-2 text-xs font-medium text-ink"><KeyRound className="h-4 w-4 text-primary-strong" /> Issue a credential to begin, or create one in Credential Manager.</div>
                  <p className="mt-1 text-2xs leading-relaxed text-muted">
                    This fallback form creates a four-claim demo credential for the workbench. For tailored credential templates, use{' '}
                    <Link href="/credentials" className="text-primary-strong hover:underline">Credential Manager</Link>.
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {attributes.map((attribute, index) => (
                      <Field key={attribute.name} label={attribute.name}>
                        <Input
                          value={attribute.value}
                          aria-label={attribute.name}
                          onChange={(event) =>
                            setAttributes((current) =>
                              current.map((candidate, candidateIndex) =>
                                candidateIndex === index ? { ...candidate, value: event.target.value } : candidate,
                              ),
                            )
                          }
                        />
                      </Field>
                    ))}
                  </div>
                  <div className="mt-3">
                    <Button size="sm" variant="primary" onClick={issue} disabled={busy !== null || !holder}>
                      {busy === 'issue' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Stamp className="h-3.5 w-3.5" />}
                      Issue demo credential
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-line bg-black/20 px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-2xs">
                    <Badge variant="neutral">Schema {selected.credential.schema}</Badge>
                    <span className="text-faint">Issuer {selected.credential.issuer}</span>
                    <span className="ml-auto text-faint">{new Date(selected.credential.issuedAt).toLocaleString()}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {attributeNames.map((name) => (
                      <span key={name} className="mono rounded-md border border-line px-2 py-0.5 text-2xs text-muted">{name}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-line bg-surface/70 p-4" aria-labelledby="disclosure-choose-heading">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 id="disclosure-choose-heading" className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-[10px] font-semibold text-primary-strong">2</span>
                  Selective presentation
                </h2>
              </div>
              <Badge variant="experimental">Experimental</Badge>
            </div>
            <p className="mt-2 text-2xs leading-relaxed text-muted">
              Choose exactly which attributes the verifier may see. Everything else remains hidden in the holder vault; only
              Merkle openings for selected attributes are sent.
            </p>

            {selected ? (
              <>
                <div className="mt-3 flex flex-wrap gap-2">
                  {verifierPresets.map((preset) => (
                    <Button
                      key={preset.id}
                      size="sm"
                      variant="outline"
                      onClick={() => setDisclose(preset.claims.filter((name) => attributeNames.includes(name)))}
                      disabled={presentation !== null}
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-line bg-black/20 p-3">
                    <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Choose attributes</div>
                    <div className="mt-2 space-y-2">
                      {attributeNames.map((name) => (
                        <label key={name} className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                          <Checkbox
                            checked={disclose.includes(name)}
                            onChange={(event) =>
                              setDisclose((current) => (event.target.checked ? [...current, name] : current.filter((item) => item !== name)))
                            }
                          />
                          <span className="mono">{name}</span>
                          <span className="ml-auto text-2xs text-faint">{disclose.includes(name) ? 'disclosed' : 'hidden'}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border border-primary/25 bg-primary/[0.05] p-3" aria-live="polite">
                    <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-primary-strong">Before you present</div>
                    <div className="mt-2 text-2xs leading-relaxed text-muted">
                      <div className="flex items-start gap-1.5 text-ink">
                        <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                        <span><span className="font-medium">Verifier learns:</span> {disclosedNow.length ? disclosedNow.join(', ') : 'no attribute values'}</span>
                      </div>
                      <div className="mt-1.5 flex items-start gap-1.5">
                        <EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-strong" />
                        <span><span className="font-medium text-ink">Never sent:</span> {withheldNow.length ? withheldNow.join(', ') : 'nothing else — all claims selected'}</span>
                      </div>
                      <div className="mt-1.5">
                        <span className="font-medium text-ink">Still sent:</span> issuer signature, credential digest, selected disclosure openings, holder proof and verifier nonce. The vault never leaves this tab.
                      </div>
                    </div>
                    {disclose.includes('fullName') ? (
                      <div className="mt-2 flex items-start gap-1.5 rounded-md border border-warning/30 bg-warning/[0.06] px-2 py-1.5 text-2xs text-warning">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        fullName is identifying data. Prefer a non-identifying predicate or a minimal claim set.
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
                  <Field label="Verifier nonce" hint={`${challengeId ? 'Single-use server challenge' : 'Fresh per verification'} · 8+ characters`}>
                    <Input
                      value={nonce}
                      onChange={(event) => {
                        setNonce(event.target.value);
                        setChallengeId(null);
                        setChallengeInfo(null);
                      }}
                      className="mono text-[11px]"
                      aria-label="Verifier nonce"
                    />
                  </Field>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setNonce(generateNonce());
                        setChallengeId(null);
                        setChallengeInfo(null);
                      }}
                      disabled={busy !== null}
                      className="h-[38px]"
                    >
                      New nonce
                    </Button>
                    <Button size="sm" variant="primary" onClick={obtainServerChallenge} disabled={busy !== null} className="h-[38px]">
                      {busy === 'challenge' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                      Server nonce
                    </Button>
                  </div>
                </div>
                {challengeInfo ? (
                  <div className="mt-2 rounded-md border border-primary/25 bg-primary/[0.04] px-2.5 py-1.5 text-2xs text-muted">
                    {challengeInfo}
                  </div>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="primary" onClick={createPresentation} disabled={busy !== null || disclose.length === 0 || !holder}>
                    {busy === 'present' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LockKeyhole className="h-3.5 w-3.5" />}
                    Create presentation
                  </Button>
                  {presentation ? (
                    <Button size="sm" variant="ghost" onClick={resetPresentation} disabled={busy !== null}>
                      <RefreshCw className="h-3.5 w-3.5" /> Start over
                    </Button>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="mt-3 rounded-md border border-dashed border-line px-3 py-7 text-center text-2xs text-faint">
                Issue or load a credential first.
              </div>
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface/70 p-4" aria-labelledby="disclosure-verify-heading">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-[10px] font-semibold text-primary-strong">3</span>
                <h2 id="disclosure-verify-heading" className="text-sm font-semibold text-ink">Verifier checks</h2>
              </div>
              <Badge variant="implemented" dot>Allowlisted issuer</Badge>
            </div>
            <div className="mt-3 space-y-2">
              <div className="rounded-md border border-line bg-black/20 px-2.5 py-1.5 text-2xs text-faint">
                The API trusts only the demo issuer key:{' '}
                <span className="mono text-muted">{shortHex(DEMO_ISSUER.publicKey, 14, 8)}</span>
              </div>
              <Field label="Verifier nonce used for this request">
                <Input value={requestNonce} readOnly className="mono text-[11px]" placeholder="Created with the presentation" aria-label="Request nonce" />
              </Field>
              <div className="rounded-md border border-line bg-black/20 px-2.5 py-1.5 text-2xs text-faint">
                {challengeId
                  ? 'A single-use server challenge is attached to the next API verification request. Failed attempts also consume it.'
                  : 'Using the nonce bound at presentation creation. Fetch a server nonce and recreate the presentation for a server-tracked single-use challenge.'}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={verifyLocal} disabled={!presentation || busy !== null}>
                  <ShieldCheck className="h-3.5 w-3.5" /> Verify locally
                </Button>
                <Button size="sm" variant="secondary" onClick={verifyApi} disabled={!presentation || busy !== null}>
                  {busy === 'api' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Fingerprint className="h-3.5 w-3.5" />}
                  Verify via API
                </Button>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-line pt-2">
                <Button size="sm" variant="ghost" onClick={tamperValue} disabled={!presentation}>
                  <AlertTriangle className="h-3.5 w-3.5" /> Tamper value
                </Button>
                <Button size="sm" variant="ghost" onClick={tamperNonce} disabled={!presentation}>
                  <AlertTriangle className="h-3.5 w-3.5" /> Use different nonce
                </Button>
              </div>
              {tampered ? (
                <Callout variant="warning" title={`Modified ${tampered}`}>
                  {tampered === 'verifier nonce'
                    ? 'The presentation is bound to the nonce chosen at creation. Verification with a different verifier nonce must fail.'
                    : 'The disclosed value no longer hashes to the issuer-signed attributes root. Verification must fail.'}
                </Callout>
              ) : null}
              {error ? <Callout variant="danger" title="Error">{error}</Callout> : null}
              {verdict ? (
                <div className="space-y-2">
                  <ResultBanner
                    valid={verdict.valid}
                    title={verdict.valid ? `Presentation accepted · ${verdict.source} verifier` : 'Presentation rejected'}
                    reason={verdict.reason}
                    durationMs={verdict.verificationMs}
                  />
                  {verdict.disclosed ? (
                    <div className="rounded-lg border border-line bg-black/20 p-3">
                      <div className="text-2xs uppercase tracking-[0.08em] text-faint">Verifier learned only</div>
                      <div className="mt-1.5 space-y-1">
                        {Object.entries(verdict.disclosed).map(([key, value]) => (
                          <div key={key} className="flex justify-between gap-3 text-xs">
                            <span className="text-muted">{key}</span>
                            <span className="mono text-right text-ink">{value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {verdict.requestId ? <div className="mono text-2xs text-faint">requestId {verdict.requestId}</div> : null}
                </div>
              ) : (
                <ResultBanner valid={null} />
              )}
            </div>
          </section>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Public credential</h2>
              <Badge variant="neutral">Signed by demo issuer</Badge>
            </div>
            <div className="mt-2">
              <CodeBlock
                title="credential.json"
                code={credentialJson || '// Issue a demo credential to inspect the signed public document.'}
                maxHeight={240}
              />
            </div>
          </div>

          <div className="rounded-xl border border-warning/25 bg-warning/[0.03] p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <KeyRound className="h-4 w-4 text-warning" /> Holder vault (private)
              </h2>
              {vaultJson ? <CopyButton value={vaultJson} label="Copy vault" /> : null}
            </div>
            <p className="mt-1 text-2xs leading-relaxed text-muted">
              Contains attribute values, salts and Merkle paths. Keep it in the holder client. Never upload it wholesale or include
              it in a presentation.
            </p>
            <div className="mt-2">
              <CodeBlock title="vault.json — private witness" code={vaultJson || '// Vault appears here after issuance.'} maxHeight={220} />
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Presentation</h2>
              {presentationJson ? <CopyButton value={presentationJson} label="Copy" /> : null}
            </div>
            <p className="mt-1 text-2xs leading-relaxed text-muted">
              This is what a verifier receives: the credential, selected openings, nonce and holder proof. Unselected attribute
              values are absent.
            </p>
            <div className="mt-2">
              <CodeBlock title="presentation.json" code={presentationJson || '// Create a presentation to inspect the disclosure.'} maxHeight={300} />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface/50 p-4">
        <div className="flex items-start gap-2.5">
          <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
          <div className="text-2xs leading-relaxed text-muted">
            <span className="font-semibold text-ink">Trust chain:</span> the verifier trusts an issuer key (here, only the demo
            key), checks the issuer signature over the credential including the attributes root, verifies each opening against
            that root, then checks the holder&apos;s Schnorr proof bound to the credential digest and verifier nonce. A valid result
            means the presentation matches a demo-signed credential. It does not mean the attributes are true.
          </div>
        </div>
      </div>
    </div>
  );
}
