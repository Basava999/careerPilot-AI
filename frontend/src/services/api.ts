import type {
  AgentStatusRecord,
  AntigravitySdkStatus,
  CareerAnalyzeResponse,
  DashboardStats,
  EligibilityResult,
  ExecutionLogEntry,
  HealthResponse,
  InterviewFeedbackResponse,
  InterviewHistoryItem,
  InterviewQuestion,
  JobRecord,
  ResumeStrength,
  ResumeUploadResponse,
  RoadmapResponse,
  SdkToolCallEvent,
  SkillGapItem,
  SkillRadarPoint,
  StateDiffEntry,
  StudentProfile,
  WhatIfResponse,
} from '../types';

const API_BASE = '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      msg = errBody.message || errBody.detail || msg;
    } catch {
      // ignore non-json error
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthResponse>('/health'),

  getAntigravityInfo: () => request<AntigravitySdkStatus>('/antigravity/info'),

  dashboardStats: () => request<DashboardStats>('/dashboard/stats'),

  getCurrentStudent: () =>
    request<{ student: StudentProfile | null; resume_strength: ResumeStrength | null }>(
      '/student/current',
    ),

  updateStudent: (profile: StudentProfile) =>
    request<{ student: StudentProfile; resume_strength: ResumeStrength }>('/student', {
      method: 'PUT',
      body: JSON.stringify(profile),
    }),

  loadDemoStudent: () =>
    request<{ message: string; student: StudentProfile; resume_strength: ResumeStrength }>(
      '/demo/load',
      { method: 'POST' },
    ),

  resetDemoData: () =>
    request<{ status: string; jobs_seeded: number }>('/demo/reset', { method: 'POST' }),

  uploadResume: (file: File, preferredRole = 'Python Developer') => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('preferred_role', preferredRole);
    return request<ResumeUploadResponse>('/resume/upload', {
      method: 'POST',
      body: fd,
    });
  },

  analyzeRawResume: (rawText: string, preferredRole = 'Python Developer') =>
    request<{
      student_profile: StudentProfile;
      resume_strength: ResumeStrength;
      used_fallback: boolean;
    }>('/resume/analyze', {
      method: 'POST',
      body: JSON.stringify({ raw_text: rawText, preferred_role: preferredRole }),
    }),

  getJobs: (role?: string) => {
    const qs = role && role !== 'All' ? `?role=${encodeURIComponent(role)}` : '';
    return request<{ jobs: JobRecord[]; roles: string[]; total: number; is_fictional_demo: boolean }>(
      `/jobs${qs}`,
    );
  },

  searchJobs: (params: {
    query: string;
    role: string;
    only_eligible?: boolean;
  }) =>
    request<{ jobs: JobRecord[]; total: number; is_fictional_demo: boolean }>('/jobs/search', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  checkEligibility: (targetRole?: string) =>
    request<{
      student: StudentProfile;
      results: EligibilityResult[];
      eligible_count: number;
      total_checked: number;
      average_skill_match: number;
      skill_gaps: SkillGapItem[];
      skill_radar: SkillRadarPoint[];
    }>('/eligibility/check', {
      method: 'POST',
      body: JSON.stringify({ target_role: targetRole || 'All' }),
    }),

  simulateWhatIf: (overrides: {
    cgpa?: number;
    backlogs?: number;
    branch?: string;
    skills?: string[];
    target_role?: string;
  }) =>
    request<WhatIfResponse>('/eligibility/simulate', {
      method: 'POST',
      body: JSON.stringify({ overrides }),
    }),

  runCareerAnalysis: (
    targetRole = 'All',
    goal?: string,
    engine: 'auto' | 'deterministic' | 'antigravity' = 'auto',
  ) =>
    request<CareerAnalyzeResponse>('/career/analyze', {
      method: 'POST',
      body: JSON.stringify({
        target_role: targetRole,
        engine,
        goal:
          goal ||
          'Evaluate eligibility, uncover skill gaps, and build an actionable placement roadmap.',
      }),
    }),

  getLatestRoadmap: () =>
    request<{ roadmap: RoadmapResponse | null }>('/roadmap/latest'),

  generateRoadmap: (targetRole?: string) =>
    request<{ roadmap: RoadmapResponse; used_fallback: boolean }>('/roadmap/generate', {
      method: 'POST',
      body: JSON.stringify({ target_role: targetRole }),
    }),

  toggleRoadmapTask: (taskId: string, completed: boolean) =>
    request<{ roadmap: RoadmapResponse }>(`/roadmap/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    }),

  getInterviewQuestions: (role?: string, category?: string) => {
    const params = new URLSearchParams();
    if (role && role !== 'All') params.set('role', role);
    if (category && category !== 'All') params.set('category', category);
    const qs = params.toString();
    return request<{ questions: InterviewQuestion[]; history: InterviewHistoryItem[] }>(
      `/interview/questions${qs ? `?${qs}` : ''}`,
    );
  },

  submitInterviewFeedback: (payload: {
    question_id: string;
    question_text: string;
    category: string;
    target_role: string;
    key_concepts: string[];
    model_answer: string;
    user_answer: string;
  }) =>
    request<{ feedback: InterviewFeedbackResponse; history: InterviewHistoryItem[] }>(
      '/interview/feedback',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  getAgentsStatus: () =>
    request<{
      has_run: boolean;
      run_id: string | null;
      route_taken: string | null;
      route_reason: string | null;
      mode?: string;
      agent_statuses: AgentStatusRecord[];
      state_diffs: StateDiffEntry[];
    }>('/agents/status'),

  getAgentLogs: () =>
    request<{ logs: ExecutionLogEntry[]; total: number }>('/agents/logs'),

  downloadReportPdf: async () => {
    const res = await fetch(`${API_BASE}/report/pdf`);
    if (!res.ok) {
      let msg = 'Failed to export PDF report';
      try {
        const j = await res.json();
        msg = j.message || msg;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'CareerPilot_Career_Report.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};

export interface StreamHandlers {
  onPipelineStarted?: (payload: {
    run_id: string;
    mode: string;
    engine_used?: string;
    target_role: string;
    agent_statuses: AgentStatusRecord[];
  }) => void;
  onAgentStarted?: (payload: {
    agent_id: string;
    agent_name: string;
    timestamp: string;
    input_payload: Record<string, unknown>;
  }) => void;
  onAgentCompleted?: (payload: {
    agent_id: string;
    duration_ms: number;
    retries: number;
    summary: string;
    output_payload: Record<string, unknown>;
  }) => void;
  onStateUpdated?: (payload: StateDiffEntry) => void;
  onRouteDecision?: (payload: { route_taken: string; reason: string }) => void;
  onAgentThought?: (payload: { timestamp: string; thought: string }) => void;
  onSdkToolCall?: (payload: SdkToolCallEvent) => void;
  onPipelineCompleted?: (payload: CareerAnalyzeResponse) => void;
  onError?: (err: string) => void;
}

export function streamCareerPipeline(
  targetRole: string,
  handlers: StreamHandlers,
  engine: 'auto' | 'deterministic' | 'antigravity' = 'auto',
): () => void {
  const url = `${API_BASE}/career/stream?target_role=${encodeURIComponent(
    targetRole || 'All',
  )}&engine=${encodeURIComponent(engine)}&pace_ms=160`;
  const source = new EventSource(url);

  const safeParse = <T,>(e: MessageEvent): T => JSON.parse(e.data) as T;

  source.addEventListener('pipeline_started', (e) => {
    handlers.onPipelineStarted?.(safeParse(e as MessageEvent));
  });
  source.addEventListener('agent_started', (e) => {
    handlers.onAgentStarted?.(safeParse(e as MessageEvent));
  });
  source.addEventListener('agent_completed', (e) => {
    handlers.onAgentCompleted?.(safeParse(e as MessageEvent));
  });
  source.addEventListener('state_updated', (e) => {
    handlers.onStateUpdated?.(safeParse(e as MessageEvent));
  });
  source.addEventListener('route_decision', (e) => {
    handlers.onRouteDecision?.(safeParse(e as MessageEvent));
  });
  source.addEventListener('agent_thought', (e) => {
    handlers.onAgentThought?.(safeParse(e as MessageEvent));
  });
  source.addEventListener('sdk_tool_call', (e) => {
    handlers.onSdkToolCall?.(safeParse(e as MessageEvent));
  });
  source.addEventListener('pipeline_completed', (e) => {
    handlers.onPipelineCompleted?.(safeParse(e as MessageEvent));
    source.close();
  });

  source.onerror = () => {
    source.close();
    handlers.onError?.('SSE connection closed or failed.');
  };

  return () => source.close();
}
