'use client';

import { useState, type ReactNode } from 'react';
import { Check, Copy, Loader2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Card } from '@/components/ui/Card';
import { ApiError, copyText } from './client';

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-surface/70 px-4 py-6 text-xs text-muted">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : 'Request failed.';
  const code = error instanceof ApiError ? error.code : null;
  const requestId = error instanceof ApiError ? error.requestId : null;
  return (
    <Callout variant="danger" title={code ? `Request failed · ${code}` : 'Request failed'}>
      {message}
      {requestId ? <span className="mt-1 block font-mono text-[10px] text-faint">requestId {requestId}</span> : null}
    </Callout>
  );
}

export function SuccessNote({ children }: { children: ReactNode }) {
  return (
    <Callout variant="success" title="Done">
      {children}
    </Callout>
  );
}

export function Notice({ tone, children }: { tone: 'success' | 'danger'; children: ReactNode }) {
  if (tone === 'success') return <SuccessNote>{children}</SuccessNote>;
  return <ErrorNote error={children} />;
}

export function Table({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-line">
            {headers.map((header) => (
              <th key={header} scope="col" className="px-4 py-2.5 text-2xs font-semibold uppercase tracking-[0.08em] text-faint">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line/70">{children}</tbody>
      </table>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-4 py-8 text-center text-xs text-muted">{children}</div>;
}

export function Mono({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span className="break-all font-mono text-[11px] text-muted" title={title}>
      {children}
    </span>
  );
}

export function CopyField({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const ok = await copyText(value);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };
  return (
    <div className="space-y-1.5">
      <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">{label}</div>
      <div className="flex items-start gap-2">
        <div
          className={`min-w-0 flex-1 break-all rounded-lg border border-line bg-surface-2/70 px-3 py-2 text-xs text-ink ${
            mono ? 'font-mono text-[11px]' : ''
          }`}
        >
          {value}
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={() => void copy()} aria-label={`Copy ${label}`}>
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
    </div>
  );
}

export function FormCard({
  title,
  description,
  children,
  tone = 'default',
}: {
  title: string;
  description?: string;
  children: ReactNode;
  tone?: 'default' | 'warning';
}) {
  return (
    <Card className={tone === 'warning' ? 'border-warning/30' : undefined}>
      <div className="border-b border-line px-5 py-4">
        <div className="text-sm font-semibold text-ink">{title}</div>
        {description ? <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">{description}</p> : null}
      </div>
      <div className="space-y-4 p-5">{children}</div>
    </Card>
  );
}

export function DismissButton({ onDismiss, label = 'Dismiss' }: { onDismiss: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onDismiss}
      className="mt-2 inline-flex items-center gap-1 text-2xs font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
    >
      <XCircle className="h-3 w-3" /> {label}
    </button>
  );
}

export function NotPermitted({ permission }: { permission: string }) {
  return (
    <Callout variant="neutral" title="Not available for your role">
      Your role does not include the <span className="font-mono">{permission}</span> permission. Ask an organisation owner or admin if you need it.
    </Callout>
  );
}
