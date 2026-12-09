import type { Metadata } from 'next';
import Link from 'next/link';
import { Fingerprint } from 'lucide-react';
import { IdentityWorkbench } from '@/components/identity/IdentityWorkbench';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Identity Workbench',
  description:
    'Demo credential issuance with a public deterministic issuer key, Merkleized selective disclosure and verifier nonce binding.',
};

export default function IdentityPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Fingerprint className="h-3.5 w-3.5" /> Identity
          </>
        }
        badge={<Badge variant="warning">Demo issuer</Badge>}
        title="Selective disclosure, without the theatre"
        description="Issue a demo credential, reveal only selected attributes, and verify it with a nonce-bound holder proof. This demonstrates the mechanism, not real-world identity assurance."
        actions={
          <Link
            href="/docs/SECURITY_MODEL"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Security model
          </Link>
        }
      />
      <div className="mt-6">
        <IdentityWorkbench />
      </div>
    </div>
  );
}
