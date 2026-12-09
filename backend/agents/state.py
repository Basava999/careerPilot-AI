"""Shared workflow state and diff tracking for CareerPilot AI agents."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Optional

from schemas import (
    AgentStatusRecord,
    EligibilityResult,
    ExecutionLogEntry,
    InterviewQuestion,
    JobRecord,
    ResumeStrength,
    RoadmapResponse,
    SkillGapItem,
    SkillRadarPoint,
    StateDiffEntry,
    StudentProfile,
)


def default_agent_statuses() -> list[AgentStatusRecord]:
    return [
        AgentStatusRecord(
            agent_id="orchestrator",
            agent_name="Orchestrator Agent",
            status="waiting",
            summary="Ready to coordinate multi-agent pipeline.",
        ),
        AgentStatusRecord(
            agent_id="resume_agent",
            agent_name="Resume Analysis Agent",
            status="waiting",
            summary="Waiting for resume text or verified profile.",
        ),
        AgentStatusRecord(
            agent_id="job_agent",
            agent_name="Job Research Agent",
            status="waiting",
            summary="Waiting for target role parameters.",
        ),
        AgentStatusRecord(
            agent_id="eligibility_agent",
            agent_name="Eligibility & Skill Matching Agent",
            status="waiting",
            summary="Waiting for student profile and job candidates.",
        ),
        AgentStatusRecord(
            agent_id="preparation_agent",
            agent_name="Career Preparation Agent",
            status="waiting",
            summary="Waiting for eligibility results and skill gaps.",
        ),
    ]


@dataclass
class SharedWorkflowState:
    run_id: str
    mode: str = "offline_demo"
    engine_used: str = "deterministic_orchestrator"
    used_fallback: bool = False
    goal: str = "Analyze placement readiness and generate preparation plan."
    target_role: str = "All"
    route_taken: str = "standard_pipeline"
    route_reason: str = "Student profile available; executing full multi-agent pipeline."
    resume_text: Optional[str] = None
    student_profile: Optional[StudentProfile] = None
    resume_strength: Optional[ResumeStrength] = None
    matched_jobs: list[JobRecord] = field(default_factory=list)
    eligibility_results: list[EligibilityResult] = field(default_factory=list)
    eligible_count: int = 0
    average_skill_match: float = 0.0
    skill_gaps: list[SkillGapItem] = field(default_factory=list)
    skill_radar: list[SkillRadarPoint] = field(default_factory=list)
    closest_gap_recommendations: list[EligibilityResult] = field(default_factory=list)
    preparation_plan: Optional[RoadmapResponse] = None
    interview_questions: list[InterviewQuestion] = field(default_factory=list)
    recommended_actions: list[str] = field(default_factory=list)
    agent_statuses: list[AgentStatusRecord] = field(default_factory=default_agent_statuses)
    execution_logs: list[ExecutionLogEntry] = field(default_factory=list)
    state_diffs: list[StateDiffEntry] = field(default_factory=list)
    sdk_thoughts: list[str] = field(default_factory=list)
    sdk_tool_calls: list[dict[str, Any]] = field(default_factory=list)
    sdk_summary: Optional[str] = None

    def snapshot(self) -> dict[str, Any]:
        """Compact, serializable snapshot of shared domain keys for diffing."""
        return {
            "mode": self.mode,
            "used_fallback": self.used_fallback,
            "route_taken": self.route_taken,
            "target_role": self.target_role,
            "student_profile": (
                {
                    "name": self.student_profile.name,
                    "degree": self.student_profile.degree,
                    "branch": self.student_profile.branch,
                    "cgpa": self.student_profile.cgpa,
                    "backlogs": self.student_profile.backlogs,
                    "skills": list(self.student_profile.skills),
                }
                if self.student_profile
                else None
            ),
            "resume_strength_score": (
                self.resume_strength.score if self.resume_strength else None
            ),
            "matched_jobs_count": len(self.matched_jobs),
            "matched_job_ids": [j.id for j in self.matched_jobs],
            "eligibility_checked_count": len(self.eligibility_results),
            "eligible_count": self.eligible_count,
            "average_skill_match": self.average_skill_match,
            "missing_skills_count": len([g for g in self.skill_gaps if not g.student_has]),
            "closest_gap_count": len(self.closest_gap_recommendations),
            "preparation_plan_id": (
                self.preparation_plan.id if self.preparation_plan else None
            ),
            "interview_questions_count": len(self.interview_questions),
            "recommended_actions_count": len(self.recommended_actions),
        }


def compute_state_diff(
    step: int,
    agent_id: str,
    agent_name: str,
    before: dict[str, Any],
    after: dict[str, Any],
) -> StateDiffEntry:
    added_keys: list[str] = []
    modified_keys: list[str] = []
    summary: dict[str, Any] = {}

    for key, after_val in after.items():
        if key not in before or before[key] is None:
            if after_val is not None:
                added_keys.append(key)
                summary[key] = {"before": None, "after": after_val}
        elif before[key] != after_val:
            modified_keys.append(key)
            summary[key] = {"before": before[key], "after": after_val}

    return StateDiffEntry(
        step=step,
        agent_id=agent_id,
        agent_name=agent_name,
        timestamp=datetime.now(timezone.utc).isoformat(),
        added_keys=added_keys,
        modified_keys=modified_keys,
        summary=summary,
    )
