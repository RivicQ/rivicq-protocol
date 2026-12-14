import { z } from 'zod';
import { ARCIUM_RECEIPT_ALGORITHM, verifyExecutionReceipt } from '@rivicq/protocol-core';
import { engineMeta, jsonResponse, withApi, methodNotAllowedFor } from '@/lib/server/http';
import { getEnclaveRuntime } from '@/lib/server/enclave';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  receipt: z.record(z.string(), z.unknown()),
});

type Body = z.infer<typeof schema>;

export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    const enclave = getEnclaveRuntime();
    const result = verifyExecutionReceipt(parsed.receipt, {
      expectedSigner: enclave.signingPublicKey,
    });
    return jsonResponse(
      {
        valid: result.valid,
        ...(result.reason ? { reason: result.reason } : {}),
        ...(result.receiptId ? { receiptId: result.receiptId } : {}),
        ...(result.sessionId ? { sessionId: result.sessionId } : {}),
        ...(result.verdict ? { verdict: result.verdict } : {}),
        ...(result.enclaveId ? { enclaveId: result.enclaveId } : {}),
        requestId,
        engine: engineMeta(ARCIUM_RECEIPT_ALGORITHM),
      },
      { requestId },
    );
  });
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
