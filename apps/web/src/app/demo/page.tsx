import type { Metadata } from 'next';
import Link from 'next/link';
import { Boxes, ArrowRight } from 'lucide-react';
import { DemoRunner } from '@/components/demo/DemoRunner';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Guided Playground',
  description: 'Run four guided RivicQ Protocol workflows with real cryptography: knowledge proofs, Merkle inclusion, selective disclosure and ECIES.',
};

export default function DemoPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Boxes className="h-3.5 w-3.5" /> Playground
          </>
        }
        badge={<Badge variant="demo">No registration</Badge>}
        title="Four runs. Real artifacts. No slideware."
        description="Each workflow executes the protocol core in your browser and, where relevant, verifies independently through API v1. Results include only public data."
        actions={
          <Link
            href="/developers"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Build with the API <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <div className="mt-6">
        <DemoRunner />
      </div>
    </div>
  );
}
