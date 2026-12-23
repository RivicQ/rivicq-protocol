'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Fingerprint,
  KeyRound,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Workflow,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type NodeId = 'issuer' | 'holder' | 'proof' | 'verifier' | 'result';

const phases = [
  {
    id: 'issuer',
    node: 'issuer' as NodeId,
    stage: 0,
    title: 'Issuer attests',
    description: 'A trusted issuer signs a credential for the holder. The verifier will later evaluate whether it trusts that issuer.',
  },
  {
    id: 'credential',
    node: 'issuer' as NodeId,
    stage: 0,
    title: 'Credential created',
    description: 'The signed credential contains claims the holder can use selectively. Only a compact credential object crosses to the holder.',
  },
  {
    id: 'request',
    node: 'verifier' as NodeId,
    stage: 1,
    title: 'Verification request',
    description: 'The verifier asks for a condition — for example, age ≥ 18 — and supplies a fresh nonce to bind the response to this session.',
  },
  {
    id: 'select',
    node: 'holder' as NodeId,
    stage: 1,
    title: 'Holder selects claims',
    description: 'The holder keeps the full vault locally and chooses the minimum claims or predicates required for this request.',
  },
  {
    id: 'prove',
    node: 'proof' as NodeId,
    stage: 2,
    title: 'Proof generated',
    description: 'The proof engine creates a nonce-bound presentation. Private values and the complete credential stay inside the holder boundary.',
  },
  {
    id: 'transmit',
    node: 'proof' as NodeId,
    stage: 2,
    title: 'Proof transmitted',
    description: 'Only the proof, selected disclosures and verification context travel to the verifier. The private vault does not.',
  },
  {
    id: 'verify',
    node: 'verifier' as NodeId,
    stage: 3,
    title: 'Independent checks',
    description: 'The verifier checks the proof, holder binding, challenge, issuer allowlist and policy requirements for itself.',
  },
  {
    id: 'result',
    node: 'result' as NodeId,
    stage: 4,
    title: 'Condition verified',
    description: 'The verifier learns that the condition holds and receives only the information explicitly disclosed by the holder.',
  },
] as const;

const majorStages = [
  { label: 'Issuer', indexes: [0] },
  { label: 'Holder', indexes: [1, 2, 3] },
  { label: 'Proof engine', indexes: [4] },
  { label: 'Verifier', indexes: [5, 6] },
  { label: 'Result', indexes: [7] },
];

const nodeInfo: Record<NodeId, { title: string; description: string; icon: typeof BadgeCheck }> = {
  issuer: {
    title: 'Issuer',
    description: 'Provides an attested credential. Trust in the issuer is a verifier policy decision, not a property the holder can prove alone.',
    icon: BadgeCheck,
  },
  holder: {
    title: 'Holder',
    description: 'Controls the credential and its private vault, then chooses what to disclose for a specific verification request.',
    icon: Fingerprint,
  },
  proof: {
    title: 'Proof engine',
    description: 'Generates a proof for the requested condition. Private witness material remains within the holder boundary.',
    icon: Workflow,
  },
  verifier: {
    title: 'Verifier',
    description: 'Validates the proof and configured trust requirements independently, including nonce binding and issuer policy.',
    icon: ShieldCheck,
  },
  result: {
    title: 'Result',
    description: 'Displays the verification outcome together with the claims and predicate results that were actually disclosed.',
    icon: Check,
  },
};

const vaultClaims = [
  { name: 'country', value: 'DE', disclosed: true },
  { name: 'age', value: '36', disclosed: false },
  { name: 'incomeK', value: '72', disclosed: false },
  { name: 'fullName', value: 'A. Example', disclosed: false },
];

function Icon({ icon: IconComponent, className }: { icon: typeof BadgeCheck; className?: string }) {
  return <IconComponent className={className} aria-hidden="true" />;
}

export function PrivacyFlow() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [selected, setSelected] = useState<NodeId | null>(null);
  const [inView, setInView] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const phase = phases[step] ?? phases[0]!;

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const stored = window.localStorage.getItem('rivicq.reduceMotion');
    const reduced = stored === '1' || (stored !== '0' && media.matches);
    setReducedMotion(reduced);
    if (reduced) {
      setStep(phases.length - 1);
      setPlaying(false);
    }
  }, []);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? false),
      { threshold: 0.15 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function onVisibility() {
      if (document.hidden) setPlaying(false);
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (!playing || reducedMotion || !inView) return;
    const timer = window.setTimeout(() => {
      setStep((current) => (current >= phases.length - 1 ? 0 : current + 1));
    }, step === phases.length - 1 ? 4200 : 2350);
    return () => window.clearTimeout(timer);
  }, [playing, reducedMotion, inView, step]);

  const play = useCallback(() => {
    if (step === phases.length - 1) setStep(0);
    setSelected(null);
    setPlaying(true);
  }, [step]);

  const pause = useCallback(() => setPlaying(false), []);

  const replay = useCallback(() => {
    setSelected(null);
    setStep(0);
    setPlaying(true);
  }, []);

  const reset = useCallback(() => {
    setSelected(null);
    setStep(0);
    setPlaying(false);
  }, []);

  const goTo = useCallback((next: number) => {
    setPlaying(false);
    setSelected(null);
    setStep(Math.max(0, Math.min(phases.length - 1, next)));
  }, []);

  const activeNode = phase.node;
  const highlighted = selected ?? activeNode;
  const explanation = selected ? nodeInfo[selected] : { title: phase.title, description: phase.description, icon: nodeInfo[phase.node].icon };
  const transferCredential = step === 0 ? 0 : 1;
  const requestVisible = step === 2;
  const selectionActive = step >= 3;
  const proofActive = step >= 4 && step <= 5;
  const proofVisible = step >= 4 && step <= 6;
  const verifierChecking = step === 6;
  const resultVisible = step === 7;

  function handleNodeKey(event: React.KeyboardEvent<SVGGElement>, node: NodeId) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setSelected(node);
    }
  }

  return (
    <div ref={containerRef} className="relative overflow-hidden rounded-2xl border border-line-strong bg-elevated/85 shadow-[0_30px_90px_-45px_rgba(124,77,219,0.55)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className={cn('absolute inline-flex h-full w-full rounded-full bg-primary-strong opacity-40', playing && !reducedMotion && 'animate-ping')} />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-primary-strong" />
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.13em] text-ink">Privacy verification flow</span>
          <span className="hidden rounded-full border border-line px-2 py-0.5 text-[9px] uppercase tracking-[0.1em] text-faint sm:inline">
            Conceptual demo
          </span>
        </div>
        <div className="text-[10px] text-faint">No live cryptographic execution</div>
      </div>

      <div className="relative px-3 pt-4 sm:px-4">
        <div className="pointer-events-none absolute inset-0 home-dot-grid opacity-40" aria-hidden="true" />
        <div className="relative grid grid-cols-5 gap-1" aria-hidden="true">
          {majorStages.map((stage, index) => {
            const active = stage.indexes.includes(step);
            const passed = Math.max(...stage.indexes) < step;
            return (
              <div key={stage.label} className="min-w-0">
                <div className={cn('h-[2px] rounded-full transition-colors duration-500', active ? 'bg-primary-strong' : passed ? 'bg-primary/50' : 'bg-line')} />
                <div className={cn('mt-2 truncate text-[9px] font-semibold uppercase tracking-[0.1em] sm:text-[10px]', active ? 'text-primary-strong' : passed ? 'text-muted' : 'text-faint')}>
                  {stage.label}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-2 hidden md:block">
          <svg
            viewBox="0 0 860 580"
            className={cn('h-auto w-full overflow-visible', !playing && 'flow-paused')}
            role="group"
            aria-label="Animated privacy verification workflow from issuer to holder, proof engine, verifier and result. Select a node for details."
          >
            <defs>
              <linearGradient id="flow-card" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--surface-2)" />
                <stop offset="100%" stopColor="var(--surface)" />
              </linearGradient>
              <linearGradient id="flow-accent" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.2" />
                <stop offset="50%" stopColor="var(--primary-strong)" />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.2" />
              </linearGradient>
              <marker id="flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--faint)" />
              </marker>
              <marker id="flow-arrow-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--primary-strong)" />
              </marker>
              <filter id="flow-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="7" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <g opacity="0.7">
              <line x1="20" y1="60" x2="840" y2="60" stroke="var(--border)" strokeDasharray="2 8" />
              <line x1="20" y1="560" x2="840" y2="560" stroke="var(--border)" strokeDasharray="2 8" />
            </g>

            <text x="30" y="36" fill="var(--faint)" fontSize="10" fontFamily="var(--font-mono)" letterSpacing="1.5">01 · ISSUER</text>
            <text x="290" y="36" fill="var(--faint)" fontSize="10" fontFamily="var(--font-mono)" letterSpacing="1.5">02 · HOLDER BOUNDARY</text>
            <text x="650" y="36" fill="var(--faint)" fontSize="10" fontFamily="var(--font-mono)" letterSpacing="1.5">03 · VERIFIER</text>

            <path
              d="M200 165 H284"
              fill="none"
              stroke={step <= 1 ? 'var(--primary-strong)' : 'var(--border-strong)'}
              strokeWidth="1.4"
              strokeDasharray="4 6"
              markerEnd={step <= 1 ? 'url(#flow-arrow-active)' : 'url(#flow-arrow)'}
              className={step <= 1 ? 'flow-edge flow-edge-active' : 'flow-edge'}
            />

            <path
              d="M650 165 H592"
              fill="none"
              stroke={step === 2 ? 'var(--primary-strong)' : 'var(--border-strong)'}
              strokeWidth="1.4"
              strokeDasharray="4 6"
              markerEnd={step === 2 ? 'url(#flow-arrow-active)' : 'url(#flow-arrow)'}
              className={step === 2 ? 'flow-edge flow-edge-active' : 'flow-edge'}
            />
            <text x="596" y="150" fill="var(--faint)" fontSize="9" fontFamily="var(--font-mono)">request + nonce</text>

            <path
              d="M440 395 V430"
              fill="none"
              stroke={proofActive ? 'var(--primary-strong)' : 'var(--border-strong)'}
              strokeWidth="1.4"
              markerEnd={proofActive ? 'url(#flow-arrow-active)' : 'url(#flow-arrow)'}
            />

            <path
              d="M560 474 C620 462 625 320 650 252"
              fill="none"
              stroke={proofVisible ? 'var(--primary-strong)' : 'var(--border-strong)'}
              strokeWidth="1.4"
              strokeDasharray="5 7"
              markerEnd={proofVisible ? 'url(#flow-arrow-active)' : 'url(#flow-arrow)'}
              className={proofVisible ? 'flow-edge flow-edge-active' : 'flow-edge'}
            />
            <text x="566" y="360" fill={proofVisible ? 'var(--primary-strong)' : 'var(--faint)'} fontSize="9" fontFamily="var(--font-mono)">proof + disclosures</text>

            <path
              d="M740 245 V396"
              fill="none"
              stroke={resultVisible ? 'var(--success)' : 'var(--border-strong)'}
              strokeWidth="1.4"
              markerEnd="url(#flow-arrow)"
            />

            {/* Issuer node */}
            <g
              className="flow-node"
              role="button"
              tabIndex={0}
              aria-label="Issuer: provides an attested credential"
              aria-pressed={selected === 'issuer'}
              onClick={() => setSelected('issuer')}
              onKeyDown={(event) => handleNodeKey(event, 'issuer')}
              data-active={highlighted === 'issuer' ? 'true' : 'false'}
            >
              <rect x="30" y="90" width="170" height="150" rx="18" fill="url(#flow-card)" stroke={highlighted === 'issuer' ? 'var(--primary-strong)' : 'var(--border-strong)'} strokeWidth={highlighted === 'issuer' ? 1.5 : 1} />
              <rect x="46" y="106" width="38" height="38" rx="10" fill="var(--primary-soft)" stroke="var(--primary)" strokeOpacity="0.4" />
              <circle cx="65" cy="125" r="7" fill="none" stroke="var(--primary-strong)" strokeWidth="1.5" />
              <path d="M60 125l3.5 3.5 6-7" fill="none" stroke="var(--primary-strong)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              <text x="96" y="121" fill="var(--text)" fontSize="14" fontWeight="600">Issuer</text>
              <text x="96" y="137" fill="var(--faint)" fontSize="9.5" fontFamily="var(--font-mono)">demo authority</text>
              <line x1="46" y1="158" x2="184" y2="158" stroke="var(--border)" />
              <text x="46" y="178" fill="var(--muted)" fontSize="9.5">Signs the source claims</text>
              <text x="46" y="196" fill="var(--faint)" fontSize="9.5">Trust is a verifier policy</text>
              <circle cx="183" cy="112" r="4" fill={step <= 1 ? 'var(--primary-strong)' : 'var(--border-strong)'} className={step <= 1 ? 'flow-pulse' : undefined} />
            </g>

            {/* Holder boundary */}
            <g
              className="flow-node"
              role="button"
              tabIndex={0}
              aria-label="Holder: controls credentials and chooses what to disclose"
              aria-pressed={selected === 'holder'}
              onClick={() => setSelected('holder')}
              onKeyDown={(event) => handleNodeKey(event, 'holder')}
              data-active={highlighted === 'holder' ? 'true' : 'false'}
            >
              <rect x="284" y="65" width="312" height="330" rx="24" fill="var(--primary-soft)" fillOpacity="0.16" stroke={highlighted === 'holder' ? 'var(--primary-strong)' : 'var(--primary)'} strokeOpacity={highlighted === 'holder' ? 0.9 : 0.35} strokeDasharray="6 6" />
              <rect x="302" y="84" width="118" height="26" rx="13" fill="var(--surface)" stroke="var(--border-strong)" />
              <circle cx="317" cy="97" r="3" fill="var(--success)" />
              <text x="326" y="101" fill="var(--muted)" fontSize="9" fontFamily="var(--font-mono)" letterSpacing="0.6">HOLDER DEVICE</text>

              <rect x="302" y="126" width="276" height="222" rx="16" fill="url(#flow-card)" stroke="var(--border-strong)" />
              <text x="318" y="150" fill="var(--text)" fontSize="11" fontWeight="600">Private credential vault</text>
              <text x="318" y="165" fill="var(--faint)" fontSize="9" fontFamily="var(--font-mono)">never leaves this boundary</text>
              <line x1="318" y1="178" x2="562" y2="178" stroke="var(--border)" />

              {vaultClaims.map((claim, index) => {
                const y = 194 + index * 31;
                const disclosed = claim.disclosed && selectionActive;
                return (
                  <g key={claim.name}>
                    <rect x="318" y={y} width="244" height="25" rx="6" fill={disclosed ? 'var(--success)' : 'var(--bg-elevated)'} fillOpacity={disclosed ? 0.09 : 0.7} stroke={disclosed ? 'var(--success)' : 'var(--border)'} strokeWidth="0.8" />
                    <text x="326" y={y + 16} fill={disclosed ? 'var(--success)' : 'var(--muted)'} fontSize="9.5" fontFamily="var(--font-mono)">{claim.name}</text>
                    {disclosed ? (
                      <text x="550" y={y + 16} textAnchor="end" fill="var(--success)" fontSize="9.5" fontFamily="var(--font-mono)">{claim.value}</text>
                    ) : (
                      <g fill="var(--border-strong)">
                        <rect x="470" y={y + 9} width="28" height="6" rx="3" />
                        <rect x="503" y={y + 9} width="43" height="6" rx="3" />
                      </g>
                    )}
                    {disclosed ? <circle cx="557" cy={y + 12.5} r="2.5" fill="var(--success)" /> : <circle cx="557" cy={y + 12.5} r="2.5" fill="var(--faint)" opacity="0.5" />}
                  </g>
                );
              })}

              <rect x="302" y="356" width="276" height="25" rx="6" fill="var(--bg-elevated)" stroke="var(--border)" strokeOpacity="0.6" />
              <text x="318" y="372" fill={selectionActive ? 'var(--primary-strong)' : 'var(--faint)'} fontSize="9" fontFamily="var(--font-mono)">
                {selectionActive ? 'selected: country + predicate age ≥ 18' : 'waiting for verification request'}
              </text>
            </g>

            {/* Credential transfer packet */}
            <g
              className="flow-packet"
              style={{ transform: `translate(${transferCredential === 0 ? 52 : 286}px, 240px)` }}
              opacity={step <= 1 ? 1 : 0}
              aria-hidden="true"
            >
              <rect width="142" height="38" rx="9" fill="var(--surface-2)" stroke="var(--primary)" strokeWidth="1" />
              <rect x="10" y="9" width="20" height="20" rx="5" fill="var(--primary-soft)" />
              <path d="M15 19h10M15 23h6" stroke="var(--primary-strong)" strokeWidth="1.2" />
              <text x="38" y="15" fill="var(--text)" fontSize="8.5" fontWeight="600">Attested credential</text>
              <text x="38" y="27" fill="var(--faint)" fontSize="7.5" fontFamily="var(--font-mono)">issuer signature + claims</text>
            </g>

            {/* Request packet */}
            <g
              className="flow-packet"
              style={{ transform: `translate(${requestVisible ? 600 : 646}px, 238px)` }}
              opacity={requestVisible ? 1 : 0}
              aria-hidden="true"
            >
              <rect width="132" height="36" rx="9" fill="var(--surface-2)" stroke="var(--info)" strokeWidth="1" />
              <text x="10" y="14" fill="var(--text)" fontSize="8.5" fontWeight="600">age ≥ 18?</text>
              <text x="10" y="26" fill="var(--faint)" fontSize="7.5" fontFamily="var(--font-mono)">request + nonce</text>
            </g>

            {/* Proof engine */}
            <g
              className="flow-node"
              role="button"
              tabIndex={0}
              aria-label="Proof engine: generates a proof for the requested condition"
              aria-pressed={selected === 'proof'}
              onClick={() => setSelected('proof')}
              onKeyDown={(event) => handleNodeKey(event, 'proof')}
              data-active={highlighted === 'proof' ? 'true' : 'false'}
            >
              <rect x="320" y="430" width="240" height="94" rx="18" fill="url(#flow-card)" stroke={highlighted === 'proof' ? 'var(--primary-strong)' : 'var(--border-strong)'} strokeWidth={highlighted === 'proof' ? 1.5 : 1} />
              <circle cx="350" cy="464" r="17" fill="var(--primary-soft)" stroke="var(--primary)" strokeOpacity="0.45" />
              <g transform="translate(341 455)" stroke="var(--primary-strong)" strokeWidth="1.3" fill="none">
                <path d="M9 0l9 5v8l-9 5-9-5V5z" />
                <path d="M5.5 9.5l2.4 2.4 5-5" />
              </g>
              <text x="378" y="459" fill="var(--text)" fontSize="13" fontWeight="600">Proof engine</text>
              <text x="378" y="475" fill="var(--faint)" fontSize="9" fontFamily="var(--font-mono)">Schnorr + range proof</text>
              <line x1="338" y1="492" x2="542" y2="492" stroke="var(--border)" />
              <text x="338" y="510" fill={proofActive ? 'var(--primary-strong)' : 'var(--muted)'} fontSize="9" fontFamily="var(--font-mono)">
                {proofActive ? 'generating nonce-bound presentation…' : 'private witnesses stay local'}
              </text>
              <circle cx="541" cy="447" r="4" fill={proofActive ? 'var(--primary-strong)' : 'var(--border-strong)'} className={proofActive ? 'flow-pulse' : undefined} />
            </g>

            {/* Proof packet */}
            <g
              className="flow-packet"
              style={{ transform: `translate(${step >= 6 ? 626 : 480}px, ${step >= 6 ? 290 : 448}px)` }}
              opacity={proofVisible && step >= 5 ? 1 : 0}
              aria-hidden="true"
            >
              <rect width="124" height="38" rx="9" fill="var(--surface-2)" stroke="var(--primary-strong)" strokeWidth="1" />
              <text x="10" y="14" fill="var(--text)" fontSize="8.5" fontWeight="600">proof object</text>
              <text x="10" y="27" fill="var(--faint)" fontSize="7.5" fontFamily="var(--font-mono)">disclosures + nonce</text>
            </g>

            {/* Verifier node */}
            <g
              className="flow-node"
              role="button"
              tabIndex={0}
              aria-label="Verifier: validates the proof and configured trust requirements"
              aria-pressed={selected === 'verifier'}
              onClick={() => setSelected('verifier')}
              onKeyDown={(event) => handleNodeKey(event, 'verifier')}
              data-active={highlighted === 'verifier' ? 'true' : 'false'}
            >
              <rect x="650" y="90" width="180" height="156" rx="18" fill="url(#flow-card)" stroke={highlighted === 'verifier' ? 'var(--primary-strong)' : 'var(--border-strong)'} strokeWidth={highlighted === 'verifier' ? 1.5 : 1} />
              <circle cx="680" cy="120" r="16" fill="var(--primary-soft)" stroke="var(--primary)" strokeOpacity="0.45" />
              <path d="M680 112l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10v-6z" fill="none" stroke="var(--primary-strong)" strokeWidth="1.2" />
              <text x="704" y="118" fill="var(--text)" fontSize="13" fontWeight="600">Verifier</text>
              <text x="704" y="132" fill="var(--faint)" fontSize="9" fontFamily="var(--font-mono)">independent checks</text>
              <line x1="668" y1="146" x2="812" y2="146" stroke="var(--border)" />
              {[
                { label: 'proof valid', active: step >= 6 },
                { label: 'nonce bound', active: step >= 6 },
                { label: 'issuer allowlisted', active: step >= 6 },
                { label: 'policy satisfied', active: step >= 7 },
              ].map((check, index) => {
                const y = 162 + index * 18;
                return (
                  <g key={check.label}>
                    <circle cx="675" cy={y - 3} r="4" fill={check.active ? 'var(--success)' : 'var(--bg-elevated)'} stroke={check.active ? 'var(--success)' : 'var(--border-strong)'} strokeWidth="1" />
                    {check.active ? <path d={`M${672.5} ${y - 3}l1.8 1.8 3-3.6`} fill="none" stroke="var(--bg)" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" /> : null}
                    <text x="686" y={y} fill={check.active ? 'var(--muted)' : 'var(--faint)'} fontSize="9" fontFamily="var(--font-mono)">{check.label}</text>
                  </g>
                );
              })}
              {verifierChecking ? <rect x="650" y="90" width="180" height="156" rx="18" fill="var(--primary-soft)" opacity="0.28" className="flow-pulse" /> : null}
            </g>

            {/* Result node */}
            <g
              className="flow-node"
              role="button"
              tabIndex={0}
              aria-label="Verification result: condition verified with minimal disclosure"
              aria-pressed={selected === 'result'}
              onClick={() => setSelected('result')}
              onKeyDown={(event) => handleNodeKey(event, 'result')}
              data-active={highlighted === 'result' ? 'true' : 'false'}
            >
              <rect x="610" y="404" width="230" height="124" rx="18" fill={resultVisible ? 'var(--success)' : 'url(#flow-card)'} fillOpacity={resultVisible ? 0.07 : 1} stroke={resultVisible ? 'var(--success)' : highlighted === 'result' ? 'var(--primary-strong)' : 'var(--border-strong)'} strokeWidth={resultVisible ? 1.5 : 1} />
              <circle cx="638" cy="432" r="15" fill={resultVisible ? 'var(--success)' : 'var(--bg-elevated)'} fillOpacity={resultVisible ? 0.14 : 1} stroke={resultVisible ? 'var(--success)' : 'var(--border-strong)'} />
              <path d="M631 432l5 5 9-11" fill="none" stroke={resultVisible ? 'var(--success)' : 'var(--faint)'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              <text x="662" y="429" fill={resultVisible ? 'var(--success)' : 'var(--faint)'} fontSize="9" fontFamily="var(--font-mono)" letterSpacing="0.8">{resultVisible ? 'CONDITION VERIFIED' : 'AWAITING RESULT'}</text>
              <text x="662" y="447" fill={resultVisible ? 'var(--text)' : 'var(--faint)'} fontSize="13" fontWeight="600">{resultVisible ? 'Age ≥ 18' : 'Verified outcome'}</text>
              <line x1="626" y1="460" x2="824" y2="460" stroke="var(--border)" />
              <text x="626" y="479" fill="var(--muted)" fontSize="9" fontFamily="var(--font-mono)">{resultVisible ? 'disclosed: country = DE' : 'disclosed claims appear here'}</text>
              <text x="626" y="496" fill="var(--faint)" fontSize="9" fontFamily="var(--font-mono)">{resultVisible ? 'withheld: age · income · fullName' : 'full credential never disclosed'}</text>
              <g opacity={resultVisible ? 1 : 0.35}>
                <circle cx="626" cy="513" r="2.5" fill="var(--success)" />
                <text x="633" y="516" fill="var(--faint)" fontSize="8" fontFamily="var(--font-mono)">nonce-bound · issuer-policy evaluated</text>
              </g>
            </g>

            {/* Privacy labels */}
            <g aria-hidden="true">
              <rect x="302" y="386" width="128" height="18" rx="9" fill="var(--bg-elevated)" stroke="var(--border)" strokeOpacity="0.7" />
              <text x="310" y="399" fill="var(--faint)" fontSize="8" fontFamily="var(--font-mono)">full vault stays here</text>
              <text x="566" y="402" fill="var(--primary-strong)" fontSize="8" fontFamily="var(--font-mono)">only the proof leaves</text>
            </g>
          </svg>
        </div>

        {/* Mobile compact flow */}
        <div className="mt-4 space-y-2 md:hidden">
          {[
            { node: 'issuer' as NodeId, title: 'Issuer', detail: 'Attested credential signed', active: step <= 1 },
            { node: 'holder' as NodeId, title: 'Holder boundary', detail: 'Private vault stays local', active: step >= 1 && step <= 3 },
            { node: 'proof' as NodeId, title: 'Proof engine', detail: 'Minimal nonce-bound proof', active: step >= 4 && step <= 5 },
            { node: 'verifier' as NodeId, title: 'Independent verifier', detail: 'Proof, nonce and issuer checks', active: step === 6 },
            { node: 'result' as NodeId, title: 'Verification result', detail: 'Condition verified', active: step === 7 },
          ].map((item, index) => {
            const IconComponent = nodeInfo[item.node].icon;
            return (
              <button
                type="button"
                key={item.node}
                onClick={() => setSelected(item.node)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors',
                  item.active ? 'border-primary/50 bg-primary/[0.07]' : 'border-line bg-surface/60',
                )}
              >
                <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg border text-[10px] font-semibold', item.active ? 'border-primary/50 bg-primary/10 text-primary-strong' : 'border-line text-faint')}>
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-ink">{item.title}</span>
                  <span className="mt-0.5 block text-[10px] text-faint">{item.detail}</span>
                </span>
                <IconComponent className={cn('h-4 w-4', item.active ? 'text-primary-strong' : 'text-faint')} aria-hidden="true" />
              </button>
            );
          })}
          <div className="rounded-xl border border-line bg-surface/60 p-3 text-[11px] leading-relaxed text-muted">
            <span className="font-medium text-ink">Private by construction.</span> The full vault stays in the holder
            boundary. Only the proof, selected disclosures and verification context reach the verifier.
          </div>
        </div>
      </div>

      <div className="border-t border-line p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/[0.08] text-primary-strong">
              <Icon icon={explanation.icon} className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-ink">
                {explanation.title}
                {selected ? (
                  <button type="button" onClick={() => setSelected(null)} className="text-[10px] font-medium text-primary-strong hover:underline">
                    Follow flow
                  </button>
                ) : null}
              </div>
              <p className="mt-0.5 max-w-[440px] text-[11px] leading-relaxed text-muted">{explanation.description}</p>
            </div>
          </div>

          <div className="flex shrink-0 flex-nowrap items-center gap-1.5" role="group" aria-label="Animation controls">
            <button
              type="button"
              onClick={playing ? pause : play}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 text-[11px] font-medium text-ink transition-colors hover:border-primary/50"
              aria-label={playing ? 'Pause privacy flow animation' : 'Play privacy flow animation'}
            >
              {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" onClick={() => goTo(step - 1)} disabled={step === 0} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:text-ink disabled:opacity-35" aria-label="Previous step">
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => goTo(step + 1)} disabled={step === phases.length - 1} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:text-ink disabled:opacity-35" aria-label="Next step">
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={replay} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:text-ink" aria-label="Replay animation from the beginning" title="Replay">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={reset} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:text-ink" aria-label="Reset animation and pause" title="Reset">
              <Square className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
          <div className="flex items-center gap-1.5 text-[10px] text-faint">
            <span className="mono rounded border border-line px-1.5 py-0.5 text-primary-strong">{step + 1}/{phases.length}</span>
            {reducedMotion ? 'Reduced motion · paused at result' : playing ? 'Auto-advancing conceptual sequence' : 'Step mode · choose a phase'}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-faint">
            <span className="inline-flex items-center gap-1"><EyeOff className="h-3 w-3" /> private data stays local</span>
            <span className="inline-flex items-center gap-1"><KeyRound className="h-3 w-3" /> demo state machine</span>
          </div>
        </div>
        <div className="sr-only" role="status" aria-live="polite">
          {selected ? `${nodeInfo[selected].title}: ${nodeInfo[selected].description}` : `Step ${step + 1} of ${phases.length}: ${phase.title}`}
        </div>
      </div>
    </div>
  );
}
