import type {
  AttributeVaultEntry,
  Credential,
  CredentialPresentation,
  KnowledgeProof,
  MerkleVerificationInput,
  RangeProof,
} from '@rivicq/protocol-core';

export interface RivicQClientOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  apiKey?: string;
  timeoutMs?: number;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  requestId?: string;
  details?: Array<{ path: string; message: string }>;
}

export class RivicQApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly details?: ApiErrorPayload['details'];

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message || `RivicQ API error (${status})`);
    this.name = 'RivicQApiError';
    this.status = status;
    this.code = payload.code;
    this.requestId = payload.requestId;
    this.details = payload.details;
  }
}

export interface VerificationResponse {
  valid: boolean;
  reason?: string;
  requestId: string;
  verificationMs: number;
  engine: { name: string; version: string; algorithm?: string };
}

export interface HealthResponse {
  status: 'ok';
  version: string;
  uptimeSeconds: number;
  time: string;
  checks: Record<string, 'ok'>;
}

export interface ProtocolInfoResponse {
  protocol: string;
  version: string;
  environment: string;
  algorithms: Array<{
    id: string;
    name: string;
    status: 'implemented' | 'experimental' | 'planned';
    assumption: string;
    proofSystem: string;
  }>;
  limitations: string[];
}

export interface MerkleBuildResponse {
  root: string;
  depth: number;
  leafCount: number;
  capacity: number;
  requestId: string;
}

export class RivicQClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly apiKey?: string;
  private readonly timeoutMs: number;

  constructor(options: RivicQClientOptions) {
    if (!options.baseUrl) throw new Error('RivicQClient requires a baseUrl.');
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs ?? 15000;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers: Record<string, string> = {
        'content-type': 'application/json',
        accept: 'application/json',
        ...(init.headers as Record<string, string> | undefined),
      };
      if (this.apiKey) headers['x-api-key'] = this.apiKey;
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      });
      const text = await response.text();
      let body: unknown;
      try {
        body = text ? JSON.parse(text) : {};
      } catch {
        throw new RivicQApiError(response.status, {
          code: 'INVALID_JSON_RESPONSE',
          message: 'RivicQ API returned a non-JSON response.',
        });
      }
      if (!response.ok) {
        const payload = body as { error?: ApiErrorPayload };
        throw new RivicQApiError(response.status, payload.error ?? {
          code: 'UNKNOWN_ERROR',
          message: 'RivicQ API request failed.',
        });
      }
      return body as T;
    } finally {
      clearTimeout(timer);
    }
  }

  getHealth(): Promise<HealthResponse> {
    return this.request('/api/v1/health');
  }

  getProtocolInfo(): Promise<ProtocolInfoResponse> {
    return this.request('/api/v1/protocol');
  }

  verifyKnowledge(publicKey: string, message: string, proof: KnowledgeProof): Promise<VerificationResponse> {
    return this.request('/api/v1/verify/knowledge', {
      method: 'POST',
      body: JSON.stringify({ publicKey, message, proof }),
    });
  }

  verifyRange(proof: RangeProof, expectedContext?: string): Promise<VerificationResponse> {
    return this.request('/api/v1/verify/range', {
      method: 'POST',
      body: JSON.stringify({ proof, ...(expectedContext === undefined ? {} : { expectedContext }) }),
    });
  }

  verifyCommitment(commitment: string, value: string, blinding: string): Promise<VerificationResponse> {
    return this.request('/api/v1/commitments/verify', {
      method: 'POST',
      body: JSON.stringify({ commitment, value, blinding }),
    });
  }

  buildMerkleTree(leaves: string[], depth?: number): Promise<MerkleBuildResponse> {
    return this.request('/api/v1/merkle/build', {
      method: 'POST',
      body: JSON.stringify({ leaves, ...(depth === undefined ? {} : { depth }) }),
    });
  }

  verifyMerkleProof(proof: MerkleVerificationInput): Promise<VerificationResponse> {
    return this.request('/api/v1/merkle/verify', {
      method: 'POST',
      body: JSON.stringify(proof),
    });
  }

  verifyCredential(presentation: CredentialPresentation, nonce: string): Promise<VerificationResponse & { disclosed?: Record<string, string> }> {
    return this.request('/api/v1/credentials/verify', {
      method: 'POST',
      body: JSON.stringify({ presentation, nonce }),
    });
  }

  issueDemoCredential(input: {
    holderPublicKey: string;
    attributes: Array<{ name: string; value: string | number | boolean }>;
    schema?: string;
  }): Promise<{ credential: Credential; vault: AttributeVaultEntry[]; warning: string; requestId: string }> {
    return this.request('/api/v1/credentials/issue-demo', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }
}

export default RivicQClient;
