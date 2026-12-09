import React, { useState } from 'react';
import {
  Command,
  Download,
  Menu,
  Moon,
  Play,
  Sparkles,
  Sun,
  UserCheck,
} from 'lucide-react';
import { useAppContext } from '../hooks/useAppContext';
import { api } from '../services/api';
import { NAV_ITEMS } from './Sidebar';

export const Topbar: React.FC<{ onOpenMobileMenu: () => void }> = ({ onOpenMobileMenu }) => {
  const {
    activePage,
    health,
    theme,
    toggleTheme,
    loadDemoStudent,
    runFullDemo,
    isStreaming,
    student,
    setCommandOpen,
    pushToast,
  } = useAppContext();
  const [exporting, setExporting] = useState(false);

  const pageTitle = NAV_ITEMS.find((n) => n.id === activePage)?.label ?? 'Dashboard';
  const isGemini = health?.mode === 'gemini_ai';

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      await api.downloadReportPdf();
      pushToast({
        type: 'success',
        title: 'Career Report Exported',
        description: 'Downloaded CareerPilot_Career_Report.pdf',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Export Unavailable',
        description:
          err instanceof Error
            ? err.message
            : 'Load a student profile first before exporting.',
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/75 px-4 backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#060a17]/80 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div>
          <h1 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg">
            {pageTitle}
          </h1>
        </div>
        <span
          className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md ${
            isGemini
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
              : 'border-cyan-500/35 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
          }`}
        >
          <span className="relative flex h-2 w-2">
            <span
              className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                isGemini ? 'bg-emerald-400' : 'bg-cyan-400'
              }`}
            />
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                isGemini ? 'bg-emerald-400' : 'bg-cyan-400'
              }`}
            />
          </span>
          {isGemini ? `Gemini Mode (${health?.gemini_model})` : 'Offline Demo Mode'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setCommandOpen(true)}
          className="hidden md:inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100/80 px-3 py-1.5 text-xs text-slate-600 transition hover:border-cyan-500/40 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400"
          title="Open Command Palette (Ctrl+K)"
        >
          <Command className="h-3.5 w-3.5 text-cyan-400" />
          <span>Quick Actions</span>
          <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-white/10 dark:text-slate-300">
            Ctrl+K
          </kbd>
        </button>

        <button
          onClick={() => void loadDemoStudent()}
          className="btn-secondary text-xs sm:text-sm"
          title="Load sample student Arun (BE AI&DS, CGPA 7.65)"
        >
          <UserCheck className="h-4 w-4 text-cyan-500" />
          <span className="hidden sm:inline">Load Demo Student</span>
        </button>

        <button
          onClick={() => void runFullDemo()}
          disabled={isStreaming}
          className="btn-primary text-xs sm:text-sm"
          title="Load Arun and stream all 5 agents live"
        >
          {isStreaming ? (
            <Sparkles className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          <span className="hidden md:inline">
            {isStreaming ? 'Running Agents...' : 'Run Full Demo'}
          </span>
        </button>

        {student && (
          <button
            onClick={() => void handleExportPdf()}
            disabled={exporting}
            className="btn-secondary hidden xl:inline-flex text-xs"
            title="Download Career Report PDF"
          >
            <Download className="h-4 w-4 text-violet-400" />
            <span>{exporting ? 'Exporting...' : 'Export PDF'}</span>
          </button>
        )}

        <button
          onClick={toggleTheme}
          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-cyan-500/40 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10"
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-300" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </div>
    </header>
  );
};
