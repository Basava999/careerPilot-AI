export type PageId =
  | 'dashboard'
  | 'resume'
  | 'jobs'
  | 'eligibility'
  | 'skill-gap'
  | 'roadmap'
  | 'interview'
  | 'agents'
  | 'settings';

export interface ConfidenceScores {
  name: number;
  degree: number;
  branch: number;
  cgpa: number;
  backlogs: number;
  skills: number;
  projects: number;
  internships: number;
  certifications: number;
}

export interface StudentProfile {
  id?: string | null;
  name: string | null;
  email?: string | null;
  degree: string | null;
  branch: string | null;
  cgpa: number | null;
  backlogs: number | null;
  skills: string[];
  projects: string[];
  internships: string[];
  certifications: string[];
  preferred_role?: string | null;
  raw_text_preview?: string | null;
  source_filename?: string | null;
  extraction_mode: string;
  confidence_scores: ConfidenceScores;
  is_verified: boolean;
  is_demo: boolean;
  updated_at?: string | null;
}

export interface ResumeStrengthTip {
  category: string;
  impact: 'high' | 'medium' | 'low';
  message: string;
}

export interface ResumeStrength {
  score: number;
  tier: string;
  breakdown: Record<string, number>;
  tips: ResumeStrengthTip[];
}

export interface ResumeUploadResponse {
  filename: string;
  page_count: number;
  char_count: number;
  raw_text: string;
  student_profile: StudentProfile;
  resume_strength: ResumeStrength;
  extraction_mode: string;
  used_fallback: boolean;
}

export interface CriterionCheck {
  criterion: 'Branch' | 'CGPA' | 'Backlogs' | 'Skill Readiness';
  passed: boolean;
  student_value: string;
  required_value: string;
  rule: string;
  reason: string;
}

export interface EligibilityResult {
  job_id: string;
  company_name: string;
  role: string;
  package_lpa: number;
  location: string;
  is_fictional_demo: boolean;
  eligible: boolean;
  academic_eligible: boolean;
  branch_eligible: boolean;
  cgpa_eligible: boolean;
  backlogs_eligible: boolean;
  skill_threshold_met: boolean;
  matched_skills: string[];
  missing_skills: string[];
  alias_matches: Record<string, string>;
  skill_match_percentage: number;
  min_skill_match_pct: number;
  criteria_breakdown: CriterionCheck[];
  explanation: string;
}

export interface JobRecord {
  id: string;
  company_name: string;
  role: string;
  accepted_branches: string[];
  min_cgpa: number;
  max_backlogs: number;
  required_skills: string[];
  preferred_skills: string[];
  min_skill_match_pct: number;
  package_lpa: number;
  location: string;
  experience_level: string;
  description: string;
  is_fictional_demo: boolean;
  disclaimer: string;
  eligibility?: EligibilityResult | null;
}

export interface SkillUnlockInsight {
  skill: string;
  jobs_unlocked: number;
  unlocked_companies: string[];
  avg_match_gain: number;
  message: string;
}

export interface WhatIfResponse {
  baseline_eligible_count: number;
  simulated_eligible_count: number;
  delta_eligible: number;
  newly_unlocked_jobs: EligibilityResult[];
  newly_lost_jobs: EligibilityResult[];
  simulated_results: EligibilityResult[];
  skill_unlock_insights: SkillUnlockInsight[];
}

export interface SkillGapItem {
  skill: string;
  demand_count: number;
  priority: 'High' | 'Medium' | 'Low';
  companies_requiring: string[];
  student_has: boolean;
}

export interface SkillRadarPoint {
  domain: string;
  student_score: number;
  target_score: number;
}

export interface RoadmapTask {
  id: string;
  plan_type: '7_day' | '30_day';
  day_label: string;
  title: string;
  description: string;
  focus_skill: string;
  estimated_minutes: number;
  completed: boolean;
}

export interface RoadmapResponse {
  id: string;
  target_role: string;
  mode: string;
  route_context: string;
  seven_day_plan: RoadmapTask[];
  thirty_day_plan: RoadmapTask[];
  total_estimated_minutes: number;
  completed_count: number;
  total_count: number;
  streak_days: number;
  created_at: string;
}

export interface InterviewQuestion {
  id: string;
  role: string;
  category: 'Technical' | 'DSA' | 'Aptitude' | 'HR';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  question: string;
  key_concepts: string[];
  model_answer: string;
  hint: string;
}

export interface InterviewFeedbackResponse {
  session_id: string;
  question_id: string;
  score: number;
  mode: string;
  strengths: string[];
  missing_concepts: string[];
  improvements: string[];
  overall_feedback: string;
  model_answer: string;
  created_at: string;
}

export interface InterviewHistoryItem {
  session_id: string;
  question_id: string;
  question_text: string;
  category: string;
  target_role: string;
  score: number;
  mode: string;
  feedback: InterviewFeedbackResponse;
  created_at: string;
}

export interface AgentStatusRecord {
  agent_id: string;
  agent_name: string;
  status: 'waiting' | 'running' | 'completed' | 'failed' | 'skipped';
  started_at?: string | null;
  completed_at?: string | null;
  duration_ms?: number | null;
  retries: number;
  summary: string;
  input_payload: Record<string, unknown>;
  output_payload: Record<string, unknown>;
  error_message?: string | null;
}

export interface ExecutionLogEntry {
  id: string;
  run_id: string;
  timestamp: string;
  agent_id: string;
  agent_name: string;
  event_type: string;
  message: string;
  duration_ms?: number | null;
  metadata: Record<string, unknown>;
}

export interface StateDiffEntry {
  step: number;
  agent_id: string;
  agent_name: string;
  timestamp: string;
  added_keys: string[];
  modified_keys: string[];
  summary: Record<string, { before: unknown; after: unknown }>;
}

export interface AntigravityToolSpec {
  name: string;
  agent: string;
  description: string;
  deterministic: boolean;
}

export interface AntigravitySdkStatus {
  sdk_installed: boolean;
  sdk_version: string | null;
  sdk_enabled: boolean;
  sdk_ready: boolean;
  auth_mode: 'gemini_api_key' | 'vertex_express' | 'vertex_adc' | 'unconfigured';
  vertex_enabled: boolean;
  gcp_project_configured: boolean;
  gcp_location: string;
  gemini_model: string;
  registered_tools: AntigravityToolSpec[];
  security_policies: string[];
}

export interface SdkToolCallEvent {
  name: string;
  args: Record<string, unknown>;
  timestamp: string;
}

export interface CareerAnalyzeResponse {
  run_id: string;
  mode: string;
  engine_used?: string;
  used_fallback: boolean;
  route_taken: string;
  route_reason: string;
  goal: string;
  target_role: string;
  student_profile: StudentProfile | null;
  resume_strength: ResumeStrength | null;
  matched_jobs: JobRecord[];
  eligibility_results: EligibilityResult[];
  eligible_count: number;
  average_skill_match: number;
  skill_gaps: SkillGapItem[];
  skill_radar: SkillRadarPoint[];
  closest_gap_recommendations: EligibilityResult[];
  preparation_plan: RoadmapResponse | null;
  interview_questions: InterviewQuestion[];
  recommended_actions: string[];
  agent_statuses: AgentStatusRecord[];
  execution_logs: ExecutionLogEntry[];
  state_diffs: StateDiffEntry[];
  sdk_thoughts?: string[];
  sdk_tool_calls?: SdkToolCallEvent[];
  sdk_summary?: string | null;
  created_at: string;
}

export interface DashboardStats {
  has_profile: boolean;
  profile_completion_pct: number;
  resume_strength_score: number;
  total_jobs_available: number;
  total_jobs_analyzed: number;
  eligible_opportunities: number;
  average_skill_match: number;
  readiness_score: number;
  top_missing_skills: SkillGapItem[];
  role_match_summary: Array<{
    role: string;
    avg_match: number;
    eligible: number;
    total: number;
  }>;
  recent_analyses: Array<{
    run_id: string;
    goal: string;
    target_role: string;
    mode: string;
    route_taken: string;
    eligible_count: number;
    total_jobs: number;
    average_skill_match: number;
    created_at: string;
  }>;
  recommended_actions: string[];
  mode: string;
  gemini_model: string;
  latest_analysis?: CareerAnalyzeResponse | null;
}

export interface HealthResponse {
  status: string;
  service: string;
  jobs_seeded: number;
  mode: 'offline_demo' | 'gemini_ai';
  gemini_configured: boolean;
  gemini_model: string;
  antigravity_sdk?: AntigravitySdkStatus;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}
