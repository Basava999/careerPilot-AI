import React, { useState } from 'react';
import {
  Bot,
  Cpu,
  Download,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useAppContext } from '../hooks/useAppContext';
import { api } from '../services/api';

export const SettingsPage: React.FC = () => {
  const { health, student, loadDemoStudent, resetDemo, refreshAll, pushToast } = useAppContext();
  const [resetting, setResetting] = useState(false);

  const isGemini = health?.mode === 'gemini_ai';
  const agSdk = health?.antigravity_sdk;

  const handleReset = async () => {
    setResetting(true);
    try {
      await resetDemo();
    } finally {
      setResetting(false);
    }
  };

  const handleExport = async () => {
    try {
      await api.downloadReportPdf();
      pushToast({
        type: 'success',
        title: 'PDF Exported',
        description: 'Saved CareerPilot_Career_Report.pdf',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Export Failed',
        description: err instanceof Error ? err.message : 'Load a profile first.',
      });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Mode Status */}
      <div className="glass-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                AI Engine & Execution Mode
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                CareerPilot AI operates 100% offline with deterministic Python rules, or enhances resume & roadmap synthesis with Google Gemini when configured in <code className="font-mono">backend/.env</code>.
              </p>
            </div>
          </div>

          <span
            className={`rounded-full border px-3 py-1 font-mono text-xs font-bold ${
              isGemini
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400'
            }`}
          >
            {isGemini ? `GEMINI AI ACTIVE (${health?.gemini_model})` : 'OFFLINE DEMO MODE'}
          </span>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.08] dark:bg-black/25">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
            <KeyRound className="h-4 w-4 text-violet-400" />
            How to Enable Optional Google Gemini Mode (Backend-Only Security)
          </div>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs text-slate-600 dark:text-slate-400">
            <li>
              Copy <code className="font-mono text-cyan-400">backend/.env.example</code> to{' '}
              <code className="font-mono text-cyan-400">backend/.env</code>.
            </li>
            <li>
              Set <code className="font-mono text-cyan-400">GEMINI_API_KEY=your_key</code> and{' '}
              <code className="font-mono text-cyan-400">GEMINI_MODEL=gemini-2.5-flash</code>.
            </li>
            <li>
              Restart the FastAPI backend. Keys never leave the Python backend and never appear in frontend bundles.
            </li>
          </ol>
        </div>
      </div>

      {/* Google Antigravity Python SDK */}
      <div className="glass-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Google Antigravity Python SDK (`google-antigravity`)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Runs CareerPilot&apos;s 5 specialized Python tools inside `Agent(LocalAgentConfig(...))` with declarative `deny(&quot;*&quot;)` sandboxing and live `thoughts` / `tool_calls` streaming.
              </p>
            </div>
          </div>

          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-bold text-emerald-400">
            {agSdk?.sdk_installed ? `INSTALLED v${agSdk.sdk_version}` : 'NOT INSTALLED'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 font-mono text-xs">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/[0.06] dark:bg-white/[0.02]">
            <p className="text-[10px] uppercase text-slate-400">Auth Mode</p>
            <p className="mt-1 font-bold text-cyan-400">{agSdk?.auth_mode || 'unconfigured'}</p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/[0.06] dark:bg-white/[0.02]">
            <p className="text-[10px] uppercase text-slate-400">Registered Tools</p>
            <p className="mt-1 font-bold text-slate-900 dark:text-white">
              {agSdk?.registered_tools.length ?? 5} CareerPilot Tools
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/[0.06] dark:bg-white/[0.02]">
            <p className="text-[10px] uppercase text-slate-400">Auto Default</p>
            <p className="mt-1 font-bold text-violet-400">
              {agSdk?.sdk_enabled ? 'USE_ANTIGRAVITY_SDK=true' : 'USE_ANTIGRAVITY_SDK=false'}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs text-slate-600 dark:border-white/[0.08] dark:bg-black/25 dark:text-slate-400">
          <p className="font-bold text-slate-800 dark:text-slate-200">
            Enable Antigravity SDK Default in `backend/.env`:
          </p>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-cyan-200">
{`USE_ANTIGRAVITY_SDK=true
GEMINI_API_KEY=your_key_here
# Optional Vertex AI Express or ADC:
USE_VERTEX_AI=false
GOOGLE_CLOUD_PROJECT=
GOOGLE_CLOUD_LOCATION=us-central1`}
          </pre>
        </div>
      </div>

      {/* Data & Demo Controls */}
      <div className="glass-card p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Database, Demo Data & Report Export
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          SQLite persists profiles, analyses, roadmaps, task progress, interview sessions, and agent logs locally. Seeded fictional jobs: <span className="font-mono font-bold">{health?.jobs_seeded ?? 20}</span>.
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button onClick={() => void loadDemoStudent()} className="btn-primary text-xs">
            <UserCheck className="h-4 w-4" />
            Load Demo Student (Arun)
          </button>
          <button
            onClick={() => void handleExport()}
            disabled={!student}
            className="btn-secondary text-xs"
          >
            <Download className="h-4 w-4 text-violet-400" />
            Download Career Report PDF
          </button>
          <button onClick={() => void refreshAll()} className="btn-secondary text-xs">
            <RefreshCw className="h-4 w-4" />
            Refresh Backend State
          </button>
          <button
            onClick={() => void handleReset()}
            disabled={resetting}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/20"
          >
            <Trash2 className="h-4 w-4" />
            {resetting ? 'Resetting...' : 'Reset Demo Data'}
          </button>
        </div>
      </div>
    </div>
  );
};
