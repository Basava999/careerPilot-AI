import React from 'react';
import { Sparkles } from 'lucide-react';

export const CardSkeleton: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <div className="glass-card p-5 animate-pulse space-y-3">
    <div className="h-4 w-1/3 rounded-md bg-slate-200 dark:bg-white/10" />
    {Array.from({ length: lines }).map((_, idx) => (
      <div
        key={idx}
        className="h-3 rounded-md bg-slate-200/80 dark:bg-white/[0.06]"
        style={{ width: `${88 - idx * 14}%` }}
      />
    ))}
  </div>
);

export const EmptyStateCard: React.FC<{
  title: string;
  description: string;
  primaryLabel?: string;
  onPrimary?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}> = ({ title, description, primaryLabel, onPrimary, secondaryLabel, onSecondary }) => (
  <div className="glass-card p-8 md:p-12 text-center flex flex-col items-center justify-center">
    <div className="relative mb-5">
      <div className="absolute inset-0 rounded-full bg-cyan-500/20 blur-2xl" />
      <svg
        width="88"
        height="88"
        viewBox="0 0 88 88"
        fill="none"
        className="relative"
        aria-hidden="true"
      >
        <rect
          x="10"
          y="14"
          width="68"
          height="60"
          rx="14"
          fill="url(#cpGrad)"
          fillOpacity="0.16"
          stroke="url(#cpStroke)"
          strokeWidth="1.5"
        />
        <circle cx="31" cy="37" r="7" stroke="#38BDF8" strokeWidth="2" />
        <path
          d="M23 56C23 51.5 26.6 48 31 48C35.4 48 39 51.5 39 56"
          stroke="#38BDF8"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path d="M47 34H67" stroke="#A78BFA" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M47 44H63" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
        <path d="M47 54H58" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
        <defs>
          <linearGradient id="cpGrad" x1="10" y1="14" x2="78" y2="74" gradientUnits="userSpaceOnUse">
            <stop stopColor="#3B82F6" />
            <stop offset="1" stopColor="#8B5CF6" />
          </linearGradient>
          <linearGradient id="cpStroke" x1="10" y1="14" x2="78" y2="74" gradientUnits="userSpaceOnUse">
            <stop stopColor="#38BDF8" />
            <stop offset="1" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
      </svg>
    </div>
    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
    <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">{description}</p>
    {(primaryLabel || secondaryLabel) && (
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {primaryLabel && onPrimary && (
          <button onClick={onPrimary} className="btn-primary">
            <Sparkles className="h-4 w-4" />
            {primaryLabel}
          </button>
        )}
        {secondaryLabel && onSecondary && (
          <button onClick={onSecondary} className="btn-secondary">
            {secondaryLabel}
          </button>
        )}
      </div>
    )}
  </div>
);
