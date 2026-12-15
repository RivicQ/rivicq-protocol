import type { Metadata } from 'next';
import Link from 'next/link';
import { Braces } from 'lucide-react';
import { ApiPlayground } from '@/components/playground/ApiPlayground';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'API Playground',
  description: 'Execute live RivicQ Protocol API v1 endpoints with generated valid artifacts and inspect the independent verdicts.',
};

export default function PlaygroundPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <Braces className="h-3.5 w-3.5" /> API Playground
          </>
        }
        badge={<Badge variant="demo">Live requests</Badge>}
        title="Call the verifier yourself"
        description="Select an endpoint, generate a fresh valid sample, edit it, and send it. Responses are real verdicts from the server-side engine. No API key is required for the public demo endpoints in v0.2.0-pilot.1 — and none is enforced."
        actions={
          <Link
            href="/developers"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Integration guide
          </Link>
        }
      />
      <div className="mt-6">
        <ApiPlayground />
      </div>
    </div>
  );
}
