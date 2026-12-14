import { z } from 'zod';
import { parseTonAddress } from '@rivicq/protocol-core';
import { jsonResponse, withApi, methodNotAllowedFor } from '@/lib/server/http';
import { observeTonAccount, observeTonJetton, tonConfig } from '@/lib/server/standards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const addressSchema = z.string().min(1).max(128);

export async function GET(request: Request) {
  return withApi(request, { method: 'GET', auth: 'external' }, async ({ requestId }) => {
    const url = new URL(request.url);
    const address = addressSchema.parse(url.searchParams.get('address') ?? '');
    const parsed = parseTonAddress(address);
    const config = tonConfig();

    try {
      const account = await observeTonAccount(parsed.raw);
      let notcoin: unknown = { status: config.notcoinJettonMaster ? 'configured' : 'unconfigured' };
      if (config.notcoinJettonMaster) {
        try {
          const wallet = await observeTonJetton(parsed.raw, config.notcoinJettonMaster);
          notcoin = { status: 'observed', ...wallet, unit: 'jetton-base-units' };
        } catch {
          notcoin = { status: 'unavailable', jetton: config.notcoinJettonMaster };
        }
      }
      return jsonResponse(
        {
          address: {
            input: parsed.raw,
            workchain: parsed.workchain,
            bounceable: parsed.bounceable,
            testnet: parsed.testnet,
          },
          account,
          notcoin,
          verification: {
            mode: 'read-only-observation',
            ownershipProven: false,
            disclaimer:
              'This endpoint reports public ledger state. It does not prove control of the wallet and must not be used to release funds or grant entitlements without a signed proof.',
          },
          requestId,
        },
        { requestId },
      );
    } catch {
      return jsonResponse(
        {
          error: {
            code: 'TON_UPSTREAM_ERROR',
            message: 'The TON data source could not be reached or returned an invalid response.',
            requestId,
          },
        },
        { status: 502, requestId },
      );
    }
  });
}

export const POST = methodNotAllowedFor('GET');

export const PUT = methodNotAllowedFor('GET');

export const PATCH = methodNotAllowedFor('GET');

export const DELETE = methodNotAllowedFor('GET');
