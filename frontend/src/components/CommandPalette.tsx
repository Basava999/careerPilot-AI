import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Download, Play, Search, UserCheck } from 'lucide-react';
import { useAppContext } from '../hooks/useAppContext';
import { api } from '../services/api';
import { NAV_ITEMS } from './Sidebar';

export const CommandPalette: React.FC = () => {
  const {
    commandOpen,
    setCommandOpen,
    setActivePage,
    loadDemoStudent,
    runFullDemo,
    toggleTheme,
    pushToast,
  } = useAppContext();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!commandOpen) setQuery('');
  }, [commandOpen]);

  const actions = useMemo(() => {
    const navActions = NAV_ITEMS.map((item) => ({
      id: `nav-${item.id}`,
      group: 'Navigate',
      label: `Go to ${item.label}`,
      icon: item.icon,
      run: () => setActivePage(item.id),
    }));

    const quick = [
      {
        id: 'act-demo',
        group: 'Actions',
        label: 'Load Demo Student (Arun)',
        icon: UserCheck,
        run: () => void loadDemoStudent(),
      },
      {
        id: 'act-pipeline',
        group: 'Actions',
        label: 'Run Full Multi-Agent Demo (Live SSE)',
        icon: Play,
        run: () => void runFullDemo(),
      },
      {
        id: 'act-pdf',
        group: 'Actions',
        label: 'Export Career Report as PDF',
        icon: Download,
        run: () => {
          void api.downloadReportPdf().catch((err) =>
            pushToast({
              type: 'error',
              title: 'Export Failed',
              description: err instanceof Error ? err.message : 'Load a profile first.',
            }),
          );
        },
      },
      {
        id: 'act-theme',
        group: 'Preferences',
        label: 'Toggle Dark / Light Mode',
        icon: ArrowRight,
        run: () => toggleTheme(),
      },
    ];

    const all = [...quick, ...navActions];
    if (!query.trim()) return all;
    const q = query.toLowerCase();
    return all.filter(
      (a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q),
    );
  }, [loadDemoStudent, pushToast, query, runFullDemo, setActivePage, toggleTheme]);

  if (!commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-24 backdrop-blur-sm"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="glass-card w-full max-w-lg overflow-hidden shadow-2xl border-white/15"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200/80 px-4 py-3 dark:border-white/10">
          <Search className="h-4 w-4 text-cyan-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a page or action (e.g. Roadmap, Demo, PDF)..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 outline-none dark:text-white"
          />
          <button
            onClick={() => setCommandOpen(false)}
            className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:border-white/15 dark:text-slate-400"
          >
            ESC
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto p-2">
          {actions.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No matching commands.</p>
          ) : (
            actions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    item.run();
                    setCommandOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-slate-700 transition hover:bg-cyan-500/10 hover:text-cyan-600 dark:text-slate-200 dark:hover:text-cyan-300"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-slate-400" />
                    {item.label}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-slate-400">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
