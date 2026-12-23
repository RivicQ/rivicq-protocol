import { generateKeyPair, presentCredential } from '../packages/core/src/index';
import {
  EnterpriseError,
  EnterpriseService,
  EnterpriseStore,
  createSqliteDriver,
  ensureSchema,
  type Actor,
  type EnterpriseConfig,
} from '../enterprise/src/index';

export interface EnterpriseBenchmarkCase {
  id: string;
  name: string;
  category: string;
  unit: string;
  notes: string;
  iterations: number;
  warmup: number;
  prepare?: () => Promise<void>;
  run: () => Promise<void>;
}

export interface ConcurrencyResult {
  name: string;
  description: string;
  trials: number;
  concurrency: number;
  winnersTotal: number;
  expectedWinnersTotal: number;
  acceptedTotal: number;
  rejectedConsumedTotal: number;
  unexpectedOutcomes: number;
  allTrialsExactlyOneWinner: boolean;
  wallMs: {
    min: number;
    median: number;
    mean: number;
    p95: number;
    max: number;
  };
  theoreticalRpsUpperBound: number;
}

export interface EnterpriseBenchmarkContext {
  dbPath: string;
  cases: EnterpriseBenchmarkCase[];
  concurrency: ConcurrencyResult[];
  setup: {
    verificationIterations: number;
    concurrencyTrials: number;
    concurrencyWorkers: number;
    sqliteReplicas: number;
    statusListBits: number;
  };
  close: () => Promise<void>;
}

const CONFIG: EnterpriseConfig = {
  sessionSecret: 'benchmark-session-secret-0123456789abcdef',
  masterKey: 'benchmark-master-key-0123456789abcdef',
  signupEnabled: true,
  statusListBits: 16_384,
  challengeTtlSeconds: 300,
  credentialTtlDays: 365,
  defaultQuotas: { verification: 1_000_000_000, issuance: 1_000_000_000, challenge: 1_000_000_000 },
};

function round(value: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function percentile(sorted: number[], fraction: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1));
  return sorted[index];
}

function errorCode(error: unknown): string | undefined {
  if (error instanceof EnterpriseError) return error.code;
  if (error && typeof error === 'object' && 'code' in error) return String((error as { code?: unknown }).code);
  return undefined;
}

export async function createEnterpriseBenchmark(options: {
  dbPath: string;
  iterations: number;
  warmup: number;
  concurrencyTrials: number;
  concurrencyWorkers: number;
}): Promise<EnterpriseBenchmarkContext> {
  const { dbPath, iterations, warmup, concurrencyTrials, concurrencyWorkers } = options;
  const driver = await createSqliteDriver(dbPath);
  await ensureSchema(driver);
  const store = new EnterpriseStore(driver);
  const service = new EnterpriseService(store, CONFIG);

  const extraStores: EnterpriseStore[] = [];
  let replica: EnterpriseService | null = null;
  if (options.concurrencyWorkers > 0 && options.concurrencyTrials > 0) {
    const replicaDriver = await createSqliteDriver(dbPath);
    const replicaStore = new EnterpriseStore(replicaDriver);
    extraStores.push(replicaStore);
    replica = new EnterpriseService(replicaStore, CONFIG);
  }

  const signup = await service.signup(
    { orgName: 'Benchmark Trust', name: 'Bench Owner', email: 'bench-owner@example.com', password: 'benchmark password 0123456789' },
    { ipHash: null, userAgentHash: null },
  );
  const session = await service.session(signup.token);
  if (!session) throw new Error('Benchmark owner session could not be opened.');
  const owner: Actor = service.actorFromSession(session);
  const replicaActor = (): Actor => (replica ? replica.actorFromSession(session) : owner);

  const { issuer } = await service.registerIssuer(owner, { name: 'Benchmark Issuer' });
  const policy = await service.createPolicy(owner, {
    name: 'Benchmark policy',
    rules: {
      allowedIssuerIds: [issuer.id],
      allowedSchemas: ['bench-eligibility'],
      requiredAttributes: ['age_over_18'],
      requireStatusList: true,
    },
  });
  await service.publishPolicy(owner, policy.id);
  const verifier = await service.createVerifier(owner, { name: 'Benchmark Verifier', policyId: policy.id });

  const holder = generateKeyPair();
  const issued = await service.issueCredential(owner, {
    issuerId: issuer.id,
    holderPublicKey: holder.publicKey,
    schema: 'bench-eligibility',
    attributes: [
      { name: 'age_over_18', value: 'true' },
      { name: 'date_of_birth', value: '1990-01-01' },
      { name: 'region', value: 'EU' },
    ],
  });

  async function freshChallengeAndPresentation(target: EnterpriseService, actor: Actor) {
    const challenge = await target.createChallenge(actor, { verifierId: verifier.id });
    const presentation = presentCredential({
      credential: issued.credential,
      vault: issued.vault,
      holderPrivateKey: holder.privateKey,
      disclose: ['age_over_18'],
      nonce: challenge.nonce,
    });
    return { challengeId: challenge.challengeId, nonce: challenge.nonce, presentation };
  }

  let nextCredential = await freshChallengeAndPresentation(service, owner);

  const signupIterations = Math.min(iterations, 20);
  const signupWarmup = Math.min(warmup, 3);
  let signupCounter = 0;

  const cases: EnterpriseBenchmarkCase[] = [
    {
      id: 'signup',
      name: 'Owner signup (PBKDF2 310k + organisation + session + audit)',
      category: 'Enterprise service',
      unit: 'signup',
      notes: 'Password hashing dominates; includes organisation creation and audit write in SQLite.',
      iterations: signupIterations,
      warmup: signupWarmup,
      run: async () => {
        signupCounter += 1;
        await service.signup(
          {
            orgName: `Benchmark Org ${signupCounter}`,
            name: 'Bench User',
            email: `bench-${signupCounter}@example.com`,
            password: 'benchmark password 0123456789',
          },
          { ipHash: null, userAgentHash: null },
        );
      },
    },
    {
      id: 'issuer-register',
      name: 'Issuer registration (key generation + sealed storage + status list)',
      category: 'Enterprise service',
      unit: 'issuer',
      notes: 'Generates a compressed secp256k1 issuer key, seals it with AES-256-GCM and writes audit metadata.',
      iterations: Math.min(iterations, 30),
      warmup: Math.min(warmup, 5),
      run: async () => {
        await service.registerIssuer(owner, { name: `Bench Issuer ${Math.random().toString(36).slice(2, 8)}` });
      },
    },
    {
      id: 'credential-issue',
      name: 'Credential issuance (unseal issuer key + ECDSA + Merkleized attributes + audit)',
      category: 'Enterprise service',
      unit: 'credential',
      notes: 'Full service issuance for three attributes with status-list bit allocation and persistence.',
      iterations: Math.min(iterations, 50),
      warmup: Math.min(warmup, 8),
      run: async () => {
        await service.issueCredential(owner, {
          issuerId: issuer.id,
          holderPublicKey: holder.publicKey,
          schema: 'bench-eligibility',
          attributes: [
            { name: 'age_over_18', value: 'true' },
            { name: 'date_of_birth', value: '1990-01-01' },
            { name: 'region', value: 'EU' },
          ],
        });
      },
    },
    {
      id: 'challenge-create',
      name: 'Challenge creation (nonce hash + quota + audit)',
      category: 'Enterprise service',
      unit: 'challenge',
      notes: 'Creates a single-use challenge bound to the verifier policy; nonce is stored only as a SHA-256 hash.',
      iterations,
      warmup,
      run: async () => {
        await service.createChallenge(owner, { verifierId: verifier.id });
      },
    },
    {
      id: 'verify-accepted',
      name: 'Verification accepted (challenge consume + trust policy + audit)',
      category: 'Enterprise service',
      unit: 'verification',
      notes: 'Timed portion is the server-side verifyPresentation call only; challenge issuance and holder presentation creation are prepared outside the timer.',
      iterations,
      warmup,
      prepare: async () => {
        nextCredential = await freshChallengeAndPresentation(service, owner);
      },
      run: async () => {
        const result = await service.verifyPresentation(owner, nextCredential);
        if (!result.valid || result.reason) throw new Error(`Expected a valid presentation, got ${result.reason ?? 'unknown'}.`);
      },
    },
    {
      id: 'verify-replay-rejected',
      name: 'Replay rejected (consumed single-use challenge + audit)',
      category: 'Enterprise service',
      unit: 'rejection',
      notes: 'The challenge is consumed outside the timer; timing covers the rejected request path, audit write and error mapping.',
      iterations,
      warmup,
      prepare: async () => {
        nextCredential = await freshChallengeAndPresentation(service, owner);
        await service.verifyPresentation(owner, nextCredential);
      },
      run: async () => {
        try {
          await service.verifyPresentation(owner, nextCredential);
        } catch (error) {
          if (errorCode(error) === 'CHALLENGE_CONSUMED') return;
          throw error;
        }
        throw new Error('Replay unexpectedly succeeded.');
      },
    },
    {
      id: 'status-list-sign',
      name: 'Status-list token signing (read bits + canonical payload + secp256k1 detached signature)',
      category: 'Enterprise service',
      unit: 'token',
      notes: 'Signs the 16,384-bit status list token with the active issuer key; issuer key is unsealed for each call.',
      iterations,
      warmup,
      run: async () => {
        const token = await service.statusListToken(owner, issuer.id);
        if (!token.token.includes('.')) throw new Error('Malformed status-list token.');
      },
    },
    {
      id: 'audit-list-100',
      name: 'Audit query (latest 100 organisation events)',
      category: 'Enterprise service',
      unit: 'query',
      notes: 'Database read of the latest audit events for the organisation; table grows during the benchmark.',
      iterations,
      warmup,
      run: async () => {
        const events = await service.listAudit(owner, 100);
        if (events.length === 0) throw new Error('Expected audit events.');
      },
    },
  ];

  const concurrency: ConcurrencyResult[] = [];
  if (replica && concurrencyTrials > 0 && concurrencyWorkers > 0) {
    const trialWalls: number[] = [];
    let winnersTotal = 0;
    let acceptedTotal = 0;
    let rejectedConsumedTotal = 0;
    let unexpectedOutcomes = 0;
    let allTrialsExactlyOneWinner = true;

    for (let trial = 0; trial < concurrencyTrials; trial += 1) {
      const challenge = await service.createChallenge(owner, { verifierId: verifier.id });
      const presentation = presentCredential({
        credential: issued.credential,
        vault: issued.vault,
        holderPrivateKey: holder.privateKey,
        disclose: ['age_over_18'],
        nonce: challenge.nonce,
      });
      const body = { challengeId: challenge.challengeId, nonce: challenge.nonce, presentation };
      const started = process.hrtime.bigint();
      const outcomes = await Promise.all(
        Array.from({ length: concurrencyWorkers }, (_, worker) => {
          const target = worker % 2 === 0 ? service : replica!;
          const actor = worker % 2 === 0 ? owner : replicaActor();
          return target
            .verifyPresentation(actor, body)
            .then((result) => ({ kind: 'accepted' as const, valid: result.valid }))
            .catch((error) => ({ kind: 'rejected' as const, code: errorCode(error) }));
        }),
      );
      trialWalls.push(Number(process.hrtime.bigint() - started) / 1_000_000);

      let winners = 0;
      let acceptedValid = 0;
      let rejectedConsumed = 0;
      let unexpected = 0;
      for (const outcome of outcomes) {
        if (outcome.kind === 'accepted') {
          if (outcome.valid) {
            winners += 1;
            acceptedValid += 1;
          } else {
            unexpected += 1;
          }
        } else if (outcome.code === 'CHALLENGE_CONSUMED') {
          rejectedConsumed += 1;
        } else {
          unexpected += 1;
        }
      }
      winnersTotal += winners;
      acceptedTotal += acceptedValid;
      rejectedConsumedTotal += rejectedConsumed;
      unexpectedOutcomes += unexpected;
      if (winners !== 1) allTrialsExactlyOneWinner = false;
    }

    const sorted = [...trialWalls].sort((a, b) => a - b);
    const mean = trialWalls.reduce((sum, value) => sum + value, 0) / trialWalls.length;
    concurrency.push({
      name: `single-challenge race · ${concurrencyWorkers} concurrent attempts across 2 services sharing SQLite`,
      description:
        'Each trial issues one fresh challenge and presentation, then races the same presentation concurrently across two EnterpriseService instances sharing the SQLite database (alternating drivers). Exactly one attempt must be accepted and all others must fail with CHALLENGE_CONSUMED.',
      trials: concurrencyTrials,
      concurrency: concurrencyWorkers,
      winnersTotal,
      expectedWinnersTotal: concurrencyTrials,
      acceptedTotal,
      rejectedConsumedTotal,
      unexpectedOutcomes,
      allTrialsExactlyOneWinner,
      wallMs: {
        min: round(sorted[0]),
        median: round(percentile(sorted, 0.5)),
        mean: round(mean),
        p95: round(percentile(sorted, 0.95)),
        max: round(sorted[sorted.length - 1]),
      },
      theoreticalRpsUpperBound: round(concurrencyWorkers / (mean / 1000), 1),
    });
  }

  return {
    dbPath,
    cases,
    concurrency,
    setup: {
      verificationIterations: iterations,
      concurrencyTrials,
      concurrencyWorkers,
      sqliteReplicas: replica ? 2 : 1,
      statusListBits: CONFIG.statusListBits ?? 16_384,
    },
    close: async () => {
      for (const extra of extraStores) await extra.close();
      await store.close();
    },
  };
}
