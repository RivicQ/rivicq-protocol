import type { Metadata } from 'next';
import Link from 'next/link';
import { ScanSearch } from 'lucide-react';
import { VerificationExplorer } from '@/components/explorer/VerificationExplorer';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Verification Explorer',
  description:
    'Paste or generate public proof artifacts and verify them independently through the versioned RivicQ Protocol API.',
};

export default function ExplorerPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <ScanSearch className="h-3.5 w-3.5" /> Verification Explorer
          </>
        }
        badge={<Badge variant="demo">API v1</Badge>}
        title="Verify an artifact you did not produce"
        description="The explorer treats every artifact as untrusted input. Load a real sample for each supported artifact type, modify it, and observe the independent verifier's verdict."
        actions={
          <Link
            href="/developers"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Integrate this endpoint
          </Link>
        }
      />
      <div className="mt-6">
        <VerificationExplorer />
      </div>
    </div>
  );
}
