import { z } from 'zod';
import {
  ARCIUM_PREDICATE_CONTEXT,
  ARCIUM_SEAL_ALGORITHM,
  canonicalJson,
  createExecutionReceipt,
  createPedersenCommitment,
  openConfidentialEnvelope,
  sha256DigestOf,
  verifyExecutionReceipt,
} from '@rivicq/protocol-core';
import { engineMeta, jsonResponse, measure, withApi, methodNotAllowedFor } from '@/lib/server/http';
import { getEnclaveRuntime } from '@/lib/server/enclave';
import { claimEnvelopeSession } from '@/lib/server/replay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  sealed: z.record(z.string(), z.unknown()),
});

type Body = z.infer<typeof schema>;

const predicateSchema = z
  .object({
    operation: z.literal('predicate'),
    claim: z.string().min(1).max(64).optional(),
    value: z.string().regex(/^[0-9]{1,20}$/),
    threshold: z.string().regex(/^[0-9]{1,20}$/),
    operator: z.enum(['gte', 'lte']),
    commitment: z.string().regex(/^0x[0-9a-fA-F]{66}$/).optional(),
    blinding: z.string().regex(/^0x[0-9a-fA-F]{1,64}$/).optional(),
  })
  .refine((value) => (value.commitment === undefined) === (value.blinding === undefined), {
    message: 'commitment and blinding must be supplied together.',
    path: ['commitment'],
  });

const MAX_U64 = 2n ** 64n - 1n;

export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    const enclave = getEnclaveRuntime();
    const startedAt = new Date().toISOString();
    const stop = measure();
    const opened = await openConfidentialEnvelope(parsed.sealed, enclave.keyPair.privateKeyJwk, {
      expectedContext: ARCIUM_PREDICATE_CONTEXT,
    });

    if (opened.policy.singleUse) {
      const claimed = claimEnvelopeSession(opened.policy.sessionId, opened.policy.expiresAt);
      if (!claimed.ok) {
        return jsonResponse(
          {
            error: {
              code: 'REPLAY_DETECTED',
              message: claimed.reason ?? 'Sealed envelope session was already used.',
              requestId,
            },
          },
          { status: 409, requestId },
        );
      }
    }

    let payload: unknown;
    try {
      payload = JSON.parse(opened.text);
    } catch {
      return jsonResponse(
        { error: { code: 'INVALID_JSON', message: 'Sealed payload must be a JSON document.', requestId } },
        { status: 400, requestId },
      );
    }
    const predicate = predicateSchema.parse(payload);
    const value = BigInt(predicate.value);
    const threshold = BigInt(predicate.threshold);
    if (value > MAX_U64 || threshold > MAX_U64) {
      return jsonResponse(
        { error: { code: 'INVALID_INPUT', message: 'Predicate values must fit in 64 bits.', requestId } },
        { status: 400, requestId },
      );
    }
    let commitmentBound: boolean | undefined;
    if (predicate.commitment !== undefined && predicate.blinding !== undefined) {
      commitmentBound =
        createPedersenCommitment(value, predicate.blinding).commitment.toLowerCase() ===
        predicate.commitment.toLowerCase();
    }
    const thresholdSatisfied = predicate.operator === 'gte' ? value >= threshold : value <= threshold;
    const satisfied = thresholdSatisfied && commitmentBound !== false;
    const finishedAt = new Date().toISOString();
    const receipt = createExecutionReceipt({
      signingPrivateKey: enclave.signingPrivateKey,
      sessionId: opened.policy.sessionId,
      envelopeDigest: opened.digest,
      requestDigest: sha256DigestOf(canonicalJson(predicate)),
      operation: 'passport-predicate',
      verdict: satisfied ? 'satisfied' : 'not-satisfied',
      result: {
        claim: predicate.claim ?? null,
        operator: predicate.operator,
        threshold: threshold.toString(),
        satisfied,
        ...(commitmentBound === undefined ? {} : { commitmentBound }),
      },
      enclaveId: enclave.enclaveId,
      startedAt,
      finishedAt,
    });
    const receiptCheck = verifyExecutionReceipt(receipt, { expectedSigner: enclave.signingPublicKey });
    return jsonResponse(
      {
        valid: satisfied,
        verdict: receipt.verdict,
        result: receipt.result,
        receipt,
        receiptValid: receiptCheck.valid,
        confidential: {
          algorithm: ARCIUM_SEAL_ALGORITHM,
          sessionId: opened.policy.sessionId,
          digest: opened.digest,
          singleUse: opened.policy.singleUse,
          expiresAt: opened.policy.expiresAt,
          mode: enclave.mode,
        },
        warnings: [enclave.warning],
        requestId,
        verificationMs: stop(),
        engine: engineMeta(ARCIUM_SEAL_ALGORITHM),
      },
      { requestId },
    );
  });
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
