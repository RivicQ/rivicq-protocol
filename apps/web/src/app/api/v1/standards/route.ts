import {
  BSI_DISCLAIMER,
  BSI_PROFILE,
  DID_KEY_METHOD,
  PRESENTATION_ALGORITHM,
} from '@rivicq/protocol-core';
import { jsonResponse, withApi, methodNotAllowedFor } from '@/lib/server/http';
import { authStatus } from '@/lib/server/auth';
import { rateLimitConfig } from '@/lib/server/rate-limit';
import { eidasConfig, tonConfig } from '@/lib/server/standards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function safeStatus<T>(read: () => T, fallback: (message: string) => T): T {
  try {
    return read();
  } catch (error) {
    return fallback(error instanceof Error ? error.message : 'Configuration is invalid.');
  }
}

export async function GET(request: Request) {
  return withApi(request, { method: 'GET' }, async ({ requestId }) => {
    const eidas = safeStatus(
      () => {
        const config = eidasConfig();
        return {
          status: config.configured ? 'configured' : 'unconfigured',
          timeoutMs: config.timeoutMs,
          hasApiKey: config.hasApiKey,
          mode: 'external-qtsp-proxy',
          disclaimer: 'eIDAS validity is determined only by the configured QTSP validation service.',
        };
      },
      (message) => ({
        status: 'invalid-configuration',
        timeoutMs: 0,
        hasApiKey: false,
        mode: 'external-qtsp-proxy',
        disclaimer: message,
      }),
    );

    const ton = safeStatus(
      () => {
        const config = tonConfig();
        return {
          readOnly: true,
          endpoint: config.endpoint === 'https://toncenter.com/api/v3' ? 'toncenter-public' : 'custom',
          hasApiKey: config.hasApiKey,
          notcoin: {
            status: config.notcoinJettonMaster ? 'configured' : 'unconfigured',
          },
          disclaimer: 'Account and jetton balances are observed from a public TON API. This is not a cryptographic ownership proof or a payment service.',
        };
      },
      (message) => ({
        readOnly: true,
        endpoint: 'invalid-configuration',
        hasApiKey: false,
        notcoin: { status: 'unconfigured' },
        disclaimer: message,
      }),
    );

    return jsonResponse(
      {
        standard: {
          did: {
            methods: [
              {
                method: DID_KEY_METHOD,
                status: 'implemented',
                keyType: 'secp256k1',
                multibase: 'base58btc',
                credentialBinding: true,
              },
            ],
            didWeb: { status: 'implemented', purpose: 'document-construction' },
          },
          eidas,
          bsi: {
            profile: BSI_PROFILE,
            status: 'policy-mapping',
            disclaimer: BSI_DISCLAIMER,
          },
          web3: {
            ton,
            notcoin: ton.notcoin,
          },
          credentials: {
            presentationAlgorithm: PRESENTATION_ALGORITHM,
            holderDidBinding: true,
          },
        },
        security: {
          externalRouteAuth: authStatus(),
          rateLimit: {
            perMinute: rateLimitConfig.perMinute,
            backend: rateLimitConfig.backend,
            shared: rateLimitConfig.shared,
          },
        },
        requestId,
      },
      { requestId },
    );
  });
}

export const POST = methodNotAllowedFor('GET');

export const PUT = methodNotAllowedFor('GET');

export const PATCH = methodNotAllowedFor('GET');

export const DELETE = methodNotAllowedFor('GET');
