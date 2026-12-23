import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { EnterpriseProvider } from '@/components/enterprise/EnterpriseProvider';
import { EnterpriseShell } from '@/components/enterprise/EnterpriseShell';

export const metadata: Metadata = {
  title: 'Enterprise Console',
  description: 'RivicQ Enterprise privacy verification control plane (controlled pilot).',
  robots: { index: false, follow: false },
};

export default function EnterpriseLayout({ children }: { children: ReactNode }) {
  return (
    <EnterpriseProvider>
      <EnterpriseShell>{children}</EnterpriseShell>
    </EnterpriseProvider>
  );
}
