import React, { useEffect, useRef } from 'react';
import { Cpu, Move3d } from 'lucide-react';
import { useAppContext } from '../hooks/useAppContext';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const PHI = (1 + Math.sqrt(5)) / 2;

const RAW_VERTS: Vec3[] = [
  { x: -1, y: PHI, z: 0 },
  { x: 1, y: PHI, z: 0 },
  { x: -1, y: -PHI, z: 0 },
  { x: 1, y: -PHI, z: 0 },
  { x: 0, y: -1, z: PHI },
  { x: 0, y: 1, z: PHI },
  { x: 0, y: -1, z: -PHI },
  { x: 0, y: 1, z: -PHI },
  { x: PHI, y: 0, z: -1 },
  { x: PHI, y: 0, z: 1 },
  { x: -PHI, y: 0, z: -1 },
  { x: -PHI, y: 0, z: 1 },
].map((v) => {
  const len = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / len, y: v.y / len, z: v.z / len };
});

const ICO_EDGES: Array<[number, number]> = [];
for (let i = 0; i < RAW_VERTS.length; i++) {
  for (let j = i + 1; j < RAW_VERTS.length; j++) {
    const d = Math.hypot(
      RAW_VERTS[i].x - RAW_VERTS[j].x,
      RAW_VERTS[i].y - RAW_VERTS[j].y,
      RAW_VERTS[i].z - RAW_VERTS[j].z,
    );
    if (d < 1.15) ICO_EDGES.push([i, j]);
  }
}

const AGENT_SATELLITES = [
  { label: 'Orchestrator', orbit: 0, speed: 0.9, phase: 0, color: '#22d3ee' },
  { label: 'Resume', orbit: 1, speed: 1.15, phase: 1.2, color: '#818cf8' },
  { label: 'Jobs', orbit: 1, speed: 1.15, phase: 4.3, color: '#38bdf8' },
  { label: 'Eligibility', orbit: 2, speed: 0.85, phase: 2.1, color: '#34d399' },
  { label: 'Prep', orbit: 2, speed: 0.85, phase: 5.2, color: '#c084fc' },
];

export const CareerCore3D: React.FC<{
  score?: number;
  isStreaming?: boolean;
  height?: number;
  compact?: boolean;
}> = ({ score = 75, isStreaming = false, height = 310, compact = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { theme } = useAppContext();

  const rotRef = useRef({ rx: 0.38, ry: 0.4, vx: 0.002, vy: 0.007, dragging: false, lx: 0, ly: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let w = container.clientWidth || 380;
    let h = height;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = container.clientWidth || 380;
      h = height;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(container);

    let tick = 0;

    const rotateVec = (v: Vec3, rx: number, ry: number): Vec3 => {
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = v.x * cosY - v.z * sinY;
      const z1 = v.x * sinY + v.z * cosY;

      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = v.y * cosX - z1 * sinX;
      const z2 = v.y * sinX + z1 * cosX;
      return { x: x1, y: y2, z: z2 };
    };

    const project = (v: Vec3, radius: number) => {
      const fov = 420;
      const zWorld = v.z * radius + 240;
      const scale = fov / (fov + zWorld);
      return {
        x: w * 0.5 + v.x * radius * scale,
        y: h * 0.5 + v.y * radius * scale,
        z: v.z,
        scale,
      };
    };

    const draw = () => {
      if (!document.hidden) {
        const state = rotRef.current;
        if (!state.dragging) {
          state.ry += isStreaming ? 0.022 : state.vy;
          state.rx += state.vx;
          state.vx *= 0.96;
          state.vy = state.vy * 0.96 + 0.006 * 0.04;
        }
        tick += isStreaming ? 0.045 : 0.018;

        ctx.clearRect(0, 0, w, h);
        const baseR = Math.min(w, h) * (compact ? 0.34 : 0.36);

        // Central plasma aura
        const pulse = 1 + Math.sin(tick * 2) * (isStreaming ? 0.14 : 0.06);
        const aura = ctx.createRadialGradient(
          w * 0.5,
          h * 0.5,
          4,
          w * 0.5,
          h * 0.5,
          baseR * 1.45 * pulse,
        );
        aura.addColorStop(0, isStreaming ? 'rgba(34, 211, 238, 0.34)' : 'rgba(56, 189, 248, 0.22)');
        aura.addColorStop(0.5, 'rgba(99, 102, 241, 0.12)');
        aura.addColorStop(1, 'rgba(10, 15, 30, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, baseR * 1.45 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Draw 3 tilted 3D gyroscopic orbital rings
        const ringTilts = [
          { tiltX: 0.42, tiltZ: 0.22, color: 'rgba(34, 211, 238, 0.42)', scale: 1.38 },
          { tiltX: -0.68, tiltZ: 0.55, color: 'rgba(99, 102, 241, 0.38)', scale: 1.24 },
          { tiltX: 1.05, tiltZ: -0.42, color: 'rgba(168, 85, 247, 0.38)', scale: 1.52 },
        ];

        const ringPoint = (theta: number, tiltX: number, tiltZ: number): Vec3 => {
          const px = Math.cos(theta);
          const py = Math.sin(theta);
          // Tilt around X then Z
          const y1 = py * Math.cos(tiltX);
          const z1 = py * Math.sin(tiltX);
          const x2 = px * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
          const y2 = px * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);
          return rotateVec({ x: x2, y: y2, z: z1 }, state.rx * 0.55, state.ry * 0.55);
        };

        ringTilts.forEach((ring) => {
          ctx.beginPath();
          const steps = 64;
          for (let i = 0; i <= steps; i++) {
            const th = (i / steps) * Math.PI * 2;
            const pt = project(ringPoint(th, ring.tiltX, ring.tiltZ), baseR * ring.scale);
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        });

        // Draw inner faceted icosahedron wireframe
        const projVerts = RAW_VERTS.map((v) =>
          project(rotateVec(v, state.rx, state.ry), baseR * 0.85 * pulse),
        );

        for (const [i, j] of ICO_EDGES) {
          const a = projVerts[i];
          const b = projVerts[j];
          const depth = (a.z + b.z) * 0.5;
          const alpha = Math.max(0.14, Math.min(0.85, 0.48 + depth * 0.36));
          ctx.strokeStyle =
            depth > 0
              ? `rgba(56, 189, 248, ${alpha.toFixed(2)})`
              : `rgba(139, 92, 246, ${(alpha * 0.65).toFixed(2)})`;
          ctx.lineWidth = depth > 0 ? 1.5 : 0.9;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }

        for (const v of projVerts) {
          ctx.fillStyle = v.z > 0 ? '#67e8f9' : '#818cf8';
          ctx.beginPath();
          ctx.arc(v.x, v.y, v.z > 0 ? 2.6 : 1.7, 0, Math.PI * 2);
          ctx.fill();
        }

        // Orbiting 5 agent satellites
        const isDark = theme === 'dark';
        AGENT_SATELLITES.forEach((sat) => {
          const ring = ringTilts[sat.orbit];
          const theta = tick * sat.speed + sat.phase;
          const p3 = ringPoint(theta, ring.tiltX, ring.tiltZ);
          const p2 = project(p3, baseR * ring.scale);

          // Glowing satellite halo
          ctx.fillStyle = sat.color;
          ctx.beginPath();
          ctx.arc(p2.x, p2.y, p3.z > 0 ? 4.4 : 3.2, 0, Math.PI * 2);
          ctx.fill();

          if (!compact && p3.z > -0.35) {
            ctx.font = '600 10px "JetBrains Mono", monospace';
            ctx.fillStyle = isDark ? 'rgba(226, 232, 240, 0.88)' : 'rgba(15, 23, 42, 0.88)';
            ctx.fillText(sat.label, p2.x + 8, p2.y + 3);
          }
        });
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [compact, height, isStreaming, theme]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    rotRef.current.dragging = true;
    rotRef.current.lx = e.clientX;
    rotRef.current.ly = e.clientY;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!rotRef.current.dragging) return;
    const dx = e.clientX - rotRef.current.lx;
    const dy = e.clientY - rotRef.current.ly;
    rotRef.current.ry += dx * 0.01;
    rotRef.current.rx += dy * 0.01;
    rotRef.current.vy = dx * 0.0025;
    rotRef.current.vx = dy * 0.0025;
    rotRef.current.lx = e.clientX;
    rotRef.current.ly = e.clientY;
  };

  const stopDrag = () => {
    rotRef.current.dragging = false;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stopDrag}
      onPointerLeave={stopDrag}
      style={{ height }}
      className="relative w-full cursor-grab select-none overflow-hidden rounded-2xl border border-cyan-500/20 bg-gradient-to-b from-slate-900/5 via-cyan-500/[0.03] to-violet-500/[0.06] active:cursor-grabbing dark:border-white/[0.08] dark:bg-gradient-to-b dark:from-[#070d1f]/90 dark:via-[#0b132b]/80 dark:to-[#070a18]/95"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-slate-900/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-300 backdrop-blur-md">
        <Cpu className={`h-3 w-3 ${isStreaming ? 'animate-spin' : ''}`} />
        <span>{isStreaming ? 'ORCHESTRATING LIVE' : '3D NEURAL CORE'}</span>
      </div>

      <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1 rounded-full border border-white/10 bg-slate-900/65 px-2.5 py-1 font-mono text-[10px] text-slate-300 backdrop-blur-md">
        <Move3d className="h-3 w-3 text-violet-400" />
        <span>Drag to Orbit</span>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between font-mono text-[10px] text-slate-400">
        <span>5 AGENTS SYNCED</span>
        <span className="text-cyan-400 font-semibold">READINESS INDEX {score}%</span>
      </div>
    </div>
  );
};
