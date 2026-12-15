import type { Metadata } from 'next';
import Link from 'next/link';
import { SlidersHorizontal } from 'lucide-react';
import { SettingsPanel } from '@/components/settings/SettingsPanel';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Settings',
  description: 'Appearance, reduced motion, local data controls and privacy settings for the RivicQ Protocol controlled pilot.',
};

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-[1100px] px-5 pb-10 pt-8">
      <PageHeader
        kicker={<><SlidersHorizontal className="h-3.5 w-3.5" /> Settings</>}
        badge={<Badge variant="neutral">Device-local</Badge>}
        title="Settings with nothing hidden"
        description="Control appearance, motion and browser-local data. There is no server account, and no preference can weaken verification or safety warnings."
        actions={
          <Link href="/account" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink">
            Account Centre
          </Link>
        }
      />
      <div className="mt-6">
        <SettingsPanel />
      </div>
    </div>
  );
}
