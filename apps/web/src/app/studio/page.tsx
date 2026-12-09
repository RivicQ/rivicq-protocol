import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, Workflow } from 'lucide-react';
import { ProofStudio } from '@/components/studio/ProofStudio';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Proof Studio',
  description:
    'Generate and verify real Schnorr knowledge proofs, Pedersen range proofs and commitments in your browser. Witness data never leaves the page.',
};

export default function StudioPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Workflow className="h-3.5 w-3.5" /> Proof Studio
          </>
        }
        badge={<Badge variant="demo">Local witness</Badge>}
        title="Generate a proof. Verify it independently."
        description="Every artifact on this page is produced by the real protocol core with fresh randomness. Edit, tamper and verify: the strict verifier rejects malformed or modified artifacts. Reloading clears all keys and witnesses."
        actions={
          <Link
            href="/docs/PROOF_LIFECYCLE"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            <BookOpen className="h-3.5 w-3.5" /> Proof lifecycle
          </Link>
        }
      />
      <div className="mt-6">
        <ProofStudio />
      </div>
    </div>
  );
}
