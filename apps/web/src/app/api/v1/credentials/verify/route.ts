import { z } from 'zod';
import { verifyCredentialPresentation, PRESENTATION_ALGORITHM } from '@rivicq/protocol-core';
import { engineMeta, jsonResponse, measure, withApi, methodNotAllowedFor } from '@/lib/server/http';
import { trustedIssuerKeys } from '@/lib/server/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  presentation: z.record(z.string(), z.unknown()),
  nonce: z.string().min(8).max(128),
});

type Body = z.infer<typeof schema>;

export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    const stop = measure();
    const result = verifyCredentialPresentation(parsed.presentation, {
      trustedIssuers: trustedIssuerKeys(),
    });
    const nonceMatches = verifyVerifierNonce(parsed.presentation, parsed.nonce);
    const valid = result.valid && nonceMatches;
    return jsonResponse(
      {
        valid,
        ...(result.reason ? { reason: result.reason } : {}),
        ...(!nonceMatches ? { reason: 'Presentation does not bind the verifier nonce.' } : {}),
        ...(valid && result.disclosed ? { disclosed: result.disclosed } : {}),
        ...(result.issuer ? { issuer: result.issuer } : {}),
        requestId,
        verificationMs: stop(),
        engine: engineMeta(PRESENTATION_ALGORITHM),
      },
      { requestId },
    );
  });
}

function verifyVerifierNonce(presentation: Record<string, unknown>, nonce: string): boolean {
  return typeof presentation.nonce === 'string' && presentation.nonce === nonce;
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
