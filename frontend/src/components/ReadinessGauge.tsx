import React from 'react';
import { useCountUp } from '../hooks/useCountUp';

export const ReadinessGauge: React.FC<{
  score: number;
  label?: string;
  sublabel?: string;
  size?: number;
}> = ({ score, label = 'Career Readiness', sublabel = 'Composite Score', size = 152 }) => {
  const animated = useCountUp(score, 700);
  const strokeWidth = 10;
  const radius = (size - strokeWidth * 2.2) / 2;
  const outerRadius = radius + 9;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, animated));
  const offset = circumference - (clamped / 100) * circumference;

  const tone =
    score >= 75 ? 'text-emerald-400' : score >= 50 ? 'text-cyan-400' : 'text-amber-400';

  const gradId = React.useId();

  return (
    <div className="flex flex-col items-center">
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 rounded-full bg-cyan-500/10 blur-xl"
        />
        <svg width={size} height={size} className="-rotate-90">
          {/* Precision outer dashed calibration ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={outerRadius}
            stroke="currentColor"
            strokeWidth={1}
            strokeDasharray="2 5"
            fill="transparent"
            className="text-cyan-500/35 dark:text-cyan-400/25"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="transparent"
            className="text-slate-200 dark:text-white/10"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={`url(#${gradId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ filter: 'drop-shadow(0 0 8px rgba(56,189,248,0.45))' }}
            className="transition-all duration-300"
          />
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#22D3EE" />
              <stop offset="50%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={`font-mono text-3xl font-extrabold tracking-tight tabular-nums ${tone}`}
          >
            {Math.round(animated)}
          </span>
          <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 dark:text-slate-400">
            / 100
          </span>
        </div>
      </div>
      <p className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
        {label}
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400">{sublabel}</p>
    </div>
  );
};
