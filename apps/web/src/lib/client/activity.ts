export type ActivityKind = 'proof' | 'verification' | 'commitment' | 'merkle' | 'credential' | 'encryption';
export type ActivityOutcome = 'success' | 'failure';

export interface ActivityEntry {
  id: string;
  kind: ActivityKind;
  algorithm: string;
  outcome: ActivityOutcome;
  durationMs?: number;
  at: number;
}

const STORAGE_KEY = 'rivicq.protocol.activity.v1';
const LIMIT = 100;
export const ACTIVITY_EVENT = 'rivicq:activity';

export function readActivity(): ActivityEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ActivityEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isActivityEntry).slice(0, LIMIT);
  } catch {
    return [];
  }
}

function isActivityEntry(value: unknown): value is ActivityEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<ActivityEntry>;
  return (
    typeof entry.id === 'string' &&
    typeof entry.kind === 'string' &&
    typeof entry.algorithm === 'string' &&
    (entry.outcome === 'success' || entry.outcome === 'failure') &&
    typeof entry.at === 'number'
  );
}

/**
 * Records aggregate activity only. Witnesses, messages, values, proofs and
 * keys must never be passed to this function.
 */
export function recordActivity(entry: Omit<ActivityEntry, 'id' | 'at'>): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readActivity();
    const next: ActivityEntry = {
      id: crypto.randomUUID(),
      at: Date.now(),
      ...entry,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([next, ...current].slice(0, LIMIT)));
    window.dispatchEvent(new CustomEvent(ACTIVITY_EVENT));
  } catch {
    // Local activity is a convenience only; failure is non-fatal.
  }
}

export function clearActivity(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new CustomEvent(ACTIVITY_EVENT));
}

export function summariseActivity(entries: ActivityEntry[]) {
  const generations = entries.filter((entry) => entry.kind !== 'verification');
  const verifications = entries.filter((entry) => entry.kind === 'verification');
  return {
    total: entries.length,
    generated: generations.filter((entry) => entry.outcome === 'success').length,
    verified: verifications.filter((entry) => entry.outcome === 'success').length,
    failed: entries.filter((entry) => entry.outcome === 'failure').length,
  };
}
