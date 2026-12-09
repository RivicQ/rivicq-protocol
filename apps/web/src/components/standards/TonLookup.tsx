'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Field, Input } from '@/components/ui/Input';

interface TonResult {
  address: { input: string; workchain: number; bounceable: boolean; testnet: boolean };
  account: { address: string; status: string; balanceNano?: string };
  notcoin: { status: string; balance?: string; jetton?: string };
  verification: { disclaimer: string };
}

function formatTon(balanceNano?: string): string | null {
  if (!balanceNano || !/^\d+$/.test(balanceNano)) return null;
  const value = BigInt(balanceNano);
  const whole = value / 1_000_000_000n;
  const fraction = (value % 1_000_000_000n).toString().padStart(9, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction} TON` : `${whole} TON`;
}

export function TonLookup() {
  const [address, setAddress] = useState('');
  const [result, setResult] = useState<TonResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function lookup() {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch(`/api/v1/web3/ton/account?address=${encodeURIComponent(address.trim())}`);
      const body = (await response.json()) as TonResult & { error?: { message?: string } };
      if (!response.ok) {
        setError(body.error?.message ?? 'The TON lookup failed.');
        return;
      }
      setResult(body);
    } catch {
      setError('The TON lookup could not be completed. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          if (address.trim()) void lookup();
        }}
      >
        <Field label="TON address" hint="friendly base64url or raw workchain:hash" className="flex-1" htmlFor="ton-address">
          <Input
            id="ton-address"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="EQCD39VS5jcptHL8vMjEXrzGaRcCVYto7HUn4bpAOg8xqB2N"
            autoComplete="off"
            spellCheck={false}
            className="font-mono text-xs"
          />
        </Field>
        <Button type="submit" variant="primary" icon={<Search />} disabled={!address.trim() || loading}>
          {loading ? 'Observing…' : 'Observe account'}
        </Button>
      </form>

      {error ? (
        <Callout variant="danger" title="Lookup failed">
          {error}
        </Callout>
      ) : null}

      {result ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface/80 p-4">
            <div className="text-2xs font-semibold uppercase tracking-[0.1em] text-faint">Account state</div>
            <div className="mt-2 space-y-1.5 text-xs text-muted">
              <div className="flex justify-between gap-3">
                <span>Workchain</span>
                <span className="mono text-ink">{result.address.workchain}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Status</span>
                <span className="mono text-ink">{result.account.status}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Balance</span>
                <span className="mono text-ink">{formatTon(result.account.balanceNano) ?? 'unavailable'}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Network flag</span>
                <span className="mono text-ink">{result.address.testnet ? 'testnet' : 'mainnet'}</span>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-line bg-surface/80 p-4">
            <div className="text-2xs font-semibold uppercase tracking-[0.1em] text-faint">Notcoin (read-only)</div>
            <div className="mt-2 text-xs text-muted">
              {result.notcoin.status === 'observed' ? (
                <div className="flex justify-between gap-3">
                  <span>Jetton base units</span>
                  <span className="mono text-ink">{result.notcoin.balance ?? '0'}</span>
                </div>
              ) : (
                <p className="leading-relaxed">
                  {result.notcoin.status === 'unconfigured'
                    ? 'Notcoin checks are not configured on this deployment. Set RIVICQ_NOTCOIN_JETTON_MASTER to enable them.'
                    : 'The Notcoin jetton balance could not be read from the upstream TON API.'}
                </p>
              )}
            </div>
          </div>
          <p className="text-2xs leading-relaxed text-faint sm:col-span-2">{result.verification.disclaimer}</p>
        </div>
      ) : null}
    </div>
  );
}
