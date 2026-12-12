import type { Metadata } from 'next';
import Link from 'next/link';
import { BadgeCheck } from 'lucide-react';
import { PassportWorkbench } from '@/components/passport/PassportWorkbench';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Privacy Passport Workbench',
  description:
    'Issue leveled privacy passports with demo issuers, reveal minimal attributes, prove issuer-bound range predicates and verify multi-issuer quorum.',
};

export default function PassportPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <BadgeCheck className="h-3.5 w-3.5" /> Privacy passport
          </>
        }
        badge={<Badge variant="warning">Demo issuers</Badge>}
        title="Prove enough. Reveal nothing more."
        description="A leveled passport from pseudonymous to sovereign: issuer attestations, selective disclosure, issuer-bound range predicates, multi-issuer quorum and sealed claims. Local simulation with public demo issuers."
        actions={
          <Link
            href="/docs/PRIVACY_PASSPORT"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Passport spec
          </Link>
        }
      />
      <div className="mt-6">
        <PassportWorkbench />
      </div>
    </div>
  );
}
