'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Card, CardHeader } from '@/components/ui/Card';
import { api } from '../client';
import { useEnterprise } from '../EnterpriseProvider';
import { Empty, ErrorNote, LoadingBlock, NotPermitted } from '../ui';

type ControlStatus = 'met' | 'partial' | 'not_met' | 'not_applicable';

interface ComplianceReportView {
  generatedAt: string;
  assurance: 'self-assessment';
  version: string;
  disclaimer: string;
  organization: { id: string; name: string; slug: string; plan: string };
  scope: { frameworks: string[] };
  summary: {
    controls: number;
    met: number;
    partial: number;
    notMet: number;
    notApplicable: number;
    overall: 'met' | 'partial' | 'gaps_identified' | 'not_applicable';
  };
  frameworks: Array<{
    id: string;
    name: string;
    description: string;
    totals: { controls: number; met: number; partial: number; not_met: number; not_applicable: number };
    controlIds: string[];
  }>;
  controls: Array<{
    id: string;
    domain: string;
    title: string;
    objective: string;
    status: ControlStatus;
    evidence: Record<string, string | number | boolean>;
    gaps: string[];
    frameworks: Array<{ framework: string; reference: string }>;
  }>;
  verification: {
    accepted: number;
    rejected: number;
    total: number;
    rejectedByReason: Record<string, number>;
    replayRejected: number;
    nonceMismatch: number;
  };
  inventory: {
    activeMembers: number;
    activeOwners: number;
    activeIssuers: number;
    activeIssuerKeys: number;
    publishedPolicies: number;
    activeVerifiers: number;
    activeCredentials: number;
    revokedCredentials: number;
    activeApiKeys: number;
    auditEvents: number;
    persistence: string;
  };
  limitations: string[];
}

const STATUS_BADGE: Record<ControlStatus, { label: string; variant: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  met: { label: 'Met', variant: 'success' },
  partial: { label: 'Partial', variant: 'warning' },
  not_met: { label: 'Not met', variant: 'danger' },
  not_applicable: { label: 'N/A', variant: 'neutral' },
};

const OVERALL_BADGE: Record<ComplianceReportView['summary']['overall'], { label: string; variant: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  met: { label: 'Controls met', variant: 'success' },
  partial: { label: 'Partial coverage', variant: 'warning' },
  gaps_identified: { label: 'Gaps identified', variant: 'danger' },
  not_applicable: { label: 'No controls in scope', variant: 'neutral' },
};

export function ComplianceSection() {
  const { can } = useEnterprise();
  const allowed = can('audit.read');
  const [report, setReport] = useState<ComplianceReportView | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setReport(await api<ComplianceReportView>('/compliance'));
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, [allowed]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!allowed) return <NotPermitted permission="audit.read" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-sm text-muted">
          Evidence-backed self-assessment of privacy, cryptography, access and audit controls derived from this organisation&apos;s stored
          configuration, entity records and audit events. Gaps are reported explicitly; this is not an audit or certification.
        </p>
        <Button type="button" size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {error ? <ErrorNote error={error} /> : null}
      {loading && !report ? <LoadingBlock label="Evaluating compliance controls…" /> : null}

      {report ? (
        <>
          <Callout variant="warning" title="Self-assessment, not a certification">
            {report.disclaimer}
          </Callout>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Overall</div>
              <div className="mt-2">
                <Badge variant={OVERALL_BADGE[report.summary.overall].variant}>{OVERALL_BADGE[report.summary.overall].label}</Badge>
              </div>
              <div className="mt-2 text-xs text-muted">
                {report.summary.controls} controls · {report.summary.met} met · {report.summary.partial} partial · {report.summary.notMet} not met
                {report.summary.notApplicable > 0 ? ` · ${report.summary.notApplicable} n/a` : ''}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Verification outcomes</div>
              <div className="mt-2 text-lg font-semibold text-ink">{report.verification.accepted} accepted</div>
              <div className="mt-1 text-xs text-muted">
                {report.verification.rejected} rejected · {report.verification.replayRejected} replay blocked · {report.verification.nonceMismatch} nonce mismatch
              </div>
              {Object.keys(report.verification.rejectedByReason).length > 0 ? (
                <div className="mt-1 break-words text-2xs text-faint">
                  Rejection reasons:{' '}
                  {Object.entries(report.verification.rejectedByReason)
                    .map(([reason, count]) => `${reason} × ${count}`)
                    .join(' · ')}
                </div>
              ) : null}
            </Card>
            <Card className="p-4">
              <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Inventory</div>
              <div className="mt-2 text-xs leading-relaxed text-muted">
                {report.inventory.activeIssuers} issuer(s) · {report.inventory.activeIssuerKeys} active key(s) · {report.inventory.publishedPolicies} published
                policy(ies) · {report.inventory.activeCredentials} active credential(s)
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Generated</div>
              <div className="mt-2 text-xs text-muted">{new Date(report.generatedAt).toLocaleString()}</div>
              <div className="mt-1 text-2xs text-faint">
                v{report.version} · persistence: {report.inventory.persistence} · {report.inventory.auditEvents} audit event(s)
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader title="Framework coverage" description="Indicative control mappings; counts reflect only the controls returned in this report." />
            <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
              {report.frameworks.map((framework) => (
                <div key={framework.id} className="rounded-xl border border-line bg-surface-2/40 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">{framework.id}</span>
                    <span className="text-2xs text-faint">{framework.totals.controls} control(s)</span>
                  </div>
                  <div className="mt-1 text-2xs text-muted">{framework.name}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-2xs text-muted">
                    <span className="text-success">{framework.totals.met} met</span>
                    <span className="text-warning">{framework.totals.partial} partial</span>
                    <span className="text-danger">{framework.totals.not_met} not met</span>
                    {framework.totals.not_applicable > 0 ? <span>{framework.totals.not_applicable} n/a</span> : null}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Controls & evidence" description={`${report.controls.length} control(s) evaluated for ${report.organization.name}`} />
            {report.controls.length === 0 ? (
              <Empty>No controls match the selected frameworks.</Empty>
            ) : (
              <ul className="divide-y divide-line/70">
                {report.controls.map((control) => {
                  const badge = STATUS_BADGE[control.status];
                  return (
                    <li key={control.id} className="space-y-2.5 px-4 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] text-faint">{control.id}</span>
                            <span className="text-sm font-semibold text-ink">{control.title}</span>
                          </div>
                          <div className="mt-0.5 text-2xs uppercase tracking-[0.08em] text-faint">{control.domain}</div>
                        </div>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-muted">{control.objective}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {control.frameworks.map((reference) => (
                          <span key={`${control.id}-${reference.framework}`} className="rounded-md border border-line bg-surface-2/50 px-1.5 py-0.5 text-2xs text-muted">
                            {reference.framework} · {reference.reference}
                          </span>
                        ))}
                      </div>
                      <code className="block overflow-x-auto rounded-lg border border-line bg-surface-2/50 px-3 py-2 font-mono text-[10px] leading-relaxed text-faint">
                        {JSON.stringify(control.evidence)}
                      </code>
                      {control.gaps.length > 0 ? (
                        <ul className="space-y-1 text-xs text-warning">
                          {control.gaps.map((gap) => (
                            <li key={gap}>• {gap}</li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Scope & limitations" />
            <ul className="space-y-2 p-4 text-xs leading-relaxed text-muted">
              {report.limitations.map((limitation) => (
                <li key={limitation}>• {limitation}</li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}
    </div>
  );
}
