'use client';

import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { cn } from '@/lib/utils';

export function CopyButton({
  value,
  label = 'Copy',
  className,
  onCopied,
}: {
  value: string;
  label?: string;
  className?: string;
  onCopied?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
    setCopied(true);
    onCopied?.();
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2 text-2xs font-medium text-muted transition-colors hover:border-primary/50 hover:text-ink',
        className,
      )}
      aria-label={copied ? 'Copied' : label}
    >
      {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
      {copied ? 'Copied' : label}
    </button>
  );
}

export function DownloadButton({ data, filename, label = 'Download', className }: {
  data: string;
  filename: string;
  label?: string;
  className?: string;
}) {
  function download() {
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  return (
    <button
      type="button"
      onClick={download}
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2 text-2xs font-medium text-muted transition-colors hover:border-primary/50 hover:text-ink',
        className,
      )}
    >
      <Download className="h-3 w-3" />
      {label}
    </button>
  );
}

export function CodeBlock({
  code,
  title,
  language = 'json',
  maxHeight = 380,
  actions,
  className,
}: {
  code: string;
  title?: string;
  language?: string;
  maxHeight?: number;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('overflow-hidden rounded-lg border border-line bg-[#07070c]', className)}>
      <div className="flex items-center justify-between gap-3 border-b border-line bg-white/[0.015] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-primary/70" />
          <span className="truncate text-2xs font-medium uppercase tracking-[0.08em] text-faint">
            {title ?? language}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {actions}
          <CopyButton value={code} />
        </div>
      </div>
      <pre className="overflow-auto p-3.5 text-[11.5px] leading-[1.65]" style={{ maxHeight }}>
        <code className="mono text-[#c9c9dd]">{code}</code>
      </pre>
    </div>
  );
}
