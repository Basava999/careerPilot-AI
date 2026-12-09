import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, streamCareerPipeline } from '../services/api';
import type {
  AgentStatusRecord,
  CareerAnalyzeResponse,
  DashboardStats,
  ExecutionLogEntry,
  HealthResponse,
  PageId,
  ResumeStrength,
  SdkToolCallEvent,
  StateDiffEntry,
  StudentProfile,
  ToastMessage,
} from '../types';

const DEFAULT_AGENT_NODES: AgentStatusRecord[] = [
  {
    agent_id: 'orchestrator',
    agent_name: 'Orchestrator Agent',
    status: 'waiting',
    retries: 0,
    summary: 'Ready to coordinate multi-agent pipeline.',
    input_payload: {},
    output_payload: {},
  },
  {
    agent_id: 'resume_agent',
    agent_name: 'Resume Analysis Agent',
    status: 'waiting',
    retries: 0,
    summary: 'Waiting for resume or student profile.',
    input_payload: {},
    output_payload: {},
  },
  {
    agent_id: 'job_agent',
    agent_name: 'Job Research Agent',
    status: 'waiting',
    retries: 0,
    summary: 'Waiting for target role parameters.',
    input_payload: {},
    output_payload: {},
  },
  {
    agent_id: 'eligibility_agent',
    agent_name: 'Eligibility & Skill Matching Agent',
    status: 'waiting',
    retries: 0,
    summary: 'Waiting for student profile and job list.',
    input_payload: {},
    output_payload: {},
  },
  {
    agent_id: 'preparation_agent',
    agent_name: 'Career Preparation Agent',
    status: 'waiting',
    retries: 0,
    summary: 'Waiting for eligibility and skill gap output.',
    input_payload: {},
    output_payload: {},
  },
];

interface AppContextValue {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  health: HealthResponse | null;
  stats: DashboardStats | null;
  student: StudentProfile | null;
  resumeStrength: ResumeStrength | null;
  latestAnalysis: CareerAnalyzeResponse | null;
  agentStatuses: AgentStatusRecord[];
  executionLogs: ExecutionLogEntry[];
  stateDiffs: StateDiffEntry[];
  activeRoute: string | null;
  activeRouteReason: string | null;
  selectedEngine: 'auto' | 'deterministic' | 'antigravity';
  setSelectedEngine: (engine: 'auto' | 'deterministic' | 'antigravity') => void;
  engineUsed: string;
  sdkThoughts: string[];
  sdkToolCalls: SdkToolCallEvent[];
  sdkSummary: string | null;
  isStreaming: boolean;
  isLoading: boolean;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  refreshAll: () => Promise<void>;
  setStudentState: (student: StudentProfile | null, strength: ResumeStrength | null) => void;
  loadDemoStudent: () => Promise<StudentProfile | null>;
  runLivePipeline: (
    targetRole?: string,
    navigateToAgents?: boolean,
    engine?: 'auto' | 'deterministic' | 'antigravity',
  ) => Promise<void>;
  runFullDemo: () => Promise<void>;
  resetDemo: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [resumeStrength, setResumeStrength] = useState<ResumeStrength | null>(null);
  const [latestAnalysis, setLatestAnalysis] = useState<CareerAnalyzeResponse | null>(null);
  const [agentStatuses, setAgentStatuses] = useState<AgentStatusRecord[]>(DEFAULT_AGENT_NODES);
  const [executionLogs, setExecutionLogs] = useState<ExecutionLogEntry[]>([]);
  const [stateDiffs, setStateDiffs] = useState<StateDiffEntry[]>([]);
  const [activeRoute, setActiveRoute] = useState<string | null>(null);
  const [activeRouteReason, setActiveRouteReason] = useState<string | null>(null);
  const [selectedEngine, setSelectedEngine] = useState<'auto' | 'deterministic' | 'antigravity'>('auto');
  const [engineUsed, setEngineUsed] = useState<string>('deterministic_orchestrator');
  const [sdkThoughts, setSdkThoughts] = useState<string[]>([]);
  const [sdkToolCalls, setSdkToolCalls] = useState<SdkToolCallEvent[]>([]);
  const [sdkSummary, setSdkSummary] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [commandOpen, setCommandOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast],
  );

  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'dark') {
      html.classList.add('dark');
      html.classList.remove('light');
    } else {
      html.classList.add('light');
      html.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [h, st, cur, ag, logs] = await Promise.all([
        api.health(),
        api.dashboardStats(),
        api.getCurrentStudent(),
        api.getAgentsStatus(),
        api.getAgentLogs(),
      ]);
      setHealth(h);
      setStats(st);
      setStudent(cur.student);
      setResumeStrength(cur.resume_strength);
      if (st.latest_analysis) {
        setLatestAnalysis(st.latest_analysis);
        setEngineUsed(st.latest_analysis.engine_used || 'deterministic_orchestrator');
        setSdkThoughts(st.latest_analysis.sdk_thoughts || []);
        setSdkToolCalls(st.latest_analysis.sdk_tool_calls || []);
        setSdkSummary(st.latest_analysis.sdk_summary || null);
      }
      if (ag.agent_statuses?.length) {
        setAgentStatuses(ag.agent_statuses);
      }
      setStateDiffs(ag.state_diffs || []);
      setActiveRoute(ag.route_taken || null);
      setActiveRouteReason(ag.route_reason || null);
      setExecutionLogs(logs.logs || []);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Backend Connection Issue',
        description: err instanceof Error ? err.message : 'Ensure FastAPI is running on port 8000.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const setStudentState = useCallback(
    (s: StudentProfile | null, strength: ResumeStrength | null) => {
      setStudent(s);
      setResumeStrength(strength);
    },
    [],
  );

  const loadDemoStudent = useCallback(async () => {
    try {
      const res = await api.loadDemoStudent();
      setStudent(res.student);
      setResumeStrength(res.resume_strength);
      const st = await api.dashboardStats();
      setStats(st);
      pushToast({
        type: 'success',
        title: 'Demo Student Loaded (Arun)',
        description: 'BE AI & DS | CGPA 7.65 | 0 Backlogs | 5 Skills',
      });
      return res.student;
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Failed to load demo student',
        description: err instanceof Error ? err.message : 'Unknown error',
      });
      return null;
    }
  }, [pushToast]);

  const runLivePipeline = useCallback(
    async (
      targetRole = 'All',
      navigateToAgents = false,
      engineOverride?: 'auto' | 'deterministic' | 'antigravity',
    ) => {
      if (isStreaming) return;
      if (navigateToAgents) setActivePage('agents');
      const engineToUse = engineOverride ?? selectedEngine;
      setIsStreaming(true);
      setExecutionLogs([]);
      setStateDiffs([]);
      setSdkThoughts([]);
      setSdkToolCalls([]);
      setSdkSummary(null);
      setAgentStatuses(
        DEFAULT_AGENT_NODES.map((n) => ({ ...n, status: 'waiting', duration_ms: null })),
      );

      await new Promise<void>((resolve) => {
        streamCareerPipeline(
          targetRole,
          {
            onPipelineStarted: (p) => {
              if (p.agent_statuses?.length) setAgentStatuses(p.agent_statuses);
              if (p.engine_used) setEngineUsed(p.engine_used);
            },
            onAgentStarted: (p) => {
              setAgentStatuses((prev) =>
                prev.map((a) =>
                  a.agent_id === p.agent_id
                    ? {
                        ...a,
                        status: 'running',
                        started_at: p.timestamp,
                        input_payload: p.input_payload || {},
                        summary: `Executing ${p.agent_name}...`,
                      }
                    : a,
                ),
              );
              setExecutionLogs((prev) => [
                ...prev,
                {
                  id: `live-start-${p.agent_id}-${Date.now()}`,
                  run_id: 'live',
                  timestamp: p.timestamp,
                  agent_id: p.agent_id,
                  agent_name: p.agent_name,
                  event_type: 'agent_started',
                  message: `${p.agent_name} started.`,
                  metadata: p.input_payload || {},
                },
              ]);
            },
            onAgentCompleted: (p) => {
              setAgentStatuses((prev) =>
                prev.map((a) =>
                  a.agent_id === p.agent_id
                    ? {
                        ...a,
                        status: 'completed',
                        duration_ms: p.duration_ms,
                        retries: p.retries,
                        summary: p.summary,
                        output_payload: p.output_payload || {},
                      }
                    : a,
                ),
              );
              setExecutionLogs((prev) => [
                ...prev,
                {
                  id: `live-done-${p.agent_id}-${Date.now()}`,
                  run_id: 'live',
                  timestamp: new Date().toISOString(),
                  agent_id: p.agent_id,
                  agent_name: p.agent_id,
                  event_type: 'agent_completed',
                  message: p.summary,
                  duration_ms: p.duration_ms,
                  metadata: p.output_payload || {},
                },
              ]);
            },
            onStateUpdated: (diff) => {
              setStateDiffs((prev) => [...prev, diff]);
            },
            onRouteDecision: (route) => {
              setActiveRoute(route.route_taken);
              setActiveRouteReason(route.reason);
            },
            onAgentThought: (t) => {
              setSdkThoughts((prev) => [...prev, t.thought]);
            },
            onSdkToolCall: (tc) => {
              setSdkToolCalls((prev) => [...prev, tc]);
            },
            onPipelineCompleted: (finalRes) => {
              setLatestAnalysis(finalRes);
              setAgentStatuses(finalRes.agent_statuses);
              setExecutionLogs(finalRes.execution_logs);
              setStateDiffs(finalRes.state_diffs);
              setActiveRoute(finalRes.route_taken);
              setActiveRouteReason(finalRes.route_reason);
              setEngineUsed(finalRes.engine_used || 'deterministic_orchestrator');
              setSdkThoughts(finalRes.sdk_thoughts || []);
              setSdkToolCalls(finalRes.sdk_tool_calls || []);
              setSdkSummary(finalRes.sdk_summary || null);
              if (finalRes.student_profile) setStudent(finalRes.student_profile);
              if (finalRes.resume_strength) setResumeStrength(finalRes.resume_strength);
              setIsStreaming(false);
              void api.dashboardStats().then(setStats).catch(() => {});
              pushToast({
                type: 'success',
                title: 'Multi-Agent Pipeline Complete',
                description: `${finalRes.eligible_count}/${finalRes.eligibility_results.length} eligible roles • Route: ${finalRes.route_taken}`,
              });
              resolve();
            },
            onError: (msg) => {
              setIsStreaming(false);
              pushToast({ type: 'error', title: 'Pipeline Stream Error', description: msg });
              resolve();
            },
          },
          engineToUse,
        );
      });
    },
    [isStreaming, pushToast, selectedEngine],
  );

  const runFullDemo = useCallback(async () => {
    const loaded = await loadDemoStudent();
    if (loaded) {
      await runLivePipeline('All', true);
    }
  }, [loadDemoStudent, runLivePipeline]);

  const resetDemo = useCallback(async () => {
    await api.resetDemoData();
    setStudent(null);
    setResumeStrength(null);
    setLatestAnalysis(null);
    setAgentStatuses(DEFAULT_AGENT_NODES);
    setExecutionLogs([]);
    setStateDiffs([]);
    setActiveRoute(null);
    setActiveRouteReason(null);
    setSdkThoughts([]);
    setSdkToolCalls([]);
    setSdkSummary(null);
    setEngineUsed('deterministic_orchestrator');
    await refreshAll();
    pushToast({
      type: 'info',
      title: 'Workspace Reset',
      description: 'Cleared student profiles, logs, and roadmaps. 20 demo jobs re-seeded.',
    });
  }, [pushToast, refreshAll]);

  return (
    <AppContext.Provider
      value={{
        activePage,
        setActivePage,
        theme,
        toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
        health,
        stats,
        student,
        resumeStrength,
        latestAnalysis,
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
        isLoading,
        commandOpen,
        setCommandOpen,
        toasts,
        pushToast,
        dismissToast,
        refreshAll,
        setStudentState,
        loadDemoStudent,
        runLivePipeline,
        runFullDemo,
        resetDemo,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}
