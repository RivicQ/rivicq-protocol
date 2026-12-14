import {
  ARCIUM_POLICY_VERSION,
  ARCIUM_PREDICATE_CONTEXT,
  ARCIUM_RECEIPT_ALGORITHM,
  ARCIUM_RESEARCH_DISCLAIMER,
  ARCIUM_SEAL_ALGORITHM,
  ECIES_ALGORITHM,
  MAX_SEAL_TTL_SECONDS,
  MAX_SEALED_PLAINTEXT_BYTES,
} from '@rivicq/protocol-core';
import { engineMeta, jsonResponse, withApi, methodNotAllowedFor } from '@/lib/server/http';
import { getEnclaveRuntime } from '@/lib/server/enclave';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return withApi(request, { method: 'GET' }, async ({ requestId }) => {
    const enclave = getEnclaveRuntime();
    return jsonResponse(
      {
        enclave: {
          id: enclave.enclaveId,
          mode: enclave.mode,
          publicKeyJwk: enclave.keyPair.publicKeyJwk,
          signingPublicKey: enclave.signingPublicKey,
          policyVersion: ARCIUM_POLICY_VERSION,
          acceptedContext: ARCIUM_PREDICATE_CONTEXT,
          maxPlaintextBytes: MAX_SEALED_PLAINTEXT_BYTES,
          maxTtlSeconds: MAX_SEAL_TTL_SECONDS,
        },
        capabilities: {
          sealedEnvelopeAlgorithm: ARCIUM_SEAL_ALGORITHM,
          envelopeEncryption: ECIES_ALGORITHM,
          receiptAlgorithm: ARCIUM_RECEIPT_ALGORITHM,
          predicateEvaluation: 'confidential-local-simulation',
          thresholdShares: 'client-side core primitive only',
        },
        warnings: [enclave.warning, ARCIUM_RESEARCH_DISCLAIMER],
        requestId,
        engine: engineMeta(ARCIUM_SEAL_ALGORITHM),
      },
      { requestId },
    );
  });
}

export const POST = methodNotAllowedFor('GET');

export const PUT = methodNotAllowedFor('GET');

export const PATCH = methodNotAllowedFor('GET');

export const DELETE = methodNotAllowedFor('GET');
