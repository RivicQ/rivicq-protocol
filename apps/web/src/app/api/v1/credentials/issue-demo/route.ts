import { z } from 'zod';
import { issueCredential, DEMO_ISSUER } from '@rivicq/protocol-core';
import { jsonResponse, withApi, methodNotAllowedFor } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const attributeValue = z.union([z.string().max(200), z.number().finite(), z.boolean()]);

const schema = z.object({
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
    .max(16),
  schema: z.string().max(80).optional(),
});

type Body = z.infer<typeof schema>;

/**
 * DEMO ONLY. Issues a credential with the public, deterministic demo issuer
 * key so the playgound can demonstrate selective disclosure. No persistence and
 * no production identity assurance. Request bodies are never logged.
 */
export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true, demo: true }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    const issued = issueCredential({
      issuerPrivateKey: DEMO_ISSUER.privateKey,
      issuerId: DEMO_ISSUER.issuerId,
      holderPublicKey: parsed.holderPublicKey,
      ...(parsed.holderDid ? { holderDid: parsed.holderDid } : {}),
      attributes: parsed.attributes,
      ...(parsed.schema ? { schema: parsed.schema } : {}),
    });
    return jsonResponse(
      {
        credential: issued.credential,
        vault: issued.vault,
        warning:
          'DEMO ISSUER: the issuer key is public and deterministic. The vault contains private witness material; keep it in the holder client and never upload it.',
        requestId,
      },
      {
        requestId,
        headers: {
          'x-rivicq-demo': 'true',
        },
      },
    );
  });
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
