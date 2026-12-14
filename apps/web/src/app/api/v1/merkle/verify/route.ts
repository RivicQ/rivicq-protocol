import { z } from 'zod';
import { verifyMerkleProof, POSEIDON_COMMITMENT_ALGORITHM } from '@rivicq/protocol-core';
import { engineMeta, jsonResponse, measure, withApi, methodNotAllowedFor } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  root: z.string().min(3).max(80),
  leaf: z.string().min(3).max(80),
  index: z.number().int().min(0).max(65535),
  pathElements: z.array(z.string().min(3).max(80)).min(1).max(32),
  pathIndices: z.array(z.number().int().min(0).max(1)).min(1).max(32),
});

type Body = z.infer<typeof schema>;

export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    const stop = measure();
    const result = verifyMerkleProof(parsed);
    return jsonResponse(
      {
        valid: result.valid,
        ...(result.reason ? { reason: result.reason } : {}),
        requestId,
        verificationMs: stop(),
        engine: engineMeta(POSEIDON_COMMITMENT_ALGORITHM),
      },
      { requestId },
    );
  });
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
