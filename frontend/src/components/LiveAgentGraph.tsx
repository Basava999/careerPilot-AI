import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BrainCircuit,
  Briefcase,
  CheckCircle2,
  Cpu,
  FileSearch,
  GraduationCap,
  Move3d,
  SkipForward,
  XCircle,
} from 'lucide-react';
import { useAppContext } from '../hooks/useAppContext';
import type { AgentStatusRecord } from '../types';
import { TiltCard3D } from './TiltCard3D';

const NODE_META: Record<
  string,
  {
    short: string;
    role: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  orchestrator: { short: 'Orchestrator', role: 'Central Router & State', icon: Cpu },
  resume_agent: { short: 'Resume Agent', role: 'PyMuPDF + Parser', icon: FileSearch },
  job_agent: { short: 'Job Research', role: 'Role Filter (20 Jobs)', icon: Briefcase },
  eligibility_agent: { short: 'Eligibility Agent', role: 'Deterministic Rules', icon: CheckCircle2 },
  preparation_agent: { short: 'Prep Agent', role: 'Roadmap & Interview', icon: GraduationCap },
};

const ORDER = [
  'orchestrator',
  'resume_agent',
  'job_agent',
  'eligibility_agent',
  'preparation_agent',
];

const NeuralPipeline3DCanvas: React.FC<{
  nodes: AgentStatusRecord[];
  selectedId: string;
  onSelect: (id: string) => void;
  isStreaming: boolean;
}> = ({ nodes, selectedId, onSelect, isStreaming }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const { theme } = useAppContext();
  const tiltRef = useRef({ rx: 0.22, ry: 0.0, targetRx: 0.22, targetRy: 0.0 });
  const hitRegionsRef = useRef<Array<{ id: string; x: number; y: number; r: number }>>([]);
  const liveRef = useRef({ nodes, selectedId, isStreaming, theme });
  liveRef.current = { nodes, selectedId, isStreaming, theme };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let w = wrap.clientWidth || 720;
    const h = 210;

    const resize = () => {
      const nextW = wrap.clientWidth || 720;
      if (nextW <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = nextW;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    // 3D arc coordinates for the 5 agents (Orchestrator hub elevated at center-back)
    const anchors3D = [
      { id: 'orchestrator', x: 0, y: -44, z: -55 },
      { id: 'resume_agent', x: -245, y: 24, z: 25 },
      { id: 'job_agent', x: -85, y: 36, z: 50 },
      { id: 'eligibility_agent', x: 85, y: 36, z: 50 },
      { id: 'preparation_agent', x: 245, y: 24, z: 25 },
    ];

    let tick = 0;

    const project = (p: { x: number; y: number; z: number }, rx: number, ry: number) => {
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = p.x * cosY - p.z * sinY;
      const z1 = p.x * sinY + p.z * cosY;

      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = p.y * cosX - z1 * sinX;
      const z2 = p.y * sinX + z1 * cosX;

      const fov = 560;
      const scale = fov / (fov + z2 + 120);
      const spread = Math.min(1.18, Math.max(0.65, w / 700));
      return {
        sx: w * 0.5 + x1 * spread * scale,
        sy: h * 0.5 + y2 * scale,
        scale,
      };
    };

    const draw = () => {
      if (!document.hidden) {
        const {
          nodes: curNodes,
          selectedId: curSelected,
          isStreaming: curStreaming,
          theme: curTheme,
        } = liveRef.current;

        tick += curStreaming ? 0.05 : 0.02;
        const tr = tiltRef.current;
        tr.rx += (tr.targetRx - tr.rx) * 0.09;
        tr.ry += (tr.targetRy - tr.ry) * 0.09;

        ctx.clearRect(0, 0, w, h);

        // Perspective floor grid lines
        const isDark = curTheme === 'dark';
        ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(59, 130, 246, 0.14)';
        ctx.lineWidth = 1;
        for (let gx = -360; gx <= 360; gx += 60) {
          const pA = project({ x: gx, y: 74, z: -120 }, tr.rx, tr.ry);
          const pB = project({ x: gx, y: 74, z: 120 }, tr.rx, tr.ry);
          ctx.beginPath();
          ctx.moveTo(pA.sx, pA.sy);
          ctx.lineTo(pB.sx, pB.sy);
          ctx.stroke();
        }
        for (let gz = -120; gz <= 120; gz += 60) {
          const pL = project({ x: -360, y: 74, z: gz }, tr.rx, tr.ry);
          const pR = project({ x: 360, y: 74, z: gz }, tr.rx, tr.ry);
          ctx.beginPath();
          ctx.moveTo(pL.sx, pL.sy);
          ctx.lineTo(pR.sx, pR.sy);
          ctx.stroke();
        }

        const projected = anchors3D.map((a) => {
          const pos = project(a, tr.rx, tr.ry);
          const node = curNodes.find((n) => n.agent_id === a.id);
          return { ...pos, id: a.id, node };
        });

        hitRegionsRef.current = projected.map((p) => ({ id: p.id, x: p.sx, y: p.sy, r: 30 }));

        const edges: Array<[number, number]> = [
          [0, 1],
          [0, 2],
          [0, 3],
          [0, 4],
          [1, 2],
          [2, 3],
          [3, 4],
        ];

        edges.forEach(([i, j], edgeIdx) => {
          const a = projected[i];
          const b = projected[j];
          const active =
            a.node?.status === 'completed' ||
            b.node?.status === 'running' ||
            b.node?.status === 'completed';

          const grad = ctx.createLinearGradient(a.sx, a.sy, b.sx, b.sy);
          grad.addColorStop(0, active ? 'rgba(34, 211, 238, 0.85)' : 'rgba(148, 163, 184, 0.3)');
          grad.addColorStop(1, active ? 'rgba(139, 92, 246, 0.85)' : 'rgba(148, 163, 184, 0.24)');

          ctx.strokeStyle = grad;
          ctx.lineWidth = active ? 2.2 : 1.2;
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();

          if (active || curStreaming) {
            const t = (tick * 0.55 + edgeIdx * 0.21) % 1;
            const px = a.sx + (b.sx - a.sx) * t;
            const py = a.sy + (b.sy - a.sy) * t;
            ctx.fillStyle = '#67e8f9';
            ctx.beginPath();
            ctx.arc(px, py, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        // Draw 3D Agent Nodes
        projected.forEach((p) => {
          const st = p.node?.status ?? 'waiting';
          const isSel = p.id === curSelected;
          const baseColor =
            st === 'completed'
              ? '#10b981'
              : st === 'running'
                ? '#22d3ee'
                : st === 'failed'
                  ? '#f43f5e'
                  : st === 'skipped'
                    ? '#f59e0b'
                    : '#6366f1';

          if (st === 'running' || isSel) {
            const pulseR = 26 + Math.sin(tick * 3.5) * 4;
            ctx.strokeStyle =
              st === 'running' ? 'rgba(34, 211, 238, 0.65)' : 'rgba(168, 85, 247, 0.65)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(p.sx, p.sy, pulseR * p.scale, 0, Math.PI * 2);
            ctx.stroke();
          }

          const rad = 18 * p.scale;
          const sphere = ctx.createRadialGradient(
            p.sx - rad * 0.3,
            p.sy - rad * 0.3,
            2,
            p.sx,
            p.sy,
            rad,
          );
          sphere.addColorStop(0, '#ffffff');
          sphere.addColorStop(0.38, baseColor);
          sphere.addColorStop(1, 'rgba(15, 23, 42, 0.95)');

          ctx.fillStyle = sphere;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, rad, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = '700 11px "Space Grotesk", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
          ctx.fillText(NODE_META[p.id].short, p.sx, p.sy + rad + 16);
        });
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    tiltRef.current.targetRy = nx * 0.42;
    tiltRef.current.targetRx = 0.24 - ny * 0.28;
  };

  const handleLeave = () => {
    tiltRef.current.targetRx = 0.24;
    tiltRef.current.targetRy = 0;
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    for (const reg of hitRegionsRef.current) {
      if (Math.hypot(x - reg.x, y - reg.y) <= reg.r) {
        onSelect(reg.id);
        break;
      }
    }
  };

  return (
    <div
      ref={wrapRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onClick={handleClick}
      className="relative mb-5 h-[210px] w-full cursor-pointer overflow-hidden rounded-2xl border border-cyan-500/20 bg-gradient-to-b from-slate-900/5 via-cyan-500/[0.03] to-violet-500/[0.05] dark:border-white/[0.08] dark:bg-gradient-to-b dark:from-[#060b1c]/90 dark:to-[#091128]/95"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute right-3 top-2.5 flex items-center gap-1 rounded-full border border-white/10 bg-slate-900/70 px-2.5 py-0.5 font-mono text-[10px] text-slate-300 backdrop-blur-md">
        <Move3d className="h-3 w-3 text-cyan-400" />
        <span>Interactive 3D Topology</span>
      </div>
    </div>
  );
};

export const LiveAgentGraph: React.FC<{
  statuses: AgentStatusRecord[];
  isStreaming: boolean;
}> = ({ statuses, isStreaming }) => {
  const [selectedId, setSelectedId] = useState<string>('orchestrator');

  const orderedNodes = ORDER.map(
    (id) =>
      statuses.find((s) => s.agent_id === id) ?? {
        agent_id: id,
        agent_name: NODE_META[id].short,
        status: 'waiting' as const,
        retries: 0,
        summary: 'Waiting...',
        input_payload: {},
        output_payload: {},
      },
  );

  const selected = orderedNodes.find((n) => n.agent_id === selectedId) ?? orderedNodes[0];

  const statusColors = (status: AgentStatusRecord['status']) => {
    switch (status) {
      case 'running':
        return 'border-cyan-400 bg-cyan-500/15 shadow-glow ring-2 ring-cyan-400/40';
      case 'completed':
        return 'border-emerald-400/55 bg-emerald-500/10';
      case 'failed':
        return 'border-rose-500/70 bg-rose-500/15';
      case 'skipped':
        return 'border-amber-400/50 bg-amber-500/10';
      default:
        return 'border-slate-300 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.03]';
    }
  };

  return (
    <div className="glass-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400 shadow-glow">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Live Multi-Agent Orchestration Graph
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Move cursor to tilt the 3D pipeline or click any node to inspect exact Input & Output JSON payloads.
            </p>
          </div>
        </div>
        <span className="rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-400">
          {isStreaming ? 'STREAMING SSE LIVE' : 'SHARED STATE 3D DAG'}
        </span>
      </div>

      {/* 3D Interactive Neural Topology Stage */}
      <NeuralPipeline3DCanvas
        nodes={orderedNodes}
        selectedId={selectedId}
        onSelect={setSelectedId}
        isStreaming={isStreaming}
      />

      {/* Clickable Node Cards */}
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-[760px] items-center justify-between gap-2 py-1">
          {orderedNodes.map((node, idx) => {
            const meta = NODE_META[node.agent_id];
            const Icon = meta.icon;
            const isSelected = selectedId === node.agent_id;
            const isRunning = node.status === 'running';
            const edgeActive =
              node.status === 'completed' || (isStreaming && node.status === 'running');

            return (
              <React.Fragment key={node.agent_id}>
                <TiltCard3D intensity={7} className="w-36 shrink-0">
                  <motion.button
                    type="button"
                    onClick={() => setSelectedId(node.agent_id)}
                    animate={isRunning ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                    transition={isRunning ? { repeat: Infinity, duration: 1.2 } : { duration: 0.2 }}
                    className={`relative flex w-full flex-col items-start rounded-2xl border p-3.5 text-left transition-all ${statusColors(
                      node.status,
                    )} ${isSelected ? 'ring-2 ring-violet-400/80 shadow-glow-violet' : ''}`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/10 dark:bg-white/10">
                        <Icon className="h-4 w-4 text-cyan-400" />
                      </div>
                      {node.status === 'completed' && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      )}
                      {node.status === 'failed' && <XCircle className="h-4 w-4 text-rose-400" />}
                      {node.status === 'skipped' && (
                        <SkipForward className="h-4 w-4 text-amber-400" />
                      )}
                      {node.status === 'running' && (
                        <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 animate-ping" />
                      )}
                    </div>
                    <p className="mt-2.5 font-display text-xs font-bold text-slate-900 dark:text-white">
                      {meta.short}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{meta.role}</p>
                    <div className="mt-2 flex w-full items-center justify-between font-mono text-[10px]">
                      <span className="uppercase text-slate-400">{node.status}</span>
                      {node.duration_ms != null && (
                        <span className="text-cyan-400">{node.duration_ms.toFixed(1)}ms</span>
                      )}
                    </div>
                  </motion.button>
                </TiltCard3D>

                {idx < orderedNodes.length - 1 && (
                  <div className="flex flex-1 items-center justify-center min-w-[24px]">
                    <svg width="38" height="16" viewBox="0 0 38 16" className="overflow-visible">
                      <line
                        x1="0"
                        y1="8"
                        x2="30"
                        y2="8"
                        stroke={edgeActive ? '#38BDF8' : 'rgba(148,163,184,0.3)'}
                        strokeWidth="2"
                        strokeDasharray={edgeActive ? '5 4' : undefined}
                      >
                        {isStreaming && edgeActive && (
                          <animate
                            attributeName="stroke-dashoffset"
                            from="18"
                            to="0"
                            dur="0.8s"
                            repeatCount="indefinite"
                          />
                        )}
                      </line>
                      <polygon
                        points="30,4 38,8 30,12"
                        fill={edgeActive ? '#38BDF8' : 'rgba(148,163,184,0.4)'}
                      />
                    </svg>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Selected Node I/O Inspector */}
      <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.08] dark:bg-black/35">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/[0.08]">
          <div>
            <span className="font-mono text-xs font-semibold text-cyan-500">
              {selected.agent_id}
            </span>
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {selected.agent_name}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">{selected.summary}</p>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="rounded-md bg-white/5 px-2 py-1 text-slate-400">
              Retries: {selected.retries}
            </span>
            {selected.duration_ms != null && (
              <span className="rounded-md bg-cyan-500/15 px-2 py-1 text-cyan-400">
                {selected.duration_ms.toFixed(2)} ms
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <p className="mb-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Input State Slice
            </p>
            <pre className="max-h-48 overflow-auto rounded-lg bg-[#050814] p-3 font-mono text-[11px] text-cyan-200">
              {JSON.stringify(selected.input_payload || {}, null, 2)}
            </pre>
          </div>
          <div>
            <p className="mb-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Output State Slice
            </p>
            <pre className="max-h-48 overflow-auto rounded-lg bg-[#050814] p-3 font-mono text-[11px] text-emerald-200">
              {JSON.stringify(selected.output_payload || {}, null, 2)}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
