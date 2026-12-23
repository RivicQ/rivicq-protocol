'use client';

import { usePathname } from 'next/navigation';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Callout } from '@/components/ui/Callout';
import { PageHeader } from '@/components/ui/PageHeader';
import { useEnterprise } from './EnterpriseProvider';
import { AuthPanel } from './sections/AuthPanel';
import { InviteAccept } from './sections/InviteAccept';
import { OverviewSection } from './sections/OverviewSection';
import { IssuersSection } from './sections/IssuersSection';
import { PoliciesSection } from './sections/PoliciesSection';
import { VerifiersSection } from './sections/VerifiersSection';
import { CredentialsSection } from './sections/CredentialsSection';
import { VerifySection } from './sections/VerifySection';
import { AuditSection } from './sections/AuditSection';
import { ComplianceSection } from './sections/ComplianceSection';
import { ApiKeysSection } from './sections/ApiKeysSection';
import { TeamSection } from './sections/TeamSection';
import { SettingsSection } from './sections/SettingsSection';

const sectionTitles: Record<string, string> = {
  overview: 'Workspace overview',
  issuers: 'Issuers',
  policies: 'Trust policies',
  verifiers: 'Verifier applications',
  credentials: 'Credentials',
  verify: 'Verification simulator',
  audit: 'Audit log',
  compliance: 'Compliance report',
  'api-keys': 'API keys',
  team: 'Team & roles',
  settings: 'Organisation settings',
  invite: 'Accept invitation',
};

export function EnterpriseConsole() {
  const pathname = usePathname();
  const { status, unavailableMessage } = useEnterprise();
  const raw = pathname.replace(/^\/enterprise\/?/, '').split('/')[0] ?? '';
  const section = raw || 'overview';

  if (section === 'invite') return <InviteAccept />;

  if (status === 'loading') {
    return (
      <div className="flex items-center gap-2 text-xs text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Checking your enterprise session…
      </div>
    );
  }

  if (status === 'unavailable') {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <PageHeader kicker="Enterprise console" title="Enterprise service is not available" />
        <Callout variant="danger" title="Store or configuration missing">
          {unavailableMessage ?? 'The enterprise service could not start.'}
        </Callout>
        <Callout variant="neutral" title="What to check">
          Set <span className="font-mono">RIVICQ_ENTERPRISE_SESSION_SECRET</span> (24+ characters) in production and either{' '}
          <span className="font-mono">RIVICQ_ENTERPRISE_DB_PATH</span> for the SQLite pilot store or{' '}
          <span className="font-mono">RIVICQ_ENTERPRISE_STORE=d1</span> with an <span className="font-mono">ENTERPRISE_DB</span> D1 binding. See the
          enterprise deployment docs in the repository.
        </Callout>
      </div>
    );
  }

  if (status === 'anonymous') {
    return <AuthPanel />;
  }

  return (
    <div className="space-y-6">
      {section === 'overview' ? (
        <PageHeader
          kicker="Enterprise console"
          title="Workspace overview"
          description="Your organisation's privacy verification control plane: issuers, trust policies, verifiers, credentials and audit trail."
          badge={
            <span className="inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning/[0.07] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-warning">
              <AlertTriangle className="h-3 w-3" /> Pilot build
            </span>
          }
        />
      ) : (
        <PageHeader kicker="Enterprise console" title={sectionTitles[section] ?? 'Enterprise console'} />
      )}
      {section === 'overview' ? <OverviewSection /> : null}
      {section === 'issuers' ? <IssuersSection /> : null}
      {section === 'policies' ? <PoliciesSection /> : null}
      {section === 'verifiers' ? <VerifiersSection /> : null}
      {section === 'credentials' ? <CredentialsSection /> : null}
      {section === 'verify' ? <VerifySection /> : null}
      {section === 'audit' ? <AuditSection /> : null}
      {section === 'compliance' ? <ComplianceSection /> : null}
      {section === 'api-keys' ? <ApiKeysSection /> : null}
      {section === 'team' ? <TeamSection /> : null}
      {section === 'settings' ? <SettingsSection /> : null}
      {!sectionTitles[section] ? (
        <Callout variant="warning" title="Unknown console section">
          The requested section does not exist. Use the navigation above to open a console view.
        </Callout>
      ) : null}
    </div>
  );
}
