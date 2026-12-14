import { z } from 'zod';
import {
  PASSPORT_WARNING,
  getDemoPassportIssuers,
  issuePrivacyPassport,
  passportLevelPolicy,
  sealConfidentialPayload,
  type PassportLevel,
  type PassportSealedClaimsReference,
} from '@rivicq/protocol-core';
import { engineMeta, jsonResponse, withApi, methodNotAllowedFor } from '@/lib/server/http';
import { getEnclaveRuntime } from '@/lib/server/enclave';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PASSPORT_SEALED_CLAIMS_CONTEXT = 'rivicq-protocol/passport/sealed-claims/v1';

const attributeValue = z.union([z.string().max(200), z.number().finite(), z.boolean()]);

const schema = z.object({
  level: z.number().int().min(0).max(3),
  holderPublicKey: z.string().min(10).max(200),
  holderDid: z.string().max(200).optional(),
  attributes: z
    .array(
      z.object({
        name: z.string().min(1).max(64),
        value: attributeValue,
      }),
    )
    .min(1)
    .max(32),
  predicateAttributes: z
    .array(
      z.object({
        name: z.string().min(1).max(64),
        bits: z.number().int().min(1).max(16),
      }),
    )
    .max(8)
    .optional(),
  purpose: z.string().max(128).optional(),
  expiresInDays: z.number().int().min(1).max(365).optional(),
  schema: z.string().max(80).optional(),
});

type Body = z.infer<typeof schema>;

/**
 * DEMO ONLY. Issues a privacy passport with public deterministic demo issuer
 * keys. Level 3 additionally seals a claims reference to the local enclave.
 * No persistence, no real identity assurance.
 */
export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true, demo: true }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    const level = parsed.level as PassportLevel;
    const demoIssuers = getDemoPassportIssuers();
    const issuers =
      level === 0
        ? []
        : demoIssuers
            .slice(0, level === 3 ? 2 : 1)
            .map((issuer) => ({ id: issuer.issuerId, privateKey: issuer.privateKey }));

    let confidential: PassportSealedClaimsReference | undefined;
    if (level === 3) {
      const enclave = getEnclaveRuntime();
      const sealed = await sealConfidentialPayload({
        payload: {
          operation: 'passport-claims',
          claimNames: parsed.attributes.map((attribute) => attribute.name),
          holder: parsed.holderPublicKey,
          purpose: parsed.purpose ?? 'demo-privacy-passport',
        },
        recipientPublicKeyJwk: enclave.keyPair.publicKeyJwk,
        context: PASSPORT_SEALED_CLAIMS_CONTEXT,
        purpose: 'passport-sealed-claims',
        ttlSeconds: 3600,
      });
      confidential = {
        algorithm: sealed.algorithm,
        sessionId: sealed.policy.sessionId,
        digest: sealed.digest,
        envelope: sealed,
      };
    }

    const issuedAt = new Date();
    const expiresAt = parsed.expiresInDays
      ? new Date(issuedAt.getTime() + parsed.expiresInDays * 86_400_000)
      : undefined;

    const issued = issuePrivacyPassport({
      level,
      holderPublicKey: parsed.holderPublicKey,
      ...(parsed.holderDid ? { holderDid: parsed.holderDid } : {}),
      attributes: parsed.attributes,
      ...(parsed.predicateAttributes ? { predicateAttributes: parsed.predicateAttributes } : {}),
      issuers,
      issuedAt: issuedAt.toISOString(),
      ...(expiresAt ? { expiresAt: expiresAt.toISOString() } : {}),
      ...(parsed.purpose ? { purpose: parsed.purpose } : {}),
      ...(parsed.schema ? { schema: parsed.schema } : {}),
      ...(confidential ? { confidential } : {}),
    });

    return jsonResponse(
      {
        passport: issued.passport,
        vault: issued.vault,
        levelPolicy: passportLevelPolicy(level),
        warning: `${PASSPORT_WARNING} This endpoint uses public demo issuer keys for every level.`,
        requestId,
        engine: engineMeta('rivicq-privacy-passport-v1'),
      },
      { requestId, headers: { 'x-rivicq-demo': 'true' } },
    );
  });
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
