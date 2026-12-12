import type { Metadata } from 'next';
import Link from 'next/link';
import { Cpu } from 'lucide-react';
import { ConfidentialWorkbench } from '@/components/confidential/ConfidentialWorkbench';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Arcium Lab — Confidential Compute',
  description:
    'Research simulation of sealed-envelope confidential compute: ECIES sealing, in-enclave threshold predicates, signed execution receipts and threshold secret sharing.',
};

export default function ConfidentialPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Cpu className="h-3.5 w-3.5" /> Arcium Lab
          </>
        }
        badge={<Badge variant="experimental">Research</Badge>}
        title="Sealed inputs. Signed verdicts."
        description="Seal a predicate input to an enclave key, get a threshold verdict and a signed execution receipt without exposing the witness. Threshold shares model MPC witness distribution. Local simulation of an Arcium-style threat model, not the Arcium network."
        actions={
          <Link
            href="/docs/ARCIUM_CONFIDENTIAL_COMPUTE"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Research doc
          </Link>
        }
      />
      <div className="mt-6">
        <ConfidentialWorkbench />
      </div>
    </div>
  );
}
