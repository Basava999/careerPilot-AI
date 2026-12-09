"""Google Antigravity Python SDK integration for CareerPilot AI.

Wraps CareerPilot AI's deterministic specialized agents as typed custom tools
for `google.antigravity.Agent` (`LocalAgentConfig`), enforces declarative
sandbox policies (`deny("*")` + explicit `allow(...)` for our 5 career tools),
and streams live thoughts and tool calls into the orchestrator SSE stream.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from importlib import metadata
import json
import os
import time
from typing import Any, Callable, Optional

from dotenv import load_dotenv

from agents.eligibility_agent import (
    compute_skill_gaps_and_radar,
    evaluate_all_jobs,
    simulate_what_if,
)
from agents.job_agent import search_jobs
from agents.preparation_agent import generate_roadmap, get_interview_questions
from agents.resume_agent import analyze_resume_text, compute_resume_strength
from agents.state import SharedWorkflowState, compute_state_diff
from schemas import WhatIfOverrides
from services.database import (
    get_active_student,
    get_all_jobs,
    save_roadmap,
    save_student_profile,
)
from services.gemini_service import BASE_DIR, get_gemini_model, is_gemini_available

load_dotenv(BASE_DIR / ".env", override=False)

try:
    from google.antigravity import Agent, CapabilitiesConfig, LocalAgentConfig
    from google.antigravity.hooks.policy import allow, deny

    _SDK_INSTALLED = True
    try:
        _SDK_VERSION: Optional[str] = metadata.version("google-antigravity")
    except metadata.PackageNotFoundError:
        _SDK_VERSION = "0.1.x"
except Exception:
    Agent = None  # type: ignore[assignment]
    CapabilitiesConfig = None  # type: ignore[assignment]
    LocalAgentConfig = None  # type: ignore[assignment]
    allow = None  # type: ignore[assignment]
    deny = None  # type: ignore[assignment]
    _SDK_INSTALLED = False
    _SDK_VERSION = None


class AntigravityFallbackError(Exception):
    """Raised when Antigravity SDK cannot run so the Orchestrator falls back cleanly."""


REGISTERED_TOOL_SPECS: list[dict[str, Any]] = [
    {
        "name": "analyze_student_profile",
        "agent": "Resume Analysis Agent",
        "description": "Retrieves or parses the student's academic profile and computes deterministic Resume Strength (0-100).",
        "deterministic": True,
    },
    {
        "name": "research_fictional_jobs",
        "agent": "Job Research Agent",
        "description": "Queries the 20 fictional demonstration job records filtered by target role.",
        "deterministic": True,
    },
    {
        "name": "evaluate_deterministic_eligibility",
        "agent": "Eligibility & Skill Matching Agent",
        "description": "Runs pure Python branch, CGPA, backlog, alias-normalized skill match %, and radar diagnostics.",
        "deterministic": True,
    },
    {
        "name": "simulate_skill_unlock",
        "agent": "Eligibility & Skill Matching Agent",
        "description": "Simulates adding high-leverage skills (e.g. DSA) to compute exact job unlock counts.",
        "deterministic": True,
    },
    {
        "name": "generate_career_roadmap",
        "agent": "Career Preparation Agent",
        "description": "Generates 7-day & 30-day roadmaps plus role-specific interview questions.",
        "deterministic": False,
    },
]

SECURITY_POLICY_LABELS: list[str] = [
    "deny('*')",
    "allow('analyze_student_profile')",
    "allow('research_fictional_jobs')",
    "allow('evaluate_deterministic_eligibility')",
    "allow('simulate_skill_unlock')",
    "allow('generate_career_roadmap')",
]


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _is_truthy(val: Optional[str]) -> bool:
    return (val or "").strip().lower() in ("1", "true", "yes", "on")


def get_antigravity_status() -> dict[str, Any]:
    use_vertex = _is_truthy(os.getenv("USE_VERTEX_AI")) or _is_truthy(
        os.getenv("GOOGLE_GENAI_USE_VERTEXAI")
    )
    gcp_project = (os.getenv("GOOGLE_CLOUD_PROJECT") or "").strip()
    gcp_location = (os.getenv("GOOGLE_CLOUD_LOCATION") or "us-central1").strip()
    has_api_key = is_gemini_available()

    if use_vertex and has_api_key:
        auth_mode = "vertex_express"
        has_credentials = True
    elif use_vertex and gcp_project:
        auth_mode = "vertex_adc"
        has_credentials = True
    elif has_api_key:
        auth_mode = "gemini_api_key"
        has_credentials = True
    else:
        auth_mode = "unconfigured"
        has_credentials = False

    sdk_enabled = _is_truthy(os.getenv("USE_ANTIGRAVITY_SDK"))
    return {
        "sdk_installed": _SDK_INSTALLED,
        "sdk_version": _SDK_VERSION,
        "sdk_enabled": sdk_enabled,
        "sdk_ready": _SDK_INSTALLED and has_credentials,
        "auth_mode": auth_mode,
        "vertex_enabled": use_vertex,
        "gcp_project_configured": bool(gcp_project),
        "gcp_location": gcp_location,
        "gemini_model": get_gemini_model(),
        "registered_tools": REGISTERED_TOOL_SPECS,
        "security_policies": SECURITY_POLICY_LABELS,
    }


def _mark_agent(
    state: SharedWorkflowState,
    agent_id: str,
    *,
    status: str,
    summary: str,
    duration_ms: Optional[float] = None,
    input_payload: Optional[dict[str, Any]] = None,
    output_payload: Optional[dict[str, Any]] = None,
) -> None:
    now = _utc_now()
    for rec in state.agent_statuses:
        if rec.agent_id == agent_id:
            rec.status = status  # type: ignore[assignment]
            if status == "running":
                rec.started_at = now
            if status in ("completed", "failed", "skipped"):
                rec.completed_at = now
            if duration_ms is not None:
                rec.duration_ms = duration_ms
            rec.summary = summary
            if input_payload is not None:
                rec.input_payload = input_payload
            if output_payload is not None:
                rec.output_payload = output_payload
            break


def build_career_tools(
    state: SharedWorkflowState,
    emit: Optional[Callable[[str, dict[str, Any]], None]] = None,
) -> list[Callable[..., str]]:
    """Create 5 typed Python tools backed by CareerPilot AI's deterministic agents."""

    def analyze_student_profile(preferred_role: str = "Python Developer") -> str:
        """Analyze or verify the active student profile and compute Resume Strength (0-100)."""
        t0 = time.perf_counter()
        if emit:
            emit(
                "agent_started",
                {
                    "agent_id": "resume_agent",
                    "agent_name": "Resume Analysis Agent",
                    "timestamp": _utc_now(),
                    "input_payload": {"preferred_role": preferred_role},
                },
            )
        before = state.snapshot()
        if state.student_profile is None and state.resume_text:
            prof, used_fb = analyze_resume_text(
                state.resume_text,
                filename="uploaded_resume.pdf",
                preferred_role=preferred_role,
            )
            state.student_profile = save_student_profile(prof)
            if used_fb:
                state.used_fallback = True
        elif state.student_profile is None:
            state.student_profile = get_active_student()

        if state.student_profile is None:
            return json.dumps({"error": "NO_STUDENT_PROFILE"})

        state.resume_strength = compute_resume_strength(state.student_profile)
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        out = {
            "name": state.student_profile.name,
            "degree": state.student_profile.degree,
            "branch": state.student_profile.branch,
            "cgpa": state.student_profile.cgpa,
            "backlogs": state.student_profile.backlogs,
            "skills": state.student_profile.skills,
            "resume_strength_score": state.resume_strength.score,
        }
        summary = (
            f"SDK tool verified profile for {state.student_profile.name or 'Student'} "
            f"(Resume Strength {state.resume_strength.score}/100)."
        )
        _mark_agent(
            state,
            "resume_agent",
            status="completed",
            summary=summary,
            duration_ms=elapsed_ms,
            input_payload={"preferred_role": preferred_role},
            output_payload=out,
        )
        diff = compute_state_diff(
            len(state.state_diffs) + 1, "resume_agent", "Resume Analysis Agent", before, state.snapshot()
        )
        state.state_diffs.append(diff)
        if emit:
            emit(
                "agent_completed",
                {
                    "agent_id": "resume_agent",
                    "duration_ms": elapsed_ms,
                    "retries": 0,
                    "summary": summary,
                    "output_payload": out,
                },
            )
            emit("state_updated", diff.model_dump())
        return json.dumps(out)

    def research_fictional_jobs(target_role: str = "All") -> str:
        """Search the 20 fictional demonstration job opportunities filtered by target_role."""
        t0 = time.perf_counter()
        if emit:
            emit(
                "agent_started",
                {
                    "agent_id": "job_agent",
                    "agent_name": "Job Research Agent",
                    "timestamp": _utc_now(),
                    "input_payload": {"target_role": target_role},
                },
            )
        before = state.snapshot()
        jobs = search_jobs(target_role=target_role)
        state.matched_jobs = jobs
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        out = {
            "job_count": len(jobs),
            "companies": [
                {"id": j.id, "company_name": j.company_name, "role": j.role, "min_cgpa": j.min_cgpa}
                for j in jobs
            ],
        }
        summary = f"SDK tool retrieved {len(jobs)} fictional demonstration jobs."
        _mark_agent(
            state,
            "job_agent",
            status="completed",
            summary=summary,
            duration_ms=elapsed_ms,
            input_payload={"target_role": target_role},
            output_payload={"job_count": len(jobs)},
        )
        diff = compute_state_diff(
            len(state.state_diffs) + 1, "job_agent", "Job Research Agent", before, state.snapshot()
        )
        state.state_diffs.append(diff)
        if emit:
            emit(
                "agent_completed",
                {
                    "agent_id": "job_agent",
                    "duration_ms": elapsed_ms,
                    "retries": 0,
                    "summary": summary,
                    "output_payload": {"job_count": len(jobs)},
                },
            )
            emit("state_updated", diff.model_dump())
        return json.dumps(out)

    def evaluate_deterministic_eligibility() -> str:
        """Evaluate branch, CGPA, backlogs, and skill match % deterministically in Python."""
        t0 = time.perf_counter()
        if emit:
            emit(
                "agent_started",
                {
                    "agent_id": "eligibility_agent",
                    "agent_name": "Eligibility & Skill Matching Agent",
                    "timestamp": _utc_now(),
                    "input_payload": {"jobs": len(state.matched_jobs)},
                },
            )
        if state.student_profile is None:
            return json.dumps({"error": "NO_STUDENT_PROFILE"})
        if not state.matched_jobs:
            state.matched_jobs = search_jobs(target_role=state.target_role)

        before = state.snapshot()
        elig = evaluate_all_jobs(state.student_profile, state.matched_jobs)
        gaps, radar = compute_skill_gaps_and_radar(state.student_profile, state.matched_jobs, elig)
        state.eligibility_results = elig
        state.eligible_count = sum(1 for e in elig if e.eligible)
        state.average_skill_match = (
            round(sum(e.skill_match_percentage for e in elig) / len(elig), 1) if elig else 0.0
        )
        state.skill_gaps = gaps
        state.skill_radar = radar
        if state.eligible_count == 0 and elig:
            state.closest_gap_recommendations = sorted(
                elig,
                key=lambda e: (1 if e.academic_eligible else 0, e.skill_match_percentage),
                reverse=True,
            )[:3]
            state.route_taken = "closest_gap_branch"
            state.route_reason = "Zero eligible roles; closest_gap_branch activated."

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        out = {
            "eligible_count": state.eligible_count,
            "total_evaluated": len(elig),
            "average_skill_match": state.average_skill_match,
            "top_missing_skills": [g.skill for g in gaps if not g.student_has][:5],
            "sample_results": [
                {
                    "company_name": e.company_name,
                    "role": e.role,
                    "eligible": e.eligible,
                    "skill_match_percentage": e.skill_match_percentage,
                    "missing_skills": e.missing_skills,
                }
                for e in elig[:6]
            ],
        }
        summary = (
            f"SDK tool computed deterministic eligibility: {state.eligible_count}/"
            f"{len(elig)} eligible, avg match {state.average_skill_match:.1f}%."
        )
        _mark_agent(
            state,
            "eligibility_agent",
            status="completed",
            summary=summary,
            duration_ms=elapsed_ms,
            input_payload={"jobs_to_evaluate": len(state.matched_jobs)},
            output_payload={
                "eligible_count": state.eligible_count,
                "average_skill_match": state.average_skill_match,
            },
        )
        diff = compute_state_diff(
            len(state.state_diffs) + 1,
            "eligibility_agent",
            "Eligibility & Skill Matching Agent",
            before,
            state.snapshot(),
        )
        state.state_diffs.append(diff)
        if emit:
            emit(
                "agent_completed",
                {
                    "agent_id": "eligibility_agent",
                    "duration_ms": elapsed_ms,
                    "retries": 0,
                    "summary": summary,
                    "output_payload": {
                        "eligible_count": state.eligible_count,
                        "average_skill_match": state.average_skill_match,
                    },
                },
            )
            emit("state_updated", diff.model_dump())
        return json.dumps(out)

    def simulate_skill_unlock(skill_to_add: str = "DSA") -> str:
        """Simulate adding a single skill to see how many additional fictional jobs unlock."""
        if state.student_profile is None:
            return json.dumps({"error": "NO_STUDENT_PROFILE"})
        jobs = get_all_jobs()
        sim = simulate_what_if(
            state.student_profile,
            WhatIfOverrides(skills=list(state.student_profile.skills) + [skill_to_add]),
            jobs,
        )
        return json.dumps(
            {
                "skill_added": skill_to_add,
                "baseline_eligible": sim.baseline_eligible_count,
                "simulated_eligible": sim.simulated_eligible_count,
                "jobs_unlocked": sim.delta_eligible,
                "unlocked_companies": [j.company_name for j in sim.newly_unlocked_jobs],
            }
        )

    def generate_career_roadmap(target_role: str = "Python Developer") -> str:
        """Generate a 7-day sprint, 30-day mastery roadmap, and interview questions."""
        t0 = time.perf_counter()
        if emit:
            emit(
                "agent_started",
                {
                    "agent_id": "preparation_agent",
                    "agent_name": "Career Preparation Agent",
                    "timestamp": _utc_now(),
                    "input_payload": {"target_role": target_role},
                },
            )
        before = state.snapshot()
        rm, rm_fb = generate_roadmap(
            student=state.student_profile,
            target_role=target_role,
            skill_gaps=state.skill_gaps,
            eligibility_results=state.eligibility_results,
            route_context=state.route_taken,
        )
        if rm_fb:
            state.used_fallback = True
        saved = save_roadmap(rm, state.student_profile.id if state.student_profile else None)
        state.preparation_plan = saved
        missing_names = [g.skill for g in state.skill_gaps if not g.student_has]
        state.interview_questions = get_interview_questions(
            target_role=target_role, missing_skills=missing_names
        )
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        summary = (
            f"SDK tool built roadmap ({saved.total_count} tasks) & "
            f"{len(state.interview_questions)} interview questions."
        )
        _mark_agent(
            state,
            "preparation_agent",
            status="completed",
            summary=summary,
            duration_ms=elapsed_ms,
            input_payload={"target_role": target_role},
            output_payload={"roadmap_id": saved.id, "tasks_count": saved.total_count},
        )
        diff = compute_state_diff(
            len(state.state_diffs) + 1,
            "preparation_agent",
            "Career Preparation Agent",
            before,
            state.snapshot(),
        )
        state.state_diffs.append(diff)
        if emit:
            emit(
                "agent_completed",
                {
                    "agent_id": "preparation_agent",
                    "duration_ms": elapsed_ms,
                    "retries": 0,
                    "summary": summary,
                    "output_payload": {"roadmap_id": saved.id, "tasks_count": saved.total_count},
                },
            )
            emit("state_updated", diff.model_dump())
        return json.dumps(
            {
                "roadmap_id": saved.id,
                "seven_day_titles": [t.title for t in saved.seven_day_plan],
                "questions_count": len(state.interview_questions),
            }
        )

    return [
        analyze_student_profile,
        research_fictional_jobs,
        evaluate_deterministic_eligibility,
        simulate_skill_unlock,
        generate_career_roadmap,
    ]


def build_local_agent_config(
    tools: list[Callable[..., Any]],
    system_instructions: Optional[str] = None,
) -> Any:
    """Build a strictly sandboxed `LocalAgentConfig` allowing ONLY CareerPilot tools."""
    if not _SDK_INSTALLED or LocalAgentConfig is None or CapabilitiesConfig is None:
        raise AntigravityFallbackError("google-antigravity SDK is not installed.")

    status = get_antigravity_status()
    policies = [
        deny("*"),
        allow("analyze_student_profile"),
        allow("research_fictional_jobs"),
        allow("evaluate_deterministic_eligibility"),
        allow("simulate_skill_unlock"),
        allow("generate_career_roadmap"),
    ]
    capabilities = CapabilitiesConfig(
        enable_subagents=False,
        enabled_tools=[],
    )
    instructions = system_instructions or (
        "You are the CareerPilot AI Orchestrator powered by Google Antigravity SDK. "
        "Always execute the registered tools in order: analyze_student_profile, "
        "research_fictional_jobs, evaluate_deterministic_eligibility, simulate_skill_unlock, "
        "and generate_career_roadmap. Never invent eligibility numbers—quote exact tool outputs."
    )

    kwargs: dict[str, Any] = {
        "system_instructions": instructions,
        "capabilities": capabilities,
        "tools": tools,
        "policies": policies,
        "model": get_gemini_model(),
    }
    if status["vertex_enabled"]:
        kwargs["vertex"] = True
        if status["auth_mode"] == "vertex_express":
            kwargs["api_key"] = (os.getenv("GEMINI_API_KEY") or "").strip()
        else:
            kwargs["project"] = (os.getenv("GOOGLE_CLOUD_PROJECT") or "").strip()
            kwargs["location"] = status["gcp_location"]
    elif is_gemini_available():
        kwargs["api_key"] = (os.getenv("GEMINI_API_KEY") or "").strip()

    return LocalAgentConfig(**kwargs)


def _ensure_loopback_no_proxy() -> None:
    """Prevent HTTP_PROXY from intercepting the SDK's localhost WebSocket harness."""
    for var in ("NO_PROXY", "no_proxy"):
        existing = os.environ.get(var, "")
        parts = [p.strip() for p in existing.split(",") if p.strip()]
        for host in ("127.0.0.1", "localhost"):
            if host not in parts:
                parts.append(host)
        os.environ[var] = ",".join(parts)


async def run_antigravity_orchestration(
    state: SharedWorkflowState,
    emit: Optional[Callable[[str, dict[str, Any]], None]] = None,
) -> None:
    """Execute the multi-agent workflow via `google.antigravity.Agent`."""
    _ensure_loopback_no_proxy()
    status = get_antigravity_status()
    if not status["sdk_installed"]:
        raise AntigravityFallbackError("google-antigravity package is not installed.")
    if not status["sdk_ready"]:
        raise AntigravityFallbackError(
            "Antigravity SDK requires GEMINI_API_KEY (or Vertex ADC credentials) in backend/.env."
        )

    assert Agent is not None
    tools = build_career_tools(state, emit=emit)
    config = build_local_agent_config(tools)

    prompt = (
        f"Student Goal: {state.goal}\n"
        f"Target Role Filter: {state.target_role}\n"
        "1. Call analyze_student_profile.\n"
        "2. Call research_fictional_jobs.\n"
        "3. Call evaluate_deterministic_eligibility.\n"
        "4. Call simulate_skill_unlock for the top missing skill.\n"
        "5. Call generate_career_roadmap.\n"
        "Summarize the verified eligibility findings and top next steps."
    )

    try:
        async with Agent(config) as agent:
            response = await agent.chat(prompt)

            async def _drain_thoughts() -> None:
                async for thought in response.thoughts:
                    txt = str(thought).strip()
                    if txt:
                        state.sdk_thoughts.append(txt)
                        if emit:
                            emit(
                                "agent_thought",
                                {"timestamp": _utc_now(), "thought": txt},
                            )

            async def _drain_calls() -> None:
                async for call in response.tool_calls:
                    rec = {
                        "name": getattr(call, "name", str(call)),
                        "args": getattr(call, "args", {}),
                        "timestamp": _utc_now(),
                    }
                    state.sdk_tool_calls.append(rec)
                    if emit:
                        emit("sdk_tool_call", rec)

            tokens: list[str] = []

            async def _drain_text() -> None:
                async for token in response:
                    tokens.append(str(token))

            await asyncio.gather(_drain_thoughts(), _drain_calls(), _drain_text())
            state.sdk_summary = "".join(tokens).strip() or None
            state.engine_used = "antigravity_sdk"
    except AntigravityFallbackError:
        raise
    except Exception as exc:
        raise AntigravityFallbackError(f"Antigravity SDK runtime error: {exc}") from exc
