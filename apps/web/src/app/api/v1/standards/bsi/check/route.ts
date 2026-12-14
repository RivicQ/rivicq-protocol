import { z } from 'zod';
import { checkBsiPolicy } from '@rivicq/protocol-core';
import { jsonResponse, withApi, methodNotAllowedFor } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  algorithms: z
    .array(
      z.object({
        algorithm: z.string().min(1).max(120),
        keyBits: z.number().int().positive().max(1_000_000).optional(),
        mode: z.string().max(40).optional(),
      }),
    )
    .min(1)
    .max(64),
});

type Body = z.infer<typeof schema>;

export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    const result = checkBsiPolicy(parsed.algorithms);
    return jsonResponse({ ...result, requestId }, { requestId });
  });
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
