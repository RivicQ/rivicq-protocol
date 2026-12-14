import { z } from 'zod';
import { jsonResponse, withApi, methodNotAllowedFor } from '@/lib/server/http';
import { eidasConfig, validateWithEidas } from '@/lib/server/standards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  format: z.enum(['xades', 'pades', 'cades', 'jades']),
  document: z.string().min(1).max(65_536),
  signature: z.string().min(1).max(16_384),
  chain: z.array(z.string().min(1).max(32_768)).max(8).optional(),
});

type Body = z.infer<typeof schema>;

export async function POST(request: Request) {
  return withApi<Body>(request, { method: 'POST', requireBody: true, auth: 'external' }, async ({ body, requestId }) => {
    const parsed = schema.parse(body);
    const config = eidasConfig();
    if (!config.configured) {
      return jsonResponse(
        {
          error: {
            code: 'EIDAS_NOT_CONFIGURED',
            message:
              'No eIDAS validation endpoint is configured. Set RIVICQ_EIDAS_VALIDATION_URL to a QTSP validation service before using this route.',
            requestId,
          },
        },
        { status: 503, requestId },
      );
    }
    try {
      const result = await validateWithEidas(parsed);
      return jsonResponse({ ...result, requestId }, { requestId });
    } catch (error) {
      return jsonResponse(
        {
          error: {
            code: 'EIDAS_UPSTREAM_ERROR',
            message:
              error instanceof Error && error.name === 'AbortError'
                ? 'The configured eIDAS validation service timed out.'
                : 'The configured eIDAS validation service could not be reached or returned an invalid response.',
            requestId,
          },
        },
        { status: 502, requestId },
      );
    }
  });
}

export const GET = methodNotAllowedFor('POST');

export const PUT = methodNotAllowedFor('POST');

export const PATCH = methodNotAllowedFor('POST');

export const DELETE = methodNotAllowedFor('POST');
