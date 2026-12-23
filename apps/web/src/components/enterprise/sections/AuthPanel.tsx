'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, Input } from '@/components/ui/Input';
import { Callout } from '@/components/ui/Callout';
import { api, errorMessage } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import { ErrorNote } from '../ui';

type Mode = 'login' | 'signup';

export function AuthPanel() {
  const { refresh } = useEnterprise();
  const [mode, setMode] = useState<Mode>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      if (mode === 'login') {
        await api('/auth/login', {
          method: 'POST',
          body: {
            email: String(form.get('email') ?? ''),
            password: String(form.get('password') ?? ''),
            ...(String(form.get('orgSlug') ?? '').trim() ? { orgSlug: String(form.get('orgSlug')).trim() } : {}),
          },
        });
      } else {
        await api('/auth/signup', {
          method: 'POST',
          body: {
            orgName: String(form.get('orgName') ?? ''),
            name: String(form.get('name') ?? ''),
            email: String(form.get('email') ?? ''),
            password: String(form.get('password') ?? ''),
          },
        });
      }
      await refresh();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 pt-4 lg:grid-cols-[1fr_420px] lg:items-start">
      <div className="space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-warning/30 bg-warning/[0.07] px-3 py-1 text-2xs font-semibold uppercase tracking-[0.12em] text-warning">
          <ShieldCheck className="h-3.5 w-3.5" /> Enterprise controlled pilot
        </div>
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-4xl">
          Privacy-preserving verification, controlled from one console.
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-muted">
          Register issuers, publish trust policies, bind verifiers, issue selective-disclosure credentials, and verify presentations with a
          replay-resistant challenge — while holder attributes stay off the server.
        </p>
        <ul className="space-y-2.5 text-sm text-muted">
          {[
            'Issuer keys are generated and sealed at rest; holder attribute openings are returned once and never stored.',
            'Every verification consumes a single-use nonce; replays, nonce mismatches and revoked credentials are rejected and audited.',
            'Role-based access for owners, admins, security, issuer, verifier, developer and auditor responsibilities.',
          ].map((line) => (
            <li key={line} className="flex gap-2.5">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-strong" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <Callout variant="warning" title="Scope of this pilot">
          Software-managed issuer keys (no external KMS/HSM yet), no independent audit, and no production identity-assurance claims. Do not use
          with real identity documents or regulated data.
        </Callout>
      </div>

      <Card>
        <div className="flex items-center gap-2 border-b border-line p-2">
          {(['login', 'signup'] as Mode[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setMode(item);
                setError(null);
              }}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                mode === item ? 'bg-primary/12 text-ink ring-1 ring-inset ring-primary/25' : 'text-muted hover:text-ink'
              }`}
            >
              {item === 'login' ? 'Sign in' : 'Create organisation'}
            </button>
          ))}
        </div>
        <form onSubmit={(event) => void submit(event)} className="space-y-4 p-5">
          {mode === 'signup' ? (
            <>
              <Field label="Organisation name" htmlFor="orgName">
                <Input id="orgName" name="orgName" required minLength={2} maxLength={80} autoComplete="organization" placeholder="Acme Privacy GmbH" />
              </Field>
              <Field label="Your name" htmlFor="name">
                <Input id="name" name="name" required maxLength={80} autoComplete="name" placeholder="Ada Lovelace" />
              </Field>
            </>
          ) : null}
          <Field label="Work email" htmlFor="email">
            <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@company.example" />
          </Field>
          <Field label="Password" hint={mode === 'signup' ? 'At least 12 characters' : undefined} htmlFor="password">
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={mode === 'signup' ? 12 : 1}
              maxLength={256}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder="••••••••••••"
            />
          </Field>
          {mode === 'login' ? (
            <Field label="Organisation slug" hint="Only needed if your email belongs to multiple organisations" htmlFor="orgSlug">
              <Input id="orgSlug" name="orgSlug" maxLength={40} autoComplete="off" placeholder="acme-privacy" />
            </Field>
          ) : null}

          {error ? <ErrorNote error={error} /> : null}
          {error instanceof Error && /SIGNUP_DISABLED/.test(error.message) ? (
            <p className="text-2xs text-muted">Self-service signup is disabled on this deployment. Ask an owner for an invitation link.</p>
          ) : null}

          <Button type="submit" variant="primary" disabled={busy} className="w-full" trailing={<ArrowRight className="h-3.5 w-3.5" />}>
            {busy ? 'Working…' : mode === 'login' ? 'Sign in to console' : 'Create organisation'}
          </Button>
          {error && !(error instanceof Error) ? <div className="text-2xs text-faint">{errorMessage(error)}</div> : null}
          <div className="flex items-start gap-2 border-t border-line pt-4 text-2xs leading-relaxed text-faint">
            <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Invited to an existing organisation? Open the invitation link you received — it takes you to{' '}
              <span className="font-mono">/enterprise/invite?token=…</span>.
            </span>
          </div>
        </form>
      </Card>
    </div>
  );
}
