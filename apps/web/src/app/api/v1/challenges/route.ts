import { jsonResponse, methodNotAllowedFor, withApi } from '@/lib/server/http';
import { CHALLENGE_TTL_SECONDS, issueVerificationChallenge } from '@/lib/server/challenges';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return withApi<unknown>(request, { method: 'POST' }, async ({ requestId }) => {
    const challenge = issueVerificationChallenge();
    return jsonResponse(
      {
        ...challenge,
        algorithm: 'rivicq-single-use-challenge-v1',
        reuse: 'single-use',
        ttlSeconds: CHALLENGE_TTL_SECONDS,
        storage: 'per-instance-memory',
        note: 'Present this nonce in a credential or passport presentation and include challengeId in the verification request. The challenge is consumed on first verification attempt.',
        requestId,
      },
      { requestId },
    );
  });
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
