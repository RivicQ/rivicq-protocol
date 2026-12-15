import type { Metadata } from 'next';
import Link from 'next/link';
import { HardDrive, KeyRound, ShieldCheck, UserRound } from 'lucide-react';
import { SessionActivity } from '@/components/dashboard/SessionActivity';
import { Badge } from '@/components/ui/Badge';
import { Callout } from '@/components/ui/Callout';
import { Card, CardBody } from '@/components/ui/Card';
import { PageHeader, Section } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Account Centre',
  description:
    'RivicQ Protocol local account centre. No server account, no cookies, no analytics; only browser-local aggregate activity.',
};

const inventory = [
  { key: 'rivicq.protocol.activity.v1', content: 'Aggregate artifact and verification counts, algorithm identifiers, outcomes and timestamps.', leaves: 'Never' },
  { key: 'Cookies', content: 'None set by the product.', leaves: 'Never' },
  { key: 'Session keys / witnesses', content: 'Held only in component memory for the current page. Cleared on reload.', leaves: 'Never' },
  { key: 'Server-side account', content: 'None. There is no sign-up, login, email capture or tenant database.', leaves: 'N/A' },
];

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <UserRound className="h-3.5 w-3.5" /> Account centre
          </>
        }
        badge={<Badge variant="demo">Local mode</Badge>}
        title="No account. Nothing to breach."
        description="v0.2.0-pilot.1 has no server-side accounts, credentials or profiles. This centre is a local data inventory and session activity view, not an identity system."
      />

      <div className="mt-6 space-y-8">
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardBody className="p-4">
              <div className="flex items-center gap-2 text-2xs uppercase tracking-[0.08em] text-faint">
                <UserRound className="h-3.5 w-3.5" /> Sign-in
              </div>
              <div className="mt-1.5 text-sm font-semibold text-ink">Not offered</div>
              <p className="mt-1 text-2xs leading-relaxed text-muted">No passwords, OAuth, sessions or profiles exist in this release.</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="p-4">
              <div className="flex items-center gap-2 text-2xs uppercase tracking-[0.08em] text-faint">
                <HardDrive className="h-3.5 w-3.5" /> Local storage
              </div>
              <div className="mt-1.5 text-sm font-semibold text-ink">Aggregate counters</div>
              <p className="mt-1 text-2xs leading-relaxed text-muted">One localStorage key. No witness, proof, key or message content.</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="p-4">
              <div className="flex items-center gap-2 text-2xs uppercase tracking-[0.08em] text-faint">
                <KeyRound className="h-3.5 w-3.5" /> Keys
              </div>
              <div className="mt-1.5 text-sm font-semibold text-ink">Session-only</div>
              <p className="mt-1 text-2xs leading-relaxed text-muted">Demo keys are generated per page load and never uploaded.</p>
            </CardBody>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Section title="Session activity" description="Local-only, witness-free. Clear it at any time.">
            <div className="rounded-xl border border-line bg-surface/60 p-4">
              <SessionActivity />
            </div>
          </Section>

          <Section title="Local data inventory">
            <div className="overflow-hidden rounded-xl border border-line">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-surface-2 text-2xs uppercase tracking-[0.08em] text-faint">
                  <tr>
                    <th className="px-3 py-2.5">Store</th>
                    <th className="px-3 py-2.5">Contains</th>
                    <th className="px-3 py-2.5">Leaves device</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.map((row) => (
                    <tr key={row.key} className="border-t border-line align-top">
                      <td className="mono px-3 py-2.5 text-[10.5px] text-ink">{row.key}</td>
                      <td className="px-3 py-2.5 text-muted">{row.content}</td>
                      <td className="px-3 py-2.5 text-faint">{row.leaves}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>

        <Callout variant="info" title="Planned — not available">
          Organisation accounts, API keys, managed issuer keys, audit exports and team roles are roadmap items. They are not
          partially implemented or silently hidden. See the{' '}
          <Link href="/docs/PRODUCT_ROADMAP" className="text-primary-strong underline underline-offset-2">
            roadmap
          </Link>{' '}
          for sequencing and the{' '}
          <Link href="/docs/SECURITY_MODEL" className="text-primary-strong underline underline-offset-2">
            security model
          </Link>{' '}
          for what must be true before accounts exist.
        </Callout>

        <div className="rounded-xl border border-line bg-surface/50 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            <div className="text-2xs leading-relaxed text-muted">
              <span className="font-semibold text-ink">Privacy posture:</span> no third-party analytics, advertising or
              session-replay scripts are included. The only persistent browser state is the aggregate activity key shown above.
              API request bodies are not logged or persisted by the application.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
