const seen = new Map<string, number>();
const MAX_ENTRIES = 5000;

function prune(now: number): void {
  for (const [sessionId, expiresAt] of seen) {
    if (expiresAt <= now) seen.delete(sessionId);
  }
  while (seen.size > MAX_ENTRIES) {
    const oldest = seen.keys().next().value;
    if (oldest === undefined) break;
    seen.delete(oldest);
  }
}

/**
 * Per-instance single-use session tracking for sealed envelopes. Stateless
 * deployments cannot enforce global replay protection; a shared store is
 * required for multi-instance consistency.
 */
export function claimEnvelopeSession(
  sessionId: string,
  expiresAt: string,
  now = Date.now(),
): { ok: boolean; reason?: string } {
  prune(now);
  if (seen.has(sessionId)) return { ok: false, reason: 'Sealed envelope session was already used.' };
  const expiry = Date.parse(expiresAt);
  if (Number.isNaN(expiry)) return { ok: false, reason: 'Sealed envelope expiry is invalid.' };
  seen.set(sessionId, expiry);
  return { ok: true };
}

export function __resetReplayStateForTests(): void {
  seen.clear();
}
