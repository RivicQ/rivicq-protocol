export function downloadText(data: string, filename: string, mime = 'application/json'): void {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadJson(value: unknown, filename: string): void {
  downloadText(JSON.stringify(value, null, 2), filename);
}

export async function fetchJson<T>(input: RequestInfo, init?: RequestInit): Promise<{ ok: boolean; status: number; body: T; durationMs: number }> {
  const started = performance.now();
  const response = await fetch(input, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
    cache: 'no-store',
  });
  const text = await response.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    // Keep text response.
  }
  return {
    ok: response.ok,
    status: response.status,
    body: body as T,
    durationMs: Math.round((performance.now() - started) * 100) / 100,
  };
}

export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export interface VerificationChallenge {
  challengeId: string;
  nonce: string;
  expiresAt: string;
  expiresInSeconds: number;
  purpose: string;
  storage?: string;
}

export async function requestVerificationChallenge(): Promise<VerificationChallenge> {
  const response = await fetchJson<VerificationChallenge & { error?: { message?: string } }>('/api/v1/challenges', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  if (!response.ok || !response.body.challengeId || !response.body.nonce) {
    throw new Error(response.body.error?.message ?? 'Could not obtain a verification challenge.');
  }
  return response.body;
}
