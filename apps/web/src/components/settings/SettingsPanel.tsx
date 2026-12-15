'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, CheckCircle2, Database, Monitor, Moon, ShieldCheck, SlidersHorizontal, Sun, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { useWallet } from '@/components/providers/WalletProvider';
import { ACTIVITY_EVENT, clearActivity, readActivity } from '@/lib/client/activity';
import { setThemePreference, themePreference, type ThemePreference } from '@/lib/client/theme';

const MOTION_KEY = 'rivicq.reduceMotion';

function setReducedMotion(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.reduceMotion = enabled ? 'true' : 'false';
  window.localStorage.setItem(MOTION_KEY, enabled ? '1' : '0');
}

function initialReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  const stored = window.localStorage.getItem(MOTION_KEY);
  if (stored === '1') return true;
  if (stored === '0') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const themeOptions: Array<{ id: ThemePreference; label: string; description: string; icon: typeof Monitor }> = [
  { id: 'system', label: 'System', description: 'Follow the operating-system appearance.', icon: Monitor },
  { id: 'dark', label: 'Dark', description: 'Deep violet on near-black.', icon: Moon },
  { id: 'light', label: 'Light', description: 'White and grey with violet accents.', icon: Sun },
];

export function SettingsPanel() {
  const { credentials, resetWallet } = useWallet();
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [reducedMotion, setReducedMotionState] = useState(false);
  const [activityCount, setActivityCount] = useState(0);
  const [saved, setSaved] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setPreference(themePreference());
    const motion = initialReducedMotion();
    setReducedMotionState(motion);
    setReducedMotion(motion);
    const refresh = () => setActivityCount(readActivity().length);
    refresh();
    setMounted(true);
    window.addEventListener(ACTIVITY_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ACTIVITY_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  function chooseTheme(next: ThemePreference) {
    setPreference(next);
    setThemePreference(next);
    setSaved(`Appearance set to ${next}.`);
  }

  function toggleMotion(next: boolean) {
    setReducedMotionState(next);
    setReducedMotion(next);
    setSaved(next ? 'Reduced motion enabled.' : 'Reduced motion disabled.');
  }

  function clearLocalActivity() {
    clearActivity();
    setActivityCount(0);
    setSaved('Browser-local aggregate activity cleared.');
  }

  return (
    <div className="space-y-4">
      {saved ? <div role="status" className="rounded-lg border border-success/30 bg-success/[0.07] px-3 py-2 text-xs text-success">{saved}</div> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface/70 p-4" aria-labelledby="settings-appearance-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="settings-appearance-heading" className="text-sm font-semibold text-ink">Appearance</h2>
            <Badge variant="neutral">Device-local</Badge>
          </div>
          <p className="mt-1 text-2xs leading-relaxed text-muted">
            Choose a theme. Stored only as the preference key <span className="mono">rivicq.theme</span>; no analytics or account is involved.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Color theme">
            {themeOptions.map((option) => {
              const Icon = option.icon;
              const active = mounted && preference === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => chooseTheme(option.id)}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    active ? 'border-primary/50 bg-primary/[0.08]' : 'border-line bg-black/20 hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon className={`h-4 w-4 ${active ? 'text-primary-strong' : 'text-faint'}`} />
                    {active ? <CheckCircle2 className="h-3.5 w-3.5 text-primary-strong" /> : null}
                  </div>
                  <div className="mt-2 text-xs font-semibold text-ink">{option.label}</div>
                  <p className="mt-0.5 text-2xs leading-relaxed text-muted">{option.description}</p>
                </button>
              );
            })}
          </div>

          <div className="mt-4 rounded-lg border border-line bg-black/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-ink">Reduce motion</div>
                <p className="mt-0.5 text-2xs leading-relaxed text-muted">Disables non-essential animation and smooth scrolling for this browser.</p>
              </div>
              <Button
                size="sm"
                variant={reducedMotion ? 'primary' : 'secondary'}
                onClick={() => toggleMotion(!reducedMotion)}
                role="switch"
                aria-checked={reducedMotion}
              >
                {reducedMotion ? 'On' : 'Off'}
              </Button>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface/70 p-4" aria-labelledby="settings-data-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="settings-data-heading" className="text-sm font-semibold text-ink">Local data &amp; session</h2>
            <Badge variant="implemented" dot>No account</Badge>
          </div>
          <p className="mt-1 text-2xs leading-relaxed text-muted">
            There is no server-side account, session cookie or tenant profile in this pilot. You control the two browser-local stores below.
          </p>
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-black/20 px-3 py-2.5">
              <div className="flex items-start gap-2">
                <Activity className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
                <div>
                  <div className="text-xs font-semibold text-ink">Aggregate activity counters</div>
                  <div className="mt-0.5 text-2xs text-muted">
                    {mounted ? `${activityCount} local record${activityCount === 1 ? '' : 's'}` : 'Reading…'} · consequence counts only, no witnesses
                  </div>
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={clearLocalActivity} disabled={activityCount === 0} icon={<Trash2 className="h-3.5 w-3.5" />}>
                Clear activity
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-black/20 px-3 py-2.5">
              <div className="flex items-start gap-2">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
                <div>
                  <div className="text-xs font-semibold text-ink">In-memory credential wallet</div>
                  <div className="mt-0.5 text-2xs text-muted">
                    {mounted ? `${credentials.length} credential${credentials.length === 1 ? '' : 's'} and holder key in memory` : 'Reading…'} · never persisted
                  </div>
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={resetWallet} disabled={credentials.length === 0} icon={<Trash2 className="h-3.5 w-3.5" />}>
                Clear wallet
              </Button>
            </div>
          </div>
          <div className="mt-3 rounded-lg border border-line bg-black/20 px-3 py-2 text-2xs leading-relaxed text-muted">
            <span className="font-semibold text-ink">Browser storage inventory:</span>{' '}
            <span className="mono">rivicq.protocol.activity.v1</span> (aggregate counters), <span className="mono">rivicq.theme</span> (appearance),{' '}
            <span className="mono">rivicq.reduceMotion</span> (motion preference). No cookies, no identity data, no keys, no witnesses.
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-line bg-surface/50 p-4">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-strong" />
          <div className="text-2xs leading-relaxed text-muted">
            <span className="font-semibold text-ink">Security boundaries:</span> preference toggles change presentation only. They
            never relax cryptographic verification, issuer allowlists, rate limits, replay checks or audit warnings. Production
            identity, managed issuer keys, RBAC and organisation settings are <Badge variant="planned">Planned</Badge> and not available in this pilot.
            <div className="mt-2">
              <Link href="/account" className="font-medium text-primary-strong hover:underline">Open Account Centre</Link>
              <span className="mx-2 text-line-strong">·</span>
              <Link href="/security" className="font-medium text-primary-strong hover:underline">Read security boundaries</Link>
            </div>
          </div>
        </div>
      </section>

      <Callout variant="info" title="Accessibility scope">
        This pilot targets WCAG 2.2 AA for shell navigation, forms, keyboard operation, focus visibility, status messaging and
        color contrast in both themes. Automated checks are not a substitute for assistive-technology usability testing; no
        independent accessibility audit has been completed.
      </Callout>
    </div>
  );
}
