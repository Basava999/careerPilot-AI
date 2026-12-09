import React, { useState } from 'react';
import {
  Activity,
  Bot,
  GitBranch,
  Play,
  Shield,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react';
import { LiveAgentGraph } from '../components/LiveAgentGraph';
import { StateDiffInspector } from '../components/StateDiffInspector';
import { useAppContext } from '../hooks/useAppContext';

const ROLES = [
  'All',
  'Python Developer',
  'Software Engineer',
  'Java Developer',
  'Data Analyst',
  'Machine Learning Engineer',
  'AI Engineer',
  'Backend Developer',
];

export const AgentActivityPage: React.FC = () => {
  const {
    health,
    agentStatuses,
    executionLogs,
    stateDiffs,
    activeRoute,
    activeRouteReason,
    selectedEngine,
    setSelectedEngine,
    engineUsed,
    sdkThoughts,
    sdkToolCalls,
    sdkSummary,
    isStreaming,
    runLivePipeline,
    student,
    loadDemoStudent,
  } = useAppContext();

  const [targetRole, setTargetRole] = useState(student?.preferred_role || 'All');
  const agSdk = health?.antigravity_sdk;

  const handleRun = async () => {
    await runLivePipeline(targetRole, false, selectedEngine);
  };

  return (
    <div className="space-y-6">
      {/* Control Strip */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Agent Activity & Shared-State Telemetry
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time SSE stream from Deterministic Orchestrator or Google Antigravity SDK Agent.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!student && (
            <button onClick={() => void loadDemoStudent()} className="btn-secondary text-xs">
              Load Demo Student
            </button>
          )}
          <select
            aria-label="Execution Engine"
            value={selectedEngine}
            onChange={(e) =>
              setSelectedEngine(e.target.value as 'auto' | 'deterministic' | 'antigravity')
            }
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 outline-none dark:border-white/10 dark:bg-navy-900 dark:text-white"
          >
            <option value="auto">Engine: Auto ({agSdk?.sdk_enabled && agSdk?.sdk_ready ? 'Antigravity SDK' : 'Deterministic'})</option>
            <option value="deterministic">Engine: Deterministic Orchestrator</option>
            <option value="antigravity">
              Engine: Google Antigravity SDK (v{agSdk?.sdk_version || '0.1.24'})
            </option>
          </select>
          <select
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 outline-none dark:border-white/10 dark:bg-navy-900 dark:text-white"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                Target: {r}
              </option>
            ))}
          </select>
          <button
            onClick={() => void handleRun()}
            disabled={isStreaming}
            className="btn-primary text-xs"
          >
            {isStreaming ? (
              <Sparkles className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {isStreaming ? 'Streaming Pipeline...' : 'Run Pipeline (Live SSE)'}
          </button>
        </div>
      </div>

      {/* Conditional Route Indicator */}
      {activeRoute && (
        <div className="glass-card flex flex-wrap items-center justify-between gap-3 border-violet-500/30 bg-violet-500/5 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <GitBranch className="h-4 w-4 text-violet-400" />
            <span className="font-mono text-xs font-bold text-violet-400">
              ROUTE: {activeRoute}
            </span>
            <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
              {engineUsed}
            </span>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300">{activeRouteReason}</p>
        </div>
      )}

      {/* Signature Live Agent DAG */}
      <LiveAgentGraph statuses={agentStatuses} isStreaming={isStreaming} />

      {/* Google Antigravity SDK Telemetry & Policy Sandbox */}
      <div className="glass-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Bot className="h-5 w-5 text-violet-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Google Antigravity Python SDK Runtime & Sandbox
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registers CareerPilot&apos;s 5 deterministic/prep functions as `LocalAgentConfig` tools with strict `deny(&quot;*&quot;)` policies.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-400">
              {agSdk?.sdk_installed
                ? `google-antigravity v${agSdk.sdk_version}`
                : 'SDK Not Installed'}
            </span>
            <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-cyan-400">
              Auth: {agSdk?.auth_mode || 'unconfigured'}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Wrench className="h-3.5 w-3.5 text-cyan-400" />
                Registered SDK Custom Tools ({agSdk?.registered_tools.length ?? 5})
              </p>
              <div className="space-y-1.5">
                {(agSdk?.registered_tools || []).map((t) => (
                  <div
                    key={t.name}
                    className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-1.5 text-xs dark:border-white/[0.06] dark:bg-white/[0.02]"
                  >
                    <code className="font-mono text-[11px] text-cyan-400">{t.name}()</code>
                    <span className="font-mono text-[10px] text-slate-400">
                      {t.deterministic ? 'deterministic' : 'generative'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Shield className="h-3.5 w-3.5 text-emerald-400" />
                Declarative Policies
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(agSdk?.security_policies || []).map((pol) => (
                  <code
                    key={pol}
                    className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-400"
                  >
                    {pol}
                  </code>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <div className="rounded-xl bg-[#060913] p-3.5 font-mono text-xs">
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-400">
                SDK Thoughts & Tool Call Stream
              </p>
              {sdkThoughts.length === 0 && sdkToolCalls.length === 0 ? (
                <p className="text-slate-400">
                  {activeRoute === 'antigravity_fallback_branch'
                    ? 'No GEMINI_API_KEY / Vertex credentials configured in backend/.env — cleanly fell back to deterministic orchestrator.'
                    : 'Select "Engine: Google Antigravity SDK" with configured credentials to stream live response.thoughts and response.tool_calls.'}
                </p>
              ) : (
                <div className="max-h-44 space-y-1.5 overflow-y-auto">
                  {sdkThoughts.map((th, i) => (
                    <p key={`th-${i}`} className="text-violet-300">
                      [thought] {th}
                    </p>
                  ))}
                  {sdkToolCalls.map((tc, i) => (
                    <p key={`tc-${i}`} className="text-cyan-300">
                      [tool_call] {tc.name}({JSON.stringify(tc.args)})
                    </p>
                  ))}
                  {sdkSummary && <p className="pt-1 text-emerald-300">[summary] {sdkSummary}</p>}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Chronological Execution Log */}
      <div className="glass-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Chronological Execution Log (Real Timestamps & Durations)
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-400">{executionLogs.length} events</span>
        </div>

        {executionLogs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-xs text-slate-400 dark:border-white/10">
            Click <strong>Run Pipeline (Live SSE)</strong> above to stream real agent execution logs.
          </p>
        ) : (
          <div className="max-h-72 overflow-y-auto rounded-xl bg-[#060913] p-4 font-mono text-xs space-y-2">
            {executionLogs.map((log) => {
              const timeStr = new Date(log.timestamp).toLocaleTimeString();
              const color =
                log.event_type === 'agent_failed'
                  ? 'text-rose-400'
                  : log.event_type === 'route_decision'
                    ? 'text-violet-400'
                    : log.event_type === 'agent_completed' || log.event_type === 'pipeline_completed'
                      ? 'text-emerald-400'
                      : 'text-cyan-400';

              return (
                <div key={log.id} className="flex flex-wrap items-baseline gap-2 leading-relaxed">
                  <span className="text-slate-500">[{timeStr}]</span>
                  <span className={`font-semibold ${color}`}>{log.agent_id}</span>
                  <span className="text-slate-300">{log.message}</span>
                  {log.duration_ms != null && (
                    <span className="ml-auto text-[11px] text-cyan-400">
                      ({log.duration_ms.toFixed(2)} ms)
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Shared-State Diff Inspector */}
      <StateDiffInspector diffs={stateDiffs} />
    </div>
  );
};
