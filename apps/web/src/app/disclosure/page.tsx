import type { Metadata } from 'next';
import Link from 'next/link';
import { Eye } from 'lucide-react';
import { IdentityWorkbench } from '@/components/identity/IdentityWorkbench';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Selective Disclosure',
  description:
    'Preview exactly what a verifier learns, hide every other claim, create a nonce-bound presentation and test tamper rejection locally and through the API.',
};

export default function DisclosurePage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-8">
      <PageHeader
        kicker={<><Eye className="h-3.5 w-3.5" /> Selective disclosure</>}
        badge={<Badge variant="warning">Demo issuer</Badge>}
        title="Show the claim. Not the dossier."
        description="Pick a credential from your session wallet, preview what the verifier learns and what never leaves the tab, then create and test a nonce-bound selective presentation."
        actions={
          <>
            <Link href="/credentials" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink">
              Credential Manager
            </Link>
            <Link href="/docs/PRIVACY_PASSPORT" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink">
              Protocol specs
            </Link>
          </>
        }
      />
      <div className="mt-6">
        <IdentityWorkbench />
      </div>
    </div>
  );
}
