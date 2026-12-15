import { z } from 'zod';
import {
  PASSPORT_PRESENTATION_ALGORITHM,
  verifyPrivacyPassportPresentation,
  type PassportLevel,
} from '@rivicq/protocol-core';
import { apiError, engineMeta, jsonResponse, measure, withApi, methodNotAllowedFor } from '@/lib/server/http';
import { trustedPassportIssuerKeys } from '@/lib/server/config';
import { consumeVerificationChallenge } from '@/lib/server/challenges';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  presentation: z.record(z.string(), z.unknown()),
  nonce: z.string().min(8).max(128),
  requiredLevel: z.number().int().min(0).max(3).optional(),
  challengeId: z.string().uuid().optional(),
});

type Body = z.infer<typeof schema>;

export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    if (parsed.challengeId) {
      const challenge = consumeVerificationChallenge(parsed.challengeId, parsed.nonce, 'passport');
      if (!challenge.ok) {
        return apiError(409, 'CHALLENGE_INVALID', 'The verification challenge is invalid, expired, or already used.', requestId);
      }
    }
    const stop = measure();
    const result = verifyPrivacyPassportPresentation(parsed.presentation, {
      trustedIssuers: trustedPassportIssuerKeys(),
      expectedNonce: parsed.nonce,
      ...(parsed.requiredLevel === undefined
        ? {}
        : { requiredLevel: parsed.requiredLevel as PassportLevel }),
    });
    return jsonResponse(
      {
        valid: result.valid,
        ...(result.reason ? { reason: result.reason } : {}),
        ...(result.level === undefined ? {} : { level: result.level }),
        ...(result.levelName ? { levelName: result.levelName } : {}),
        ...(result.holderDid ? { holderDid: result.holderDid } : {}),
        ...(result.disclosed ? { disclosed: result.disclosed } : {}),
        ...(result.predicates ? { predicates: result.predicates } : {}),
        ...(result.issuers ? { issuers: result.issuers } : {}),
        ...(result.confidential ? { confidential: result.confidential } : {}),
        requestId,
        verificationMs: stop(),
        engine: engineMeta(PASSPORT_PRESENTATION_ALGORITHM),
      },
      { requestId },
    );
  });
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
