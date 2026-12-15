'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Fingerprint,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Stamp,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { AttributeVaultEntry, Credential } from '@rivicq/protocol-core';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { CodeBlock, DownloadButton } from '@/components/ui/CodeBlock';
import { Field, Input } from '@/components/ui/Input';
import { useWallet } from '@/components/providers/WalletProvider';
import { fetchJson } from '@/lib/client/http';
import { recordActivity } from '@/lib/client/activity';
import { shortHex } from '@/lib/utils';

interface IssueResponse {
  credential?: Credential;
  vault?: AttributeVaultEntry[];
  requestId?: string;
  error?: { message: string };
}

interface TemplateAttribute {
  name: string;
  label: string;
  value: string;
}

interface CredentialTemplate {
  id: string;
  label: string;
  category: string;
  summary: string;
  verifierUse: string;
  attributes: TemplateAttribute[];
  recommendedDisclosure: string[];
  passportHint?: string;
}

const templates: CredentialTemplate[] = [
  {
    id: 'membership',
    label: 'Community membership',
    category: 'Access',
    summary: 'Prove membership tier and jurisdiction without revealing the member directory fields.',
    verifierUse: 'Token-gated community or member service checks membershipTier and country only.',
    attributes: [
      { name: 'fullName', label: 'Full name', value: 'Ada Lovelace (fictional subject)' },
      { name: 'memberId', label: 'Member ID', value: 'MEM-2026-0042' },
      { name: 'country', label: 'Country', value: 'DE' },
      { name: 'membershipTier', label: 'Membership tier', value: 'gold' },
      { name: 'memberSince', label: 'Member since', value: '2023' },
    ],
    recommendedDisclosure: ['country', 'membershipTier'],
  },
  {
    id: 'professional',
    label: 'Professional certification',
    category: 'Workforce',
    summary: 'Present an active certification and specialty to an employer without exposing identity fields.',
    verifierUse: 'Hiring or vendor onboarding checks certification, specialty and status only.',
    attributes: [
      { name: 'fullName', label: 'Full name', value: 'Grace Hopper (fictional subject)' },
      { name: 'certId', label: 'Certification ID', value: 'CERT-2026-118' },
      { name: 'certification', label: 'Certification', value: 'Cloud Security Engineer' },
      { name: 'specialty', label: 'Specialty', value: 'Applied cryptography' },
      { name: 'status', label: 'Status', value: 'active' },
    ],
    recommendedDisclosure: ['certification', 'specialty', 'status'],
  },
  {
    id: 'supplier',
    label: 'Supplier eligibility',
    category: 'Procurement',
    summary: 'Prove supplier tier, jurisdiction and insurance limit without disclosing commercial identifiers.',
    verifierUse: 'Procurement portal checks supplierTier, country and insuranceLimitK.',
    attributes: [
      { name: 'companyName', label: 'Company name', value: 'Northstar Labs (fictional supplier)' },
      { name: 'registrationNumber', label: 'Registration number', value: 'REG-DE-8842' },
      { name: 'country', label: 'Country', value: 'DE' },
      { name: 'supplierTier', label: 'Supplier tier', value: 'tier-2' },
      { name: 'insuranceLimitK', label: 'Insurance limit (thousand EUR)', value: '2500' },
    ],
    recommendedDisclosure: ['supplierTier', 'country', 'insuranceLimitK'],
  },
  {
    id: 'event',
    label: 'Event access',
    category: 'Access',
    summary: 'Prove ticket tier and access zone without disclosing a display name or booking reference.',
    verifierUse: 'Venue gate checks ticketTier and accessZone; ticketId can be matched locally by the venue.',
    attributes: [
      { name: 'displayName', label: 'Display name', value: 'Pioneer 27 (fictional attendee)' },
      { name: 'ticketId', label: 'Ticket ID', value: 'TKT-2026-7781' },
      { name: 'ticketTier', label: 'Ticket tier', value: 'builder' },
      { name: 'accessZone', label: 'Access zone', value: 'primary-stage' },
      { name: 'eventYear', label: 'Event year', value: '2026' },
    ],
    recommendedDisclosure: ['ticketTier', 'accessZone'],
  },
  {
    id: 'age-band',
    label: 'Issuer-attested age band',
    category: 'Eligibility',
    summary: 'A demo issuer signs an age band claim; disclosure avoids sharing a date of birth or exact age.',
    verifierUse: 'Age-restricted demo access checks ageBand and country. For threshold proofs without revealing age, use Privacy Passport level 2+.',
    attributes: [
      { name: 'subjectRef', label: 'Subject reference', value: 'SUBJ-ANON-0091' },
      { name: 'country', label: 'Country', value: 'DE' },
      { name: 'ageBand', label: 'Age band', value: '25-34' },
      { name: 'eligibility', label: 'Eligibility', value: 'adult' },
    ],
    recommendedDisclosure: ['eligibility', 'country'],
    passportHint: 'Need a mathematical threshold proof (for example age ≥ 18) instead of revealing a signed band? Use the Privacy Passport range-proof workflow.',
  },
];

const inputClass = 'mono text-[11px]';

export function CredentialManager() {
  const router = useRouter();
  const { holder, credentials, selectedCredentialId, selectCredential, addCredential, removeCredential, resetWallet } = useWallet();
  const [templateId, setTemplateId] = useState(templates[0]!.id);
  const template = useMemo(() => templates.find((entry) => entry.id === templateId)!, [templateId]);
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(templates[0]!.attributes.map((attribute) => [attribute.name, attribute.value])),
  );
  const [label, setLabel] = useState(templates[0]!.label);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedId, setIssuedId] = useState<string | null>(null);
  const active = credentials.find((entry) => entry.id === selectedCredentialId) ?? credentials[0] ?? null;

  function chooseTemplate(nextId: string) {
    const next = templates.find((entry) => entry.id === nextId);
    if (!next) return;
    setTemplateId(nextId);
    setLabel(next.label);
    setDraft(Object.fromEntries(next.attributes.map((attribute) => [attribute.name, attribute.value])));
    setError(null);
    setIssuedId(null);
  }

  async function issueCredential() {
    if (!holder) return;
    setBusy(true);
    setError(null);
    setIssuedId(null);
    try {
      const attributes = template.attributes.map((attribute) => ({
        name: attribute.name,
        value: (draft[attribute.name] ?? '').trim(),
      }));
      if (attributes.some((attribute) => attribute.value.length === 0)) {
        throw new Error('All credential attributes need a value for this demo.');
      }
      const result = await fetchJson<IssueResponse>('/api/v1/credentials/issue-demo', {
        method: 'POST',
        body: JSON.stringify({
          holderPublicKey: holder.publicKey,
          attributes,
          schema: `rivicq.demo.${template.id}.v1`,
        }),
      });
      if (!result.body.credential || !result.body.vault) {
        throw new Error(result.body.error?.message ?? 'Credential issuance failed.');
      }
      const created = addCredential({
        templateId: template.id,
        label: label.trim() || template.label,
        credential: result.body.credential,
        vault: result.body.vault,
      });
      setIssuedId(created.id);
      recordActivity({ kind: 'credential', algorithm: 'demo-issuance', outcome: 'success' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Credential issuance failed.');
      recordActivity({ kind: 'credential', algorithm: 'demo-issuance', outcome: 'failure' });
    } finally {
      setBusy(false);
    }
  }

  function presentCredential(id: string) {
    selectCredential(id);
    router.push('/disclosure');
  }

  return (
    <div className="space-y-4">
      <Callout variant="warning" title="Session-only credential wallet · demo issuer">
        Credentials are signed by a public deterministic demo key, so anyone can mint them. The wallet, holder private key and
        vaults live in memory for this tab only: refreshing clears them. No credential is written to localStorage, cookies,
        logs or a server database. Use this to exercise issuance and disclosure mechanics, not real identity assurance.
      </Callout>

      <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-4">
          <section className="rounded-xl border border-line bg-surface/70 p-4" aria-labelledby="credential-template-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="credential-template-heading" className="text-sm font-semibold text-ink">1 · Choose an issuance template</h2>
                <p className="mt-0.5 text-2xs text-faint">Five realistic use cases, all backed by the same demo credential API.</p>
              </div>
              <Badge variant="demo">Demo issuer</Badge>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Credential templates">
              {templates.map((entry) => {
                const selected = entry.id === templateId;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => chooseTemplate(entry.id)}
                    aria-pressed={selected}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      selected ? 'border-primary/50 bg-primary/[0.08]' : 'border-line bg-black/20 hover:border-line-strong'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">{entry.label}</span>
                      {selected ? <CheckCircle2 className="h-3.5 w-3.5 text-primary-strong" /> : <Badge variant="neutral">{entry.category}</Badge>}
                    </div>
                    <p className="mt-1 text-2xs leading-relaxed text-muted">{entry.summary}</p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-line bg-surface/70 p-4" aria-labelledby="credential-form-heading">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-[10px] font-semibold text-primary-strong">2</span>
              <h2 id="credential-form-heading" className="text-sm font-semibold text-ink">Review and issue</h2>
            </div>
            <p className="mt-2 text-2xs leading-relaxed text-muted">
              <span className="font-medium text-ink">Intended verifier use:</span> {template.verifierUse}
            </p>
            <div className="mt-3 space-y-3">
              <Field label="Wallet label" hint="Shown only in this session">
                <Input value={label} onChange={(event) => setLabel(event.target.value)} aria-label="Wallet credential label" />
              </Field>
              <Field label="Holder public key" hint="Fresh session-only keypair">
                <Input readOnly value={holder?.publicKey ?? 'Generating…'} className={inputClass} aria-label="Holder public key" />
              </Field>
              <div className="grid gap-2 sm:grid-cols-2">
                {template.attributes.map((attribute) => (
                  <Field key={attribute.name} label={attribute.label} hint={attribute.name}>
                    <Input
                      value={draft[attribute.name] ?? ''}
                      className={inputClass}
                      aria-label={attribute.label}
                      onChange={(event) => setDraft((current) => ({ ...current, [attribute.name]: event.target.value }))}
                    />
                  </Field>
                ))}
              </div>
              <div className="rounded-lg border border-line bg-black/20 px-3 py-2 text-2xs leading-relaxed text-muted">
                <span className="font-semibold text-ink">Suggested minimal disclosure:</span>{' '}
                <span className="mono text-primary-strong">{template.recommendedDisclosure.join(', ')}</span>. The verifier can
                receive these claims without the remaining fields. This is selective disclosure, not a zero-knowledge range proof.
              </div>
              {template.passportHint ? (
                <Callout variant="info" title="Threshold proof option">
                  {template.passportHint}{' '}
                  <Link href="/passport" className="font-medium text-primary-strong underline underline-offset-2">Open Privacy Passport</Link>
                </Callout>
              ) : null}
              {error ? <Callout variant="danger" title="Issuance error">{error}</Callout> : null}
              {issuedId ? (
                <Callout variant="success" title="Demo credential issued">
                  Added to this session wallet. Next, choose what the verifier may see in Selective Disclosure.
                </Callout>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="sm" onClick={issueCredential} disabled={busy || !holder}>
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Stamp className="h-3.5 w-3.5" />}
                  Issue demo credential
                </Button>
                {issuedId ? (
                  <Button size="sm" variant="secondary" onClick={() => presentCredential(issuedId)}>
                    <ArrowRight className="h-3.5 w-3.5" /> Present minimally
                  </Button>
                ) : null}
                <Button size="sm" variant="ghost" onClick={() => { chooseTemplate(templateId); }}>
                  <RefreshCw className="h-3.5 w-3.5" /> Reset form
                </Button>
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-xl border border-line bg-surface/70 p-4" aria-labelledby="credential-wallet-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="credential-wallet-heading" className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Wallet className="h-4 w-4 text-primary-strong" /> Session credential wallet
              </h2>
              <div className="flex items-center gap-2">
                <Badge variant={credentials.length ? 'implemented' : 'neutral'} dot>{credentials.length} credential{credentials.length === 1 ? '' : 's'}</Badge>
                {credentials.length > 0 ? (
                  <button
                    type="button"
                    onClick={resetWallet}
                    className="inline-flex items-center gap-1 text-2xs font-medium text-faint hover:text-danger"
                  >
                    <Trash2 className="h-3 w-3" /> Clear wallet
                  </button>
                ) : null}
              </div>
            </div>
            <p className="mt-1 text-2xs leading-relaxed text-muted">
              In-memory only. Selecting a credential here makes it available to the Selective Disclosure workbench in this tab.
            </p>

            <div className="mt-3 space-y-2">
              {credentials.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line px-4 py-8 text-center">
                  <KeyRound className="mx-auto h-5 w-5 text-faint" />
                  <div className="mt-2 text-xs font-medium text-muted">No credentials in this session</div>
                  <p className="mt-1 text-2xs text-faint">Issue a demo credential with a template to populate the wallet.</p>
                </div>
              ) : null}
              {credentials.map((entry) => {
                const selected = entry.id === (active?.id ?? '');
                return (
                  <div
                    key={entry.id}
                    className={`rounded-lg border p-3 transition-colors ${selected ? 'border-primary/40 bg-primary/[0.06]' : 'border-line bg-black/20'}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => selectCredential(entry.id)}
                          className="text-left text-xs font-semibold text-ink hover:text-primary-strong"
                          aria-pressed={selected}
                        >
                          {entry.label}
                        </button>
                        <div className="mt-0.5 text-2xs text-faint">
                          {entry.credential.schema} · issued {new Date(entry.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="outline" onClick={() => presentCredential(entry.id)}>
                          Present <ArrowRight className="h-3 w-3" />
                        </Button>
                        <button
                          type="button"
                          onClick={() => removeCredential(entry.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-faint hover:bg-danger/10 hover:text-danger"
                          aria-label={`Remove ${entry.label} from session wallet`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {entry.credential.attributeNames.map((name) => (
                        <span key={name} className="mono rounded-md border border-line px-1.5 py-0.5 text-[10px] text-muted">{name}</span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {active ? (
            <section className="rounded-xl border border-line bg-surface/70 p-4" aria-labelledby="credential-public-heading">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="credential-public-heading" className="text-sm font-semibold text-ink">Public credential document</h2>
                <div className="flex items-center gap-2">
                  <Badge variant="neutral"><Fingerprint className="h-3 w-3" /> {shortHex(active.credential.issuer, 18, 8)}</Badge>
                  <DownloadButton
                    data={JSON.stringify(active.credential, null, 2)}
                    filename="rivicq-demo-credential.json"
                    label="Download public JSON"
                  />
                </div>
              </div>
              <p className="mt-1 text-2xs leading-relaxed text-muted">
                Safe-to-share public credential: issuer signature, attributes root and claim names. The vault with values, salts
                and Merkle paths stays in memory and is never shown in this document.
              </p>
              <div className="mt-2">
                <CodeBlock title="credential.json — public" code={JSON.stringify(active.credential, null, 2)} maxHeight={280} />
              </div>
            </section>
          ) : null}

          <section className="rounded-xl border border-line bg-surface/50 p-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
              <div className="text-2xs leading-relaxed text-muted">
                <span className="font-semibold text-ink">What is and is not guaranteed:</span> issuance returns a real core
                signature-bound credential and Merkle vault. The API is a demo endpoint with a public issuer key. There is no
                revocation registry, production issuer onboarding, KYC or persistence. Verification failures are reported as
                failures; no result is simulated.
                <div className="mt-2 flex flex-wrap gap-2">
                  <ButtonLink href="/docs/SECURITY_MODEL" size="sm" variant="ghost"><ShieldCheck className="h-3.5 w-3.5" /> Security model</ButtonLink>
                  <ButtonLink href="/docs/PRIVACY_PASSPORT" size="sm" variant="ghost"><BadgeCheck className="h-3.5 w-3.5" /> Passport specification</ButtonLink>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
