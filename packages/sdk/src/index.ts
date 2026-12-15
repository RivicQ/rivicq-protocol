import type {
  AttributeVaultEntry,
  Credential,
  CredentialPresentation,
  ExecutionReceipt,
  KnowledgeProof,
  MerkleVerificationInput,
  PassportLevel,
  PassportVault,
  PrivacyPassport,
  PrivacyPassportPresentation,
  RangeProof,
  SealedComputeEnvelope,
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

export interface StandardsResponse {
  standard: {
    did: {
      methods: Array<{
        method: string;
        status: 'implemented' | 'experimental' | 'planned';
        keyType: string;
        multibase: string;
        credentialBinding: boolean;
      }>;
      didWeb: { status: 'implemented' | 'experimental' | 'planned'; purpose: string };
    };
    eidas: {
      status: 'configured' | 'unconfigured' | 'invalid-configuration';
      timeoutMs: number;
      hasApiKey: boolean;
      mode: string;
      disclaimer: string;
    };
    bsi: { profile: string; status: string; disclaimer: string };
    web3: {
      ton: {
        readOnly: boolean;
        endpoint: string;
        hasApiKey: boolean;
        notcoin: { status: string };
        disclaimer: string;
      };
      notcoin: { status: string };
    };
    credentials: { presentationAlgorithm: string; holderDidBinding: boolean };
  };
  requestId: string;
}

export interface BsiFindingResponse {
  algorithm: string;
  status: 'recommended' | 'acceptable' | 'warning' | 'forbidden' | 'unknown';
  reason: string;
}

export interface BsiCheckResponse {
  profile: string;
  compliant: boolean;
  findings: BsiFindingResponse[];
  disclaimer: string;
  requestId: string;
}

export interface EidasValidateResponse {
  configured: true;
  external: true;
  upstreamStatus: number;
  accepted: boolean;
  body: unknown;
  disclaimer: string;
  requestId: string;
}

export interface TonAccountResponse {
  address: {
    input: string;
    workchain: number;
    bounceable: boolean;
    testnet: boolean;
  };
  account: {
    address: string;
    status: string;
    balanceNano?: string;
    lastTransactionLt?: string;
    codeHash?: string;
    dataHash?: string;
  };
  notcoin:
    | { status: 'unconfigured' | 'configured' | 'unavailable'; jetton?: string }
    | { status: 'observed'; owner: string; jetton: string; walletAddress?: string; balance?: string; unit: string };
  verification: {
    mode: 'read-only-observation';
    ownershipProven: false;
    disclaimer: string;
  };
  requestId: string;
}

export interface ConfidentialKeyResponse {
  enclave: {
    id: string;
    mode: 'demo' | 'configured';
    publicKeyJwk: JsonWebKey;
    signingPublicKey: string;
    policyVersion: string;
    acceptedContext: string;
    maxPlaintextBytes: number;
    maxTtlSeconds: number;
  };
  capabilities: Record<string, string>;
  warnings: string[];
  requestId: string;
}

export interface ConfidentialVerifyResponse {
  valid: boolean;
  verdict: 'satisfied' | 'not-satisfied' | 'failed';
  result: Record<string, unknown>;
  receipt: ExecutionReceipt;
  receiptValid: boolean;
  confidential: {
    algorithm: string;
    sessionId: string;
    digest: string;
    singleUse: boolean;
    expiresAt: string;
    mode: 'demo' | 'configured';
  };
  warnings?: string[];
  requestId: string;
  verificationMs: number;
}

export interface ReceiptVerifyResponse {
  valid: boolean;
  reason?: string;
  receiptId?: string;
  sessionId?: string;
  verdict?: 'satisfied' | 'not-satisfied' | 'failed';
  enclaveId?: string;
  requestId: string;
}

export interface PassportIssueInput {
  level: PassportLevel;
  holderPublicKey: string;
  holderDid?: string;
  attributes: Array<{ name: string; value: string | number | boolean }>;
  predicateAttributes?: Array<{ name: string; bits: number }>;
  purpose?: string;
  expiresInDays?: number;
  schema?: string;
}

export interface PassportIssueResponse {
  passport: PrivacyPassport;
  vault: PassportVault;
  levelPolicy: {
    level: PassportLevel;
    name: string;
    description: string;
    minAttestations: number;
    minPredicateCommitments: number;
    minPredicateProofs: number;
    minDistinctPredicateClaims: number;
    confidentialRequired: boolean;
    maxValidityDays: number;
  };
  warning: string;
  requestId: string;
}

export interface PassportVerifyResponse extends VerificationResponse {
  level?: PassportLevel;
  levelName?: string;
  holderDid?: string;
  disclosed?: Record<string, string>;
  predicates?: Array<{
    claim: string;
    operator: 'gte' | 'lte';
    threshold: string;
    satisfied: boolean;
  }>;
  issuers?: string[];
  confidential?: { sessionId: string; digest: string; envelopeVerified: boolean };
}

export interface VerificationChallengeResponse {
  challengeId: string;
  nonce: string;
  expiresAt: string;
  expiresInSeconds: number;
  purpose: 'credential' | 'passport' | 'any';
  algorithm: 'rivicq-single-use-challenge-v1';
  reuse: 'single-use';
  ttlSeconds: number;
  storage: string;
  note: string;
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

  createChallenge(): Promise<VerificationChallengeResponse> {
    return this.request('/api/v1/challenges', {
      method: 'POST',
      body: JSON.stringify({}),
    });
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

  verifyCredential(
    presentation: CredentialPresentation,
    nonce: string,
    challengeId?: string,
  ): Promise<VerificationResponse & { disclosed?: Record<string, string>; holderDid?: string }> {
    return this.request('/api/v1/credentials/verify', {
      method: 'POST',
      body: JSON.stringify({ presentation, nonce, ...(challengeId === undefined ? {} : { challengeId }) }),
    });
  }

  issueDemoCredential(input: {
    holderPublicKey: string;
    holderDid?: string;
    attributes: Array<{ name: string; value: string | number | boolean }>;
    schema?: string;
  }): Promise<{ credential: Credential; vault: AttributeVaultEntry[]; warning: string; requestId: string }> {
    return this.request('/api/v1/credentials/issue-demo', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  getStandards(): Promise<StandardsResponse> {
    return this.request('/api/v1/standards');
  }

  checkBsi(algorithms: Array<{ algorithm: string; keyBits?: number; mode?: string }>): Promise<BsiCheckResponse> {
    return this.request('/api/v1/standards/bsi/check', {
      method: 'POST',
      body: JSON.stringify({ algorithms }),
    });
  }

  validateEidas(input: {
    format: 'xades' | 'pades' | 'cades' | 'jades';
    document: string;
    signature: string;
    chain?: string[];
  }): Promise<EidasValidateResponse> {
    return this.request('/api/v1/standards/eidas/validate', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  getTonAccount(address: string): Promise<TonAccountResponse> {
    return this.request(`/api/v1/web3/ton/account?address=${encodeURIComponent(address)}`);
  }

  getConfidentialKey(): Promise<ConfidentialKeyResponse> {
    return this.request('/api/v1/confidential/key');
  }

  verifyConfidentialEnvelope(sealed: SealedComputeEnvelope): Promise<ConfidentialVerifyResponse> {
    return this.request('/api/v1/confidential/verify', {
      method: 'POST',
      body: JSON.stringify({ sealed }),
    });
  }

  verifyConfidentialReceipt(receipt: ExecutionReceipt): Promise<ReceiptVerifyResponse> {
    return this.request('/api/v1/confidential/receipt/verify', {
      method: 'POST',
      body: JSON.stringify({ receipt }),
    });
  }

  issueDemoPassport(input: PassportIssueInput): Promise<PassportIssueResponse> {
    return this.request('/api/v1/passport/issue-demo', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  verifyPassport(
    presentation: PrivacyPassportPresentation,
    nonce: string,
    requiredLevel?: PassportLevel,
    challengeId?: string,
  ): Promise<PassportVerifyResponse> {
    return this.request('/api/v1/passport/verify', {
      method: 'POST',
      body: JSON.stringify({
        presentation,
        nonce,
        ...(requiredLevel === undefined ? {} : { requiredLevel }),
        ...(challengeId === undefined ? {} : { challengeId }),
      }),
    });
  }
}

export default RivicQClient;
