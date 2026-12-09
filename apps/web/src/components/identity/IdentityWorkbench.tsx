'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Fingerprint, KeyRound, Loader2, LockKeyhole, RefreshCw, ShieldCheck, Stamp } from 'lucide-react';
import {
  DEMO_ISSUER,
  PRESENTATION_ALGORITHM,
  generateKeyPair,
  presentCredential,
  verifyCredentialPresentation,
  type AttributeVaultEntry,
  type Credential,
  type CredentialPresentation,
} from '@rivicq/protocol-core';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Checkbox, Field, Input } from '@/components/ui/Input';
import { CodeBlock, CopyButton } from '@/components/ui/CodeBlock';
import { ResultBanner } from '@/components/ui/ResultBanner';
import { fetchJson, generateNonce } from '@/lib/client/http';
import { recordActivity } from '@/lib/client/activity';
import { shortHex } from '@/lib/utils';

interface IssueResponse {
  credential?: Credential;
  vault?: AttributeVaultEntry[];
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

export function IdentityWorkbench() {
  const [holder, setHolder] = useState<{ privateKey: string; publicKey: string } | null>(null);
  const [attributes, setAttributes] = useState(initialAttributes);
  const [issued, setIssued] = useState<{ credential: Credential; vault: AttributeVaultEntry[] } | null>(null);
  const [issueRequestId, setIssueRequestId] = useState<string | null>(null);
  const [disclose, setDisclose] = useState<string[]>(['country', 'membershipTier']);
  const [nonce, setNonce] = useState('');
  const [requestNonce, setRequestNonce] = useState('');
  const [presentation, setPresentation] = useState<CredentialPresentation | null>(null);
  const [verdict, setVerdict] = useState<{ valid: boolean; reason?: string; disclosed?: Record<string, string>; requestId?: string; verificationMs?: number; source: 'local' | 'api' } | null>(null);
  const [busy, setBusy] = useState<'issue' | 'present' | 'local' | 'api' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tampered, setTampered] = useState<string | null>(null);

  useEffect(() => {
    setHolder(generateKeyPair());
  }, []);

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
      setIssued({ credential: result.body.credential, vault: result.body.vault });
      setIssueRequestId(result.body.requestId ?? null);
      setNonce(generateNonce());
      setRequestNonce('');
      recordActivity({ kind: 'credential', algorithm: 'demo-issuance', outcome: 'success' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Demo issuance failed.');
      recordActivity({ kind: 'credential', algorithm: 'demo-issuance', outcome: 'failure' });
    } finally {
      setBusy(null);
    }
  }

  function createPresentation() {
    if (!issued || !holder) return;
    setBusy('present');
    setError(null);
    setVerdict(null);
    setTampered(null);
    try {
      if (disclose.length === 0) throw new Error('Select at least one attribute to disclose.');
      const next = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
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
      setVerdict({ ...result, source: 'local' });
      recordActivity({ kind: 'verification', algorithm: PRESENTATION_ALGORITHM, outcome: result.valid ? 'success' : 'failure' });
    } finally {
      setBusy(null);
    }
  }

  async function verifyApi() {
    if (!presentation) return;
    setBusy('api');
    setError(null);
    try {
      const result = await fetchJson<VerifyResponse>('/api/v1/credentials/verify', {
        method: 'POST',
        body: JSON.stringify({ presentation, nonce: requestNonce }),
      });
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

  function reset() {
    setIssued(null);
    setPresentation(null);
    setVerdict(null);
    setError(null);
    setTampered(null);
    setIssueRequestId(null);
    setNonce('');
    setRequestNonce('');
    setHolder(generateKeyPair());
  }

  const vaultJson = issued ? JSON.stringify(issued.vault, null, 2) : '';
  const presentationJson = presentation ? JSON.stringify(presentation, null, 2) : '';

  return (
    <div className="space-y-4">
      <Callout variant="danger" title="Demo issuer — not an identity authority">
        Credentials on this page are signed with a public, deterministic demo key. Anyone can mint them. This demonstrates
        selective disclosure and proof mechanics only; it provides no KYC, government identity, eIDAS, revocation or real-world
        assurance. All attribute values are fictional.
      </Callout>

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-4">
          <section className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-[10px] font-semibold text-primary-strong">1</span>
                <h2 className="text-sm font-semibold text-ink">Holder &amp; attributes</h2>
              </div>
              <Badge variant="demo">Demo</Badge>
            </div>
            <div className="mt-3 space-y-3">
              <Field label="Holder public key" hint="Session-only keypair">
                <Input readOnly value={holder?.publicKey ?? 'Generating…'} className="mono text-[11px]" />
              </Field>
              <div className="grid gap-2 sm:grid-cols-2">
                {attributes.map((attribute, index) => (
                  <Field key={attribute.name} label={attribute.name}>
                    <Input
                      value={attribute.value}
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
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="primary" onClick={issue} disabled={busy !== null || !holder}>
                  {busy === 'issue' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Stamp className="h-3.5 w-3.5" />}
                  Issue demo credential
                </Button>
                <Button size="sm" variant="ghost" onClick={reset} disabled={busy !== null}>
                  <RefreshCw className="h-3.5 w-3.5" /> Reset
                </Button>
              </div>
              {issueRequestId ? <div className="mono text-2xs text-faint">issuance requestId {issueRequestId}</div> : null}
            </div>
          </section>

          <section className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-[10px] font-semibold text-primary-strong">2</span>
                <h2 className="text-sm font-semibold text-ink">Selective presentation</h2>
              </div>
              <Badge variant="experimental">Experimental</Badge>
            </div>
            <p className="mt-2 text-2xs leading-relaxed text-muted">
              Choose exactly which attributes the verifier may see. Everything else remains hidden in the holder vault; only
              Merkle openings for selected attributes are sent.
            </p>
            <div className="mt-3 space-y-2">
              {issued?.credential.attributeNames.map((name) => (
                <label key={name} className="flex items-center gap-2 rounded-md border border-line bg-black/20 px-2.5 py-1.5 text-xs text-muted">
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
              {!issued ? <div className="rounded-md border border-dashed border-line px-3 py-5 text-center text-2xs text-faint">Issue the credential first.</div> : null}
            </div>
            <div className="mt-3 space-y-2">
              <Field label="Verifier nonce" hint="Fresh per verification">
                <div className="flex gap-2">
                  <Input value={nonce} onChange={(event) => setNonce(event.target.value)} className="mono text-[11px]" />
                  <Button size="sm" variant="secondary" onClick={() => setNonce(generateNonce())} disabled={!issued}>
                    New
                  </Button>
                </div>
              </Field>
              <Button size="sm" variant="primary" onClick={createPresentation} disabled={!issued || busy !== null || disclose.length === 0}>
                {busy === 'present' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LockKeyhole className="h-3.5 w-3.5" />}
                Create presentation
              </Button>
            </div>
          </section>

          <section className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-[10px] font-semibold text-primary-strong">3</span>
                <h2 className="text-sm font-semibold text-ink">Verifier checks</h2>
              </div>
              <Badge variant="implemented" dot>Allowlisted issuer</Badge>
            </div>
            <div className="mt-3 space-y-2">
              <div className="rounded-md border border-line bg-black/20 px-2.5 py-1.5 text-2xs text-faint">
                The API trusts only the demo issuer key:{' '}
                <span className="mono text-muted">{shortHex(DEMO_ISSUER.publicKey, 14, 8)}</span>
              </div>
              <Field label="Verifier nonce used for this request">
                <Input value={requestNonce} readOnly className="mono text-[11px]" placeholder="Created with the presentation" />
              </Field>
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
                    title={verdict.valid ? 'Presentation accepted' : 'Presentation rejected'}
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
                code={issued ? JSON.stringify(issued.credential, null, 2) : '// Issue a demo credential to inspect the signed public document.'}
                maxHeight={260}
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
              <CodeBlock title="vault.json — private witness" code={vaultJson || '// Vault appears here after issuance.'} maxHeight={230} />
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
