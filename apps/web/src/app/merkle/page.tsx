import type { Metadata } from 'next';
import { GitBranch } from 'lucide-react';
import { MerkleWorkbench } from '@/components/merkle/MerkleWorkbench';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Merkle & Commitments',
  description: 'Build a Poseidon Merkle tree, generate inclusion proofs, inspect path structure and verify tamper rejection.',
};

export default function MerklePage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <GitBranch className="h-3.5 w-3.5" /> Merkle explorer
          </>
        }
        badge={<Badge variant="implemented">Implemented</Badge>}
        title="Commit to a set. Prove one member."
        description="A Poseidon Merkle root commits to every leaf in the dataset. An inclusion proof reveals only the leaf and its sibling path. Change any input and verification fails."
      />
      <div className="mt-6">
        <MerkleWorkbench />
      </div>
    </div>
  );
}
