import { z } from 'zod';
import { PoseidonMerkleTree } from '@rivicq/protocol-core';
import { jsonResponse, withApi, methodNotAllowedFor } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  leaves: z.array(z.string().min(3).max(80)).min(1).max(256),
  depth: z.number().int().min(1).max(16).optional(),
});

type Body = z.infer<typeof schema>;

export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    const tree = PoseidonMerkleTree.fromLeaves(parsed.leaves, parsed.depth ? { depth: parsed.depth } : undefined);
    return jsonResponse(
      {
        root: tree.root,
        depth: tree.depth,
        leafCount: tree.leafCount,
        capacity: tree.capacity,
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
