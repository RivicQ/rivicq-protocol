import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Bug, FileCheck2, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Callout } from '@/components/ui/Callout';
import { PageHeader, Section } from '@/components/ui/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';

export const metadata: Metadata = {
  title: 'Security & Trust',
  description:
    'RivicQ Protocol security posture: implemented controls, cryptographic assumptions, threat model summary, audit status and known gaps.',
};

const controls = [
  {
    title: 'Witness separation',
    status: 'Implemented',
    tone: 'implemented' as const,
    detail: 'Key generation and proof construction run in the browser. The API accepts public artifacts only. There is no witness upload endpoint.',
  },
  {
    title: 'Strict artifact parsing',
    status: 'Implemented',
    tone: 'implemented' as const,
    detail: 'Compressed points must be on-curve, scalars canonical, field elements below the BN254 modulus, path indices consistent, and embedded challenges must equal recomputed challenges.',
  },
  {
    title: 'Witness-safe logging',
    status: 'Implemented',
    tone: 'implemented' as const,
    detail: 'Request logs contain method, path, status, duration and requestId. Bodies are never logged; sensitive keys are redacted defensively.',
  },
  {
    title: 'Abuse limits',
    status: 'Implemented',
    tone: 'experimental' as const,
    detail: '96 KiB body cap and a 60 req/min default token bucket. Redis/Valkey coordinates replicas; otherwise limits are per instance. Workers use edge limits.',
  },
  {
    title: 'Issuer allowlisting',
    status: 'Implemented',
    tone: 'implemented' as const,
    detail: 'Credential verification trusts only configured issuer keys. The default deployment trusts the public demo issuer exclusively.',
  },
  {
    title: 'Independent security audit',
    status: 'Not completed',
    tone: 'legacy' as const,
    detail: 'No third-party audit, formal verification or side-channel assessment has been performed. Do not represent this release as audited.',
  },
  {
    title: 'External-route authentication',
    status: 'Configurable',
    tone: 'experimental' as const,
    detail: 'eIDAS and TON routes can require API keys or OIDC bearer tokens and fail closed when required but unconfigured. Core demo endpoints remain public; no RBAC or tenant isolation exists.',
  },
  {
    title: 'Constant-time execution',
    status: 'Not guaranteed',
    tone: 'planned' as const,
    detail: 'This is JavaScript over noble curves. It is not a hardened, constant-time native cryptographic module, and timing behaviour is not formally assessed.',
  },
];

const threats = [
  { threat: 'Forged proof artifact', mitigation: 'Strict parsing plus algebraic verification; embedded challenges are recomputed, never trusted.', status: 'Covered' },
  { threat: 'Witness leakage through API or logs', mitigation: 'No witness endpoints; bodies excluded from logs; local-only storage of aggregate activity.', status: 'Covered by design' },
  { threat: 'Tampered credential attributes', mitigation: 'Issuer signature over the attributes root; each disclosed opening is verified against the signed root.', status: 'Covered' },
  { threat: 'Presentation replay to another verifier', mitigation: 'Holder Schnorr proof binds credential digest, disclosed openings and verifier nonce.', status: 'Covered with fresh nonces' },
  { threat: 'Malformed input denial of service', mitigation: 'Body caps, schema bounds, panel size limits and rate limiting. Deep algorithmic DoS resistance is not formally tested.', status: 'Partially covered' },
  { threat: 'XSS and framing', mitigation: 'CSP, HSTS, frame denial, COOP/CORP and strict headers. The CSP allows inline scripts because Next.js prerendered pages cannot use request nonces.', status: 'Partially covered' },
  { threat: 'Compromised demo issuer key', mitigation: 'The demo key is public by design. It grants no assurance and is allowlisted only for demos.', status: 'Out of scope' },
  { threat: 'Credential revocation', mitigation: 'Not implemented. There is no revocation registry or status check.', status: 'Gap' },
  { threat: 'Quantum adversary', mitigation: 'None. secp256k1 and P-256 are not post-quantum secure; no PQ claim is made.', status: 'Gap' },
];

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-10">
      <PageHeader
        kicker={
          <>
            <ShieldCheck className="h-3.5 w-3.5" /> Security &amp; trust
          </>
        }
        badge={<Badge variant="warning">No external audit</Badge>}
        title="Security claims should survive inspection"
        description="This page states what is implemented, what is assumed, and what is missing. It is intentionally uncomfortable where the product is not yet strong."
        actions={
          <Link
            href="/docs/SECURITY_REVIEW"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink"
          >
            Internal security review
          </Link>
        }
      />

      <div className="mt-6 space-y-8">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-warning/25 bg-warning/[0.05] p-4">
            <div className="flex items-center gap-2 text-2xs font-semibold uppercase tracking-[0.1em] text-warning">
              <FileCheck2 className="h-3.5 w-3.5" /> Audit status
            </div>
            <div className="mt-1.5 text-sm font-semibold text-ink">Internal review only</div>
            <p className="mt-1 text-2xs leading-relaxed text-muted">Automated tests and internal code review completed. No third-party audit.</p>
          </div>
          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center gap-2 text-2xs font-semibold uppercase tracking-[0.1em] text-faint">
              <LockKeyhole className="h-3.5 w-3.5" /> Trust boundary
            </div>
            <div className="mt-1.5 text-sm font-semibold text-ink">Browser → API</div>
            <p className="mt-1 text-2xs leading-relaxed text-muted">Private witness stays client-side. The server verifies public artifacts.</p>
          </div>
          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <div className="flex items-center gap-2 text-2xs font-semibold uppercase tracking-[0.1em] text-faint">
              <Bug className="h-3.5 w-3.5" /> Disclosure
            </div>
            <div className="mt-1.5 text-sm font-semibold text-ink">security@rivicq.com</div>
            <p className="mt-1 text-2xs leading-relaxed text-muted">Report suspected issues privately. Do not open a public exploit issue.</p>
          </div>
        </div>

        <Callout variant="danger" title="Do not use this release where a break is catastrophic">
          v0.2.0-pilot.1 is a controlled pilot. Use it to evaluate the protocol, integrate against the API, and run guided demos. For production
          decisions involving funds, health, regulated identity or safety, require an independent audit, key-management design and a
          full operational security review first.
        </Callout>

        <Section title="Implemented controls vs gaps" description="Status reflects code in this repository, not intentions.">
          <div className="grid gap-3 lg:grid-cols-2">
            {controls.map((control) => (
              <Card key={control.title}>
                <CardBody className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-xs font-semibold text-ink">{control.title}</div>
                    <Badge variant={control.tone}>{control.status}</Badge>
                  </div>
                  <p className="mt-1.5 text-2xs leading-relaxed text-muted">{control.detail}</p>
                </CardBody>
              </Card>
            ))}
          </div>
        </Section>

        <Section title="Threat model summary" description="Selected threats relevant to the current surface. Full detail is in the threat-model document.">
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-surface-2 text-2xs uppercase tracking-[0.08em] text-faint">
                <tr>
                  <th className="px-3 py-2.5">Threat</th>
                  <th className="px-3 py-2.5">Mitigation</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {threats.map((row) => (
                  <tr key={row.threat} className="border-t border-line">
                    <td className="px-3 py-2.5 font-medium text-ink">{row.threat}</td>
                    <td className="px-3 py-2.5 text-muted">{row.mitigation}</td>
                    <td className="px-3 py-2.5">
                      <span className={`text-2xs ${row.status === 'Gap' ? 'text-danger' : row.status.startsWith('Covered') ? 'text-success' : 'text-warning'}`}>{row.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Cryptographic assumptions" description="If any of these fail, the corresponding claim fails.">
          <ul className="grid gap-2 text-xs leading-relaxed text-muted lg:grid-cols-2">
            <li className="rounded-lg border border-line bg-surface/50 px-3 py-2.5">
              <span className="text-ink">Discrete logarithm over secp256k1</span> for Schnorr, Pedersen hiding/binding and ECDSA
              issuer signatures.
            </li>
            <li className="rounded-lg border border-line bg-surface/50 px-3 py-2.5">
              <span className="text-ink">Random oracle model</span> for SHA-256 Fiat–Shamir challenges and Poseidon Merkle
              composition.
            </li>
            <li className="rounded-lg border border-line bg-surface/50 px-3 py-2.5">
              <span className="text-ink">P-256 ECDH + HKDF-SHA-256 + AES-256-GCM</span> for ECIES confidentiality and integrity, with
              AAD binding.
            </li>
            <li className="rounded-lg border border-line bg-surface/50 px-3 py-2.5">
              <span className="text-ink">Issuer key trust</span> for credentials. A valid demo credential is not evidence of a
              real-world identity.
            </li>
            <li className="rounded-lg border border-line bg-surface/50 px-3 py-2.5">
              <span className="text-ink">Randomness quality</span> from the platform CSPRNG. Predictable randomness breaks
              hiding and proof soundness.
            </li>
            <li className="rounded-lg border border-line bg-surface/50 px-3 py-2.5">
              <span className="text-ink">No Groth16</span> or general-purpose zk-SNARK circuit proving exists in this release.
            </li>
          </ul>
        </Section>

        <div className="grid gap-4 lg:grid-cols-2">
          <Callout variant="warning" title="Legacy code is not the product">
            The <span className="mono">crosschain-hub</span> prototype contains simulated proofs and is retained for historical
            reference. Do not deploy or cite it as the RivicQ protocol implementation. See the protocol audit.
          </Callout>
          <div className="rounded-lg border border-line bg-surface/60 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <AlertTriangle className="h-3.5 w-3.5 text-warning" /> Reporting a vulnerability
            </div>
            <p className="mt-1.5 text-2xs leading-relaxed text-muted">
              Email security@rivicq.com with reproduction details and the affected commit. Do not include private keys or real
              personal data. We will acknowledge receipt and coordinate disclosure; there is no bug-bounty programme yet.
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-2xs">
              <Link href="/docs/SECURITY_MODEL" className="text-primary-strong underline underline-offset-2">Security model</Link>
              <Link href="/docs/THREAT_MODEL" className="text-primary-strong underline underline-offset-2">Threat model</Link>
              <Link href="/docs/KNOWN_LIMITATIONS" className="text-primary-strong underline underline-offset-2">Known limitations</Link>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-line bg-surface/50 p-4">
          <div className="text-xs text-muted">Prefer the machine-readable version? The protocol metadata endpoint enumerates assumptions and limitations.</div>
          <Link href="/playground" className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-strong hover:underline underline-offset-2">
            GET /api/v1/protocol <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
