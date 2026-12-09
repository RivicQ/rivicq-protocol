'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  architectureViews,
  statusSummary,
  type ArchitectureEdge,
  type ArchitectureNode,
  type ArchitectureView,
  type NodeStatus,
} from '@/content/architecture';
import { Badge } from '@/components/ui/Badge';
import { cn, shortHex } from '@/lib/utils';

const NODE_WIDTH = 170;
const NODE_HEIGHT = 62;

const palette: Record<NodeStatus, { stroke: string; fill: string; dot: string; label: string }> = {
  implemented: { stroke: '#2c6b50', fill: '#0e1713', dot: '#3ddc97', label: 'Implemented' },
  experimental: { stroke: '#6d5729', fill: '#17140d', dot: '#f0b35b', label: 'Experimental' },
  planned: { stroke: '#2a2a38', fill: '#0e0e16', dot: '#6b6b7f', label: 'Planned' },
  legacy: { stroke: '#6d2a37', fill: '#170d10', dot: '#ff6482', label: 'Legacy' },
  external: { stroke: '#20495c', fill: '#0c1318', dot: '#57c8ff', label: 'External / boundary' },
};

const statusVariant = {
  implemented: 'implemented',
  experimental: 'experimental',
  planned: 'planned',
  legacy: 'legacy',
  external: 'info',
} as const;

function center(node: ArchitectureNode) {
  return { x: node.x + NODE_WIDTH / 2, y: node.y + NODE_HEIGHT / 2 };
}

function shorten(from: ArchitectureNode, to: ArchitectureNode) {
  const a = center(from);
  const b = center(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const scale = 1 / Math.max(Math.abs(dx) / (NODE_WIDTH / 2), Math.abs(dy) / (NODE_HEIGHT / 2));
  const start = { x: a.x + dx * scale, y: a.y + dy * scale };
  const end = { x: b.x - dx * scale, y: b.y - dy * scale };
  return { start, end, mid: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 } };
}

export function ArchitectureExplorer() {
  const [viewId, setViewId] = useState(architectureViews[0]!.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragState = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const view = useMemo(() => architectureViews.find((candidate) => candidate.id === viewId)!, [viewId]);
  const selected = view.nodes.find((node) => node.id === selectedId) ?? null;

  useEffect(() => {
    const element = svgRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setZoom((current) => Math.min(2.4, Math.max(0.55, current + (event.deltaY < 0 ? 0.08 : -0.08))));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  function selectView(id: string) {
    setViewId(id);
    setSelectedId(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function onPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    const target = event.target as Element;
    if (target.closest('[data-node="true"]')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragState.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
  }

  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const drag = dragState.current;
    if (!drag) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const scaleX = 1000 / rect.width;
    const scaleY = 560 / rect.height;
    setOffset({
      x: drag.ox + (event.clientX - drag.x) * scaleX,
      y: drag.oy + (event.clientY - drag.y) * scaleY,
    });
  }

  function onPointerUp() {
    dragState.current = null;
  }

  function resetView() {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function exportSvg() {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const serialized = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([serialized], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `rivicq-architecture-${view.id}.svg`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {architectureViews.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectView(item.id)}
            className={cn(
              'shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
              item.id === viewId
                ? 'border-primary/40 bg-primary/[0.12] text-primary-strong'
                : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
            )}
          >
            {item.short}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-line bg-surface/70 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-3xl">
            <h2 className="text-sm font-semibold text-ink">{view.title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">{view.description}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setZoom((z) => Math.min(2.4, z + 0.12))} className="icon-button" aria-label="Zoom in">
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => setZoom((z) => Math.max(0.55, z - 0.12))} className="icon-button" aria-label="Zoom out">
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={resetView} className="icon-button" aria-label="Reset view">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={exportSvg} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 text-2xs font-medium text-muted hover:border-primary/40 hover:text-ink">
              <Download className="h-3 w-3" /> Export SVG
            </button>
          </div>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_280px]">
          <div className="relative overflow-hidden rounded-lg border border-line diagram-canvas">
            <svg
              ref={svgRef}
              viewBox="0 0 1000 560"
              className="h-auto w-full touch-none select-none"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              role="img"
              aria-label={`${view.title} diagram`}
            >
              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#46465f" />
                </marker>
              </defs>
              <rect width="1000" height="560" fill="#0a0a11" />
              <g transform={`translate(${offset.x} ${offset.y}) scale(${zoom})`}>
                {view.edges.map((edge) => (
                  <DiagramEdge key={`${edge.from}-${edge.to}-${edge.label ?? ''}`} edge={edge} view={view} />
                ))}
                {view.nodes.map((node) => (
                  <DiagramNode
                    key={node.id}
                    node={node}
                    selected={node.id === selectedId}
                    onSelect={() => setSelectedId(node.id)}
                  />
                ))}
              </g>
            </svg>
            <div className="absolute bottom-2 left-2 rounded border border-line bg-bg/80 px-2 py-1 text-[10px] text-faint backdrop-blur">
              Drag to pan · Scroll to zoom
            </div>
            <div className="absolute right-2 top-2 flex items-center gap-1 rounded border border-line bg-bg/80 px-2 py-1 text-[10px] text-faint backdrop-blur">
              <Maximize2 className="h-2.5 w-2.5" /> {Math.round(zoom * 100)}%
            </div>
          </div>

          <div className="rounded-lg border border-line bg-black/20 p-3.5">
            {selected ? (
              <div className="animate-fade-up">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-ink">{selected.label}</div>
                    <div className="mt-0.5 text-2xs text-faint">{selected.sublabel}</div>
                  </div>
                  <Badge variant={statusVariant[selected.status]}>{palette[selected.status].label}</Badge>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-muted">{selected.detail}</p>
                <div className="mt-3 space-y-2 border-t border-line pt-3 text-2xs">
                  <div className="flex justify-between gap-3">
                    <span className="text-faint">Technology</span>
                    <span className="text-right text-ink">{selected.tech}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-faint">Node</span>
                    <span className="mono text-right text-muted">{selected.id}</span>
                  </div>
                </div>
                {selected.tags?.length ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {selected.tags.map((tag) => (
                      <span key={tag} className="rounded border border-line px-1.5 py-0.5 text-[10px] text-faint">{tag}</span>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center">
                <div className="text-xs font-medium text-muted">Select a component</div>
                <p className="mt-1 max-w-[220px] text-2xs leading-relaxed text-faint">
                  Click any node to inspect its implementation status, technology and semantics.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <div className="rounded-lg border border-success/20 bg-success/[0.03] px-3.5 py-2.5">
            <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-success">Implemented</div>
            <p className="mt-1 text-2xs leading-relaxed text-muted">{view.implemented}</p>
          </div>
          <div className="rounded-lg border border-line bg-white/[0.015] px-3.5 py-2.5">
            <div className="text-2xs font-semibold uppercase tracking-[0.08em] text-faint">Not implemented / next</div>
            <p className="mt-1 text-2xs leading-relaxed text-muted">{view.planned ?? 'No additional scope claimed for this view.'}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3">
          {Object.entries(palette).map(([status, entry]) => (
            <span key={status} className="flex items-center gap-1.5 text-[10px] text-faint">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: entry.dot }} />
              {statusSummary[status as NodeStatus]}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function DiagramNode({ node, selected, onSelect }: { node: ArchitectureNode; selected: boolean; onSelect: () => void }) {
  const entry = palette[node.status];
  const label = node.label.length > 24 ? `${node.label.slice(0, 23)}…` : node.label;
  const sublabel = node.sublabel ? (node.sublabel.length > 26 ? `${node.sublabel.slice(0, 25)}…` : node.sublabel) : '';
  return (
    <g
      data-node="true"
      role="button"
      tabIndex={0}
      aria-label={`${node.label} (${entry.label})`}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect();
        }
      }}
      className="diagram-node"
    >
      <rect
        x={node.x}
        y={node.y}
        width={NODE_WIDTH}
        height={NODE_HEIGHT}
        rx={9}
        fill={selected ? '#17142a' : entry.fill}
        stroke={selected ? '#814ac8' : entry.stroke}
        strokeWidth={selected ? 2 : 1.2}
      />
      <circle cx={node.x + 13} cy={node.y + 15} r={3} fill={entry.dot} />
      <text x={node.x + 22} y={node.y + 18.5} fill="#f1f1f6" fontSize={11.5} fontWeight={600} fontFamily="system-ui, sans-serif">
        {label}
      </text>
      {sublabel ? (
        <text x={node.x + 22} y={node.y + 33} fill="#8f8fa5" fontSize={9} fontFamily="system-ui, sans-serif">
          {sublabel}
        </text>
      ) : null}
      <text x={node.x + 13} y={node.y + 51} fill="#6e6e83" fontSize={8} fontFamily="ui-monospace, monospace">
        {shortHex(node.tech, 24, 0)}
      </text>
    </g>
  );
}

function DiagramEdge({ edge, view }: { edge: ArchitectureEdge; view: ArchitectureView }) {
  const from = view.nodes.find((node) => node.id === edge.from);
  const to = view.nodes.find((node) => node.id === edge.to);
  if (!from || !to) return null;
  const { start, end, mid } = shorten(from, to);
  const color = edge.dashed ? '#33334a' : '#46465f';
  const label = edge.label;
  return (
    <g>
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke={color}
        strokeWidth={1.2}
        strokeDasharray={edge.dashed ? '4 4' : undefined}
        markerEnd="url(#arrow)"
      />
      {label ? (
        <text
          x={mid.x}
          y={mid.y - 5}
          fill="#7b7b92"
          fontSize={8}
          textAnchor="middle"
          fontFamily="system-ui, sans-serif"
          stroke="#0a0a11"
          strokeWidth={3.5}
          paintOrder="stroke"
        >
          {label}
        </text>
      ) : null}
    </g>
  );
}
