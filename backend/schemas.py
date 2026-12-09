"""Pydantic v2 schemas for CareerPilot AI."""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class ConfidenceScores(BaseModel):
    name: float = Field(default=0.0, ge=0.0, le=1.0)
    degree: float = Field(default=0.0, ge=0.0, le=1.0)
    branch: float = Field(default=0.0, ge=0.0, le=1.0)
    cgpa: float = Field(default=0.0, ge=0.0, le=1.0)
    backlogs: float = Field(default=0.0, ge=0.0, le=1.0)
    skills: float = Field(default=0.0, ge=0.0, le=1.0)
    projects: float = Field(default=0.0, ge=0.0, le=1.0)
    internships: float = Field(default=0.0, ge=0.0, le=1.0)
    certifications: float = Field(default=0.0, ge=0.0, le=1.0)


class StudentProfile(BaseModel):
    id: Optional[str] = None
    name: Optional[str] = None
    email: Optional[str] = None
    degree: Optional[str] = None
    branch: Optional[str] = None
    cgpa: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    backlogs: Optional[int] = Field(default=None, ge=0, le=50)
    skills: list[str] = Field(default_factory=list)
    projects: list[str] = Field(default_factory=list)
    internships: list[str] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
    preferred_role: Optional[str] = "Python Developer"
    raw_text_preview: Optional[str] = None
    source_filename: Optional[str] = None
    extraction_mode: str = "manual"
    confidence_scores: ConfidenceScores = Field(default_factory=ConfidenceScores)
    is_verified: bool = False
    is_demo: bool = False
    updated_at: Optional[str] = None


class ResumeStrengthTip(BaseModel):
    category: str
    impact: Literal["high", "medium", "low"]
    message: str


class ResumeStrength(BaseModel):
    score: int = Field(ge=0, le=100)
    tier: str
    breakdown: dict[str, int]
    tips: list[ResumeStrengthTip]


class ResumeUploadResponse(BaseModel):
    filename: str
    page_count: int
    char_count: int
    raw_text: str
    student_profile: StudentProfile
    resume_strength: ResumeStrength
    extraction_mode: str
    used_fallback: bool = False


class ResumeAnalyzeRequest(BaseModel):
    raw_text: str = Field(min_length=10)
    filename: Optional[str] = "pasted_resume.txt"
    preferred_role: Optional[str] = "Python Developer"


class JobRecord(BaseModel):
    id: str
    company_name: str
    role: str
    accepted_branches: list[str]
    min_cgpa: float
    max_backlogs: int
    required_skills: list[str]
    preferred_skills: list[str] = Field(default_factory=list)
    min_skill_match_pct: float = 50.0
    package_lpa: float = 8.0
    location: str = "Bengaluru"
    experience_level: str = "Fresher / 0-1 yrs"
    description: str = ""
    is_fictional_demo: bool = True
    disclaimer: str = "Fictional demonstration dataset - not an actual recruitment vacancy."


class JobSearchRequest(BaseModel):
    query: str = ""
    role: str = ""
    branch: Optional[str] = None
    max_min_cgpa: Optional[float] = None
    only_eligible: bool = False


class CriterionCheck(BaseModel):
    criterion: Literal["Branch", "CGPA", "Backlogs", "Skill Readiness"]
    passed: bool
    student_value: str
    required_value: str
    rule: str
    reason: str


class EligibilityResult(BaseModel):
    job_id: str
    company_name: str
    role: str
    package_lpa: float
    location: str
    is_fictional_demo: bool = True
    eligible: bool
    academic_eligible: bool
    branch_eligible: bool
    cgpa_eligible: bool
    backlogs_eligible: bool
    skill_threshold_met: bool
    matched_skills: list[str]
    missing_skills: list[str]
    alias_matches: dict[str, str] = Field(default_factory=dict)
    skill_match_percentage: float
    min_skill_match_pct: float = 50.0
    criteria_breakdown: list[CriterionCheck]
    explanation: str


class EligibilityCheckRequest(BaseModel):
    student_profile: Optional[StudentProfile] = None
    target_role: Optional[str] = None


class WhatIfOverrides(BaseModel):
    cgpa: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    backlogs: Optional[int] = Field(default=None, ge=0, le=50)
    branch: Optional[str] = None
    skills: Optional[list[str]] = None
    target_role: Optional[str] = None


class WhatIfRequest(BaseModel):
    student_profile: Optional[StudentProfile] = None
    overrides: WhatIfOverrides


class SkillUnlockInsight(BaseModel):
    skill: str
    jobs_unlocked: int
    unlocked_companies: list[str]
    avg_match_gain: float
    message: str


class WhatIfResponse(BaseModel):
    baseline_eligible_count: int
    simulated_eligible_count: int
    delta_eligible: int
    newly_unlocked_jobs: list[EligibilityResult]
    newly_lost_jobs: list[EligibilityResult]
    simulated_results: list[EligibilityResult]
    skill_unlock_insights: list[SkillUnlockInsight]


class SkillGapItem(BaseModel):
    skill: str
    demand_count: int
    priority: Literal["High", "Medium", "Low"]
    companies_requiring: list[str]
    student_has: bool


class SkillRadarPoint(BaseModel):
    domain: str
    student_score: float
    target_score: float


class RoadmapTask(BaseModel):
    id: str
    plan_type: Literal["7_day", "30_day"]
    day_label: str
    title: str
    description: str
    focus_skill: str
    estimated_minutes: int
    completed: bool = False


class RoadmapResponse(BaseModel):
    id: str
    target_role: str
    mode: str
    route_context: str = "standard"
    seven_day_plan: list[RoadmapTask]
    thirty_day_plan: list[RoadmapTask]
    total_estimated_minutes: int
    completed_count: int
    total_count: int
    streak_days: int
    created_at: str


class RoadmapGenerateRequest(BaseModel):
    target_role: Optional[str] = None
    student_profile: Optional[StudentProfile] = None


class TaskUpdateRequest(BaseModel):
    completed: bool


class InterviewQuestion(BaseModel):
    id: str
    role: str
    category: Literal["Technical", "DSA", "Aptitude", "HR"]
    difficulty: Literal["Easy", "Medium", "Hard"]
    question: str
    key_concepts: list[str]
    model_answer: str
    hint: str


class InterviewFeedbackRequest(BaseModel):
    question_id: str
    question_text: str
    category: str
    target_role: str
    key_concepts: list[str] = Field(default_factory=list)
    model_answer: str = ""
    user_answer: str = Field(min_length=2)


class InterviewFeedbackResponse(BaseModel):
    session_id: str
    question_id: str
    score: int = Field(ge=0, le=100)
    mode: str
    strengths: list[str]
    missing_concepts: list[str]
    improvements: list[str]
    overall_feedback: str
    model_answer: str
    created_at: str


class AgentStatusRecord(BaseModel):
    agent_id: str
    agent_name: str
    status: Literal["waiting", "running", "completed", "failed", "skipped"]
    started_at: Optional[str] = None
    completed_at: Optional[str] = None
    duration_ms: Optional[float] = None
    retries: int = 0
    summary: str = ""
    input_payload: dict[str, Any] = Field(default_factory=dict)
    output_payload: dict[str, Any] = Field(default_factory=dict)
    error_message: Optional[str] = None


class ExecutionLogEntry(BaseModel):
    id: str
    run_id: str
    timestamp: str
    agent_id: str
    agent_name: str
    event_type: str
    message: str
    duration_ms: Optional[float] = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class StateDiffEntry(BaseModel):
    step: int
    agent_id: str
    agent_name: str
    timestamp: str
    added_keys: list[str]
    modified_keys: list[str]
    summary: dict[str, Any]


class CareerAnalyzeRequest(BaseModel):
    student_profile: Optional[StudentProfile] = None
    resume_text: Optional[str] = None
    target_role: Optional[str] = None
    goal: str = "Evaluate eligibility, uncover skill gaps, and build an actionable placement roadmap."
    engine: Literal["auto", "deterministic", "antigravity"] = "auto"


class CareerAnalyzeResponse(BaseModel):
    run_id: str
    mode: str
    engine_used: str = "deterministic_orchestrator"
    used_fallback: bool
    route_taken: str
    route_reason: str
    goal: str
    target_role: str
    student_profile: Optional[StudentProfile]
    resume_strength: Optional[ResumeStrength]
    matched_jobs: list[JobRecord]
    eligibility_results: list[EligibilityResult]
    eligible_count: int
    average_skill_match: float
    skill_gaps: list[SkillGapItem]
    skill_radar: list[SkillRadarPoint]
    closest_gap_recommendations: list[EligibilityResult] = Field(default_factory=list)
    preparation_plan: Optional[RoadmapResponse] = None
    interview_questions: list[InterviewQuestion] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    agent_statuses: list[AgentStatusRecord]
    execution_logs: list[ExecutionLogEntry]
    state_diffs: list[StateDiffEntry]
    sdk_thoughts: list[str] = Field(default_factory=list)
    sdk_tool_calls: list[dict[str, Any]] = Field(default_factory=list)
    sdk_summary: Optional[str] = None
    created_at: str


class DashboardStats(BaseModel):
    has_profile: bool
    profile_completion_pct: int
    resume_strength_score: int
    total_jobs_available: int
    total_jobs_analyzed: int
    eligible_opportunities: int
    average_skill_match: float
    readiness_score: int
    top_missing_skills: list[SkillGapItem]
    role_match_summary: list[dict[str, Any]]
    recent_analyses: list[dict[str, Any]]
    recommended_actions: list[str]
    mode: str
    gemini_model: str


class ErrorResponse(BaseModel):
    error: bool = True
    code: str
    message: str
    details: Optional[Any] = None
