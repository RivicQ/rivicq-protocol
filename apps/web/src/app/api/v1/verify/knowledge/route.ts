import { z } from 'zod';
import { verifyKnowledgeProof, KNOWLEDGE_ALGORITHM } from '@rivicq/protocol-core';
import { engineMeta, jsonResponse, measure, withApi, methodNotAllowedFor } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  publicKey: z.string().min(1).max(200),
  message: z.string().min(1).max(2048),
  proof: z.record(z.string(), z.unknown()),
});

type Body = z.infer<typeof schema>;

export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    const stop = measure();
    const result = verifyKnowledgeProof(
      { publicKey: parsed.publicKey, message: parsed.message },
      parsed.proof,
    );
    return jsonResponse(
      {
        valid: result.valid,
        ...(result.reason ? { reason: result.reason } : {}),
        requestId,
        verificationMs: stop(),
        engine: engineMeta(KNOWLEDGE_ALGORITHM),
      },
      { requestId },
    );
  });
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
