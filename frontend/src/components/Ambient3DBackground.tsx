import React, { useEffect, useRef } from 'react';
import { useAppContext } from '../hooks/useAppContext';

interface StarNode {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  hue: 'cyan' | 'violet';
}

export const Ambient3DBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useAppContext();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let pointerX = 0;
    let pointerY = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const nodes: StarNode[] = Array.from({ length: 58 }, (_, idx) => ({
      x: (Math.random() - 0.5) * 900,
      y: (Math.random() - 0.5) * 650,
      z: Math.random() * 600 + 120,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.18,
      vz: (Math.random() - 0.5) * 0.28,
      hue: idx % 2 === 0 ? 'cyan' : 'violet',
    }));

    const onPointerMove = (e: PointerEvent) => {
      pointerX = ((e.clientX / Math.max(width, 1)) - 0.5) * 2;
      pointerY = ((e.clientY / Math.max(height, 1)) - 0.5) * 2;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let angle = 0;
    const fov = 460;

    const render = () => {
      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);
        angle += 0.0014;
        const rotY = angle + pointerX * 0.16;
        const rotX = pointerY * 0.11;
        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);
        const cosX = Math.cos(rotX);
        const sinX = Math.sin(rotX);

        const projected: Array<{ sx: number; sy: number; scale: number; hue: 'cyan' | 'violet' }> = [];

        for (const n of nodes) {
          n.x += n.vx;
          n.y += n.vy;
          n.z += n.vz;
          if (n.x > 480 || n.x < -480) n.vx *= -1;
          if (n.y > 360 || n.y < -360) n.vy *= -1;
          if (n.z > 760 || n.z < 90) n.vz *= -1;

          // 3D rotation around Y then X
          const rx = n.x * cosY - (n.z - 400) * sinY;
          const rz1 = n.x * sinY + (n.z - 400) * cosY + 400;
          const ry = n.y * cosX - (rz1 - 400) * sinX;
          const rz = n.y * sinX + (rz1 - 400) * cosX + 400;

          if (rz <= 40) continue;
          const scale = fov / (fov + rz);
          const sx = width * 0.5 + rx * scale;
          const sy = height * 0.5 + ry * scale;
          projected.push({ sx, sy, scale, hue: n.hue });
        }

        const isDark = theme === 'dark';
        const lineAlphaBase = isDark ? 0.15 : 0.08;

        for (let i = 0; i < projected.length; i++) {
          const a = projected[i];
          for (let j = i + 1; j < projected.length; j++) {
            const b = projected[j];
            const dx = a.sx - b.sx;
            const dy = a.sy - b.sy;
            const distSq = dx * dx + dy * dy;
            if (distSq < 15500) {
              const alpha = (1 - Math.sqrt(distSq) / 124) * lineAlphaBase;
              ctx.strokeStyle =
                a.hue === 'cyan'
                  ? `rgba(56, 189, 248, ${alpha.toFixed(3)})`
                  : `rgba(139, 92, 246, ${alpha.toFixed(3)})`;
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(a.sx, a.sy);
              ctx.lineTo(b.sx, b.sy);
              ctx.stroke();
            }
          }
        }

        for (const p of projected) {
          const r = Math.max(1.1, p.scale * 3.1);
          const alpha = isDark ? Math.min(0.7, p.scale * 0.95) : Math.min(0.35, p.scale * 0.55);
          ctx.fillStyle =
            p.hue === 'cyan'
              ? `rgba(34, 211, 238, ${alpha.toFixed(3)})`
              : `rgba(167, 139, 250, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-85"
    />
  );
};
