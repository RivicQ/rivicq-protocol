import { z } from 'zod';
import { verifyPedersenCommitment, PEDERSEN_ALGORITHM } from '@rivicq/protocol-core';
import { engineMeta, jsonResponse, measure, withApi, methodNotAllowedFor } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  commitment: z.string().min(1).max(200),
  value: z.union([z.string().max(40), z.number().int().nonnegative()]),
  blinding: z.string().min(1).max(100),
});

type Body = z.infer<typeof schema>;

export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    const stop = measure();
    const result = verifyPedersenCommitment(parsed);
    return jsonResponse(
      {
        valid: result.valid,
        ...(result.reason ? { reason: result.reason } : {}),
        requestId,
        verificationMs: stop(),
        engine: engineMeta(PEDERSEN_ALGORITHM),
      },
      { requestId },
    );
  });
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
