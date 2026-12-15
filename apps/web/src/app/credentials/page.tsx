import type { Metadata } from 'next';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { CredentialManager } from '@/components/credentials/CredentialManager';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Credential Manager',
  description:
    'Issue and manage session-only demo credentials across membership, workforce, procurement, event and eligibility templates, then move to selective disclosure.',
};

export default function CredentialsPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-8">
      <PageHeader
        kicker={<><KeyRound className="h-3.5 w-3.5" /> Credential manager</>}
        badge={<Badge variant="warning">Demo issuer</Badge>}
        title="Issue once. Disclose little."
        description="Choose a realistic credential template, review its claims and intended verifier use, issue it with the demo issuer, and keep it in an in-memory session wallet. Then present only the claims a verifier actually needs."
        actions={
          <Link href="/disclosure" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink">
            Selective disclosure
          </Link>
        }
      />
      <div className="mt-6">
        <CredentialManager />
      </div>
    </div>
  );
}
