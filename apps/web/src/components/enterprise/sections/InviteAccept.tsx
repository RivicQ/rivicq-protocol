'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Callout } from '@/components/ui/Callout';
import { Field, Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { api } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import { ErrorNote } from '../ui';

export function InviteAccept() {
  const router = useRouter();
  const { refresh } = useEnterprise();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setToken(params.get('token') ?? '');
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      await api('/auth/accept-invite', {
        method: 'POST',
        body: { token, password: String(form.get('password') ?? '') },
      });
      await refresh();
      router.push('/enterprise');
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <PageHeader kicker="Enterprise console" title="Accept your invitation" description="Choose a password to activate your organisation account." />
      {!token ? (
        <Callout variant="warning" title="Invitation token missing">
          Open the full invitation link from your email, including the <span className="font-mono">?token=…</span> parameter.
        </Callout>
      ) : (
        <Card>
          <form onSubmit={(event) => void submit(event)} className="space-y-4 p-5">
            <Field label="Password" hint="At least 12 characters" htmlFor="password">
              <Input id="password" name="password" type="password" required minLength={12} maxLength={256} autoComplete="new-password" />
            </Field>
            {error ? <ErrorNote error={error} /> : null}
            <Button type="submit" variant="primary" disabled={busy} className="w-full">
              {busy ? 'Activating…' : 'Activate account'}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
