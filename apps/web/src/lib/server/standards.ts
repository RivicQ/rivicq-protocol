const EIDAS_DEFAULT_TIMEOUT_MS = 10_000;
const TON_DEFAULT_ENDPOINT = 'https://toncenter.com/api/v3';
const TON_TIMEOUT_MS = 8_000;
const MAX_UPSTREAM_BYTES = 512 * 1024;

export interface EidasConfig {
  configured: boolean;
  url?: string;
  timeoutMs: number;
  hasApiKey: boolean;
}

export interface TonConfig {
  endpoint: string;
  hasApiKey: boolean;
  notcoinJettonMaster?: string;
}

function httpUrl(value: string, name: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be an absolute URL.`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`${name} must use http or https.`);
  }
  return url.toString().replace(/\/+$/, '');
}

export function eidasConfig(): EidasConfig {
  const raw = process.env.RIVICQ_EIDAS_VALIDATION_URL?.trim();
  const timeout = Number(process.env.RIVICQ_EIDAS_TIMEOUT_MS ?? EIDAS_DEFAULT_TIMEOUT_MS);
  return {
    configured: Boolean(raw),
    ...(raw ? { url: httpUrl(raw, 'RIVICQ_EIDAS_VALIDATION_URL') } : {}),
    timeoutMs: Number.isFinite(timeout) && timeout >= 1000 && timeout <= 30000 ? timeout : EIDAS_DEFAULT_TIMEOUT_MS,
    hasApiKey: Boolean(process.env.RIVICQ_EIDAS_API_KEY?.trim()),
  };
}

export function tonConfig(): TonConfig {
  const raw = process.env.RIVICQ_TON_API_URL?.trim();
  const master = process.env.RIVICQ_NOTCOIN_JETTON_MASTER?.trim();
  return {
    endpoint: raw ? httpUrl(raw, 'RIVICQ_TON_API_URL') : TON_DEFAULT_ENDPOINT,
    hasApiKey: Boolean(process.env.RIVICQ_TON_API_KEY?.trim()),
    ...(master ? { notcoinJettonMaster: master } : {}),
  };
}

async function readJson(response: Response): Promise<unknown> {
  const length = Number(response.headers.get('content-length') ?? '0');
  if (Number.isFinite(length) && length > MAX_UPSTREAM_BYTES) {
    throw new Error('Upstream response exceeded the size limit.');
  }
  const text = await response.text();
  if (text.length > MAX_UPSTREAM_BYTES) throw new Error('Upstream response exceeded the size limit.');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error('Upstream response was not valid JSON.');
  }
}

export interface EidasValidationInput {
  format: string;
  document: string;
  signature: string;
  chain?: string[];
}

export interface EidasValidationResult {
  configured: true;
  external: true;
  upstreamStatus: number;
  accepted: boolean;
  body: unknown;
  disclaimer: string;
}

export async function validateWithEidas(input: EidasValidationInput): Promise<EidasValidationResult> {
  const config = eidasConfig();
  if (!config.configured || !config.url) {
    throw new Error('EIDAS_NOT_CONFIGURED');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetch(`${config.url}/validate`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        ...(process.env.RIVICQ_EIDAS_API_KEY?.trim()
          ? { authorization: `Bearer ${process.env.RIVICQ_EIDAS_API_KEY.trim()}` }
          : {}),
      },
      body: JSON.stringify({
        format: input.format,
        document: input.document,
        signature: input.signature,
        ...(input.chain ? { chain: input.chain } : {}),
      }),
      signal: controller.signal,
      cache: 'no-store',
    });
    const body = await readJson(response);
    return {
      configured: true,
      external: true,
      upstreamStatus: response.status,
      accepted: response.ok,
      body,
      disclaimer:
        'Result is produced by the configured external QTSP/eIDAS validation service. RivicQ does not itself certify eIDAS compliance.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export interface TonAccountObservation {
  address: string;
  status: string;
  balanceNano?: string;
  lastTransactionLt?: string;
  codeHash?: string;
  dataHash?: string;
}

async function tonGet(path: string, params: Record<string, string>): Promise<unknown> {
  const config = tonConfig();
  const url = new URL(`${config.endpoint}${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TON_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: {
        accept: 'application/json',
        ...(process.env.RIVICQ_TON_API_KEY?.trim()
          ? { 'x-api-key': process.env.RIVICQ_TON_API_KEY.trim() }
          : {}),
      },
      signal: controller.signal,
      cache: 'no-store',
    });
    const body = await readJson(response);
    if (!response.ok) throw new Error(`TON upstream returned ${response.status}.`);
    return body;
  } finally {
    clearTimeout(timer);
  }
}

function stringField(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export async function observeTonAccount(rawAddress: string): Promise<TonAccountObservation> {
  const body = (await tonGet('/accountStates', { address: rawAddress })) as { accounts?: unknown };
  const accounts = Array.isArray(body.accounts) ? body.accounts : [];
  const first = accounts[0] as Record<string, unknown> | undefined;
  if (!first) return { address: rawAddress, status: 'not-found' };
  return {
    address: stringField(first.address) ?? rawAddress,
    status: stringField(first.status) ?? 'unknown',
    ...(stringField(first.balance) ? { balanceNano: stringField(first.balance) } : {}),
    ...(stringField(first.last_transaction_lt) ? { lastTransactionLt: stringField(first.last_transaction_lt) } : {}),
    ...(stringField(first.code_hash) ? { codeHash: stringField(first.code_hash) } : {}),
    ...(stringField(first.data_hash) ? { dataHash: stringField(first.data_hash) } : {}),
  };
}

export interface TonJettonObservation {
  owner: string;
  jetton: string;
  walletAddress?: string;
  balance?: string;
}

export async function observeTonJetton(owner: string, jetton: string): Promise<TonJettonObservation> {
  const body = (await tonGet('/jetton/wallets', { owner_address: owner, jetton_address: jetton, limit: '1' })) as {
    jetton_wallets?: unknown;
  };
  const wallets = Array.isArray(body.jetton_wallets) ? body.jetton_wallets : [];
  const first = wallets[0] as Record<string, unknown> | undefined;
  return {
    owner,
    jetton,
    ...(first ? { walletAddress: stringField(first.address), balance: stringField(first.balance) } : {}),
  };
}
