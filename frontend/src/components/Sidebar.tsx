import React from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  Briefcase,
  CheckCircle2,
  Compass,
  FileText,
  Layers,
  LayoutDashboard,
  Map,
  MessageSquareCode,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { useAppContext } from '../hooks/useAppContext';
import type { PageId } from '../types';

export const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'resume', label: 'Resume Analysis', icon: FileText },
  { id: 'jobs', label: 'Find Jobs', icon: Briefcase },
  { id: 'eligibility', label: 'Eligibility Checker', icon: CheckCircle2 },
  { id: 'skill-gap', label: 'Skill Gap Analysis', icon: Layers },
  { id: 'roadmap', label: 'Career Roadmap', icon: Map },
  { id: 'interview', label: 'Interview Prep', icon: MessageSquareCode },
  { id: 'agents', label: 'Agent Activity', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<{
  mobileOpen: boolean;
  onCloseMobile: () => void;
}> = ({ mobileOpen, onCloseMobile }) => {
  const { activePage, setActivePage, isStreaming, student } = useAppContext();

  const selectPage = (id: PageId) => {
    setActivePage(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200/80 bg-white/90 backdrop-blur-2xl transition-transform duration-200 dark:border-white/[0.08] dark:bg-[#060916]/90 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200/70 px-5 dark:border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-blue-600 to-violet-600 shadow-glow">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-0.5 rounded-xl bg-gradient-to-tr from-cyan-400/40 via-transparent to-violet-500/40 blur-sm"
              />
              <Compass className="relative h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                  CareerPilot
                </span>
                <span className="rounded-md border border-cyan-500/30 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-600 dark:text-cyan-300">
                  AI
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Multi-Agent Career OS
              </p>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => selectPage(item.id)}
                className={`group relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? 'text-blue-700 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl border border-cyan-500/35 bg-gradient-to-r from-cyan-500/15 via-blue-600/15 to-violet-600/15 shadow-glow"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 transition-colors ${
                      active
                        ? 'text-cyan-500 dark:text-cyan-300'
                        : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200'
                    }`}
                  />
                  {item.label}
                </span>
                {item.id === 'agents' && isStreaming && (
                  <span className="relative z-10 flex h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200/70 p-3.5 dark:border-white/[0.08]">
          <div className="rounded-xl border border-slate-200/80 bg-gradient-to-br from-slate-50/90 to-white/80 p-3 dark:border-white/[0.09] dark:from-white/[0.05] dark:to-white/[0.02]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active Candidate
              </span>
              {student?.is_demo && (
                <span className="rounded border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] text-violet-600 dark:text-violet-300">
                  DEMO
                </span>
              )}
            </div>
            {student ? (
              <div className="mt-1.5">
                <p className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                  {student.name || 'Unnamed Student'}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {student.branch || 'Branch unknown'} •{' '}
                  {student.cgpa != null ? `CGPA ${student.cgpa}` : 'CGPA N/A'}
                </p>
              </div>
            ) : (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                Upload PDF or load Demo Student
              </p>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
