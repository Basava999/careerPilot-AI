"""Agent 5: Central Orchestrator Agent.

Coordinates Resume Analysis, Job Research, Eligibility & Skill Matching,
and Career Preparation agents over SharedWorkflowState. Implements real
conditional routing, retry-once fault tolerance, chronological execution
logging with true durations, state diffs, and SSE event streaming.
"""

from __future__ import annotations

import asyncio
import time
import uuid
from datetime import datetime, timezone
from typing import Any, AsyncIterator, Callable, Optional, TypeVar

from agents.eligibility_agent import (
    compute_skill_gaps_and_radar,
    evaluate_all_jobs,
)
from agents.job_agent import search_jobs
from agents.preparation_agent import generate_roadmap, get_interview_questions
from agents.resume_agent import analyze_resume_text, compute_resume_strength
from agents.state import SharedWorkflowState, compute_state_diff
from schemas import (
    CareerAnalyzeResponse,
    ExecutionLogEntry,
    StudentProfile,
)
from services.antigravity_service import (
    AntigravityFallbackError,
    get_antigravity_status,
    run_antigravity_orchestration,
)
from services.database import (
    get_active_student,
    save_analysis_record,
    save_roadmap,
    save_student_profile,
)
from services.gemini_service import get_mode_info

T = TypeVar("T")


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class CareerPilotOrchestrator:
    """Coordinating agent driving multi-agent state transitions and conditional routing."""

    def _set_agent_status(
        self,
        state: SharedWorkflowState,
        agent_id: str,
        *,
        status: str,
        summary: Optional[str] = None,
        started_at: Optional[str] = None,
        completed_at: Optional[str] = None,
        duration_ms: Optional[float] = None,
        retries: Optional[int] = None,
        input_payload: Optional[dict[str, Any]] = None,
        output_payload: Optional[dict[str, Any]] = None,
        error_message: Optional[str] = None,
    ) -> None:
        for rec in state.agent_statuses:
            if rec.agent_id == agent_id:
                rec.status = status  # type: ignore[assignment]
                if summary is not None:
                    rec.summary = summary
                if started_at is not None:
                    rec.started_at = started_at
                if completed_at is not None:
                    rec.completed_at = completed_at
                if duration_ms is not None:
                    rec.duration_ms = duration_ms
                if retries is not None:
                    rec.retries = retries
                if input_payload is not None:
                    rec.input_payload = input_payload
                if output_payload is not None:
                    rec.output_payload = output_payload
                if error_message is not None:
                    rec.error_message = error_message
                break

    def _append_log(
        self,
        state: SharedWorkflowState,
        *,
        agent_id: str,
        agent_name: str,
        event_type: str,
        message: str,
        duration_ms: Optional[float] = None,
        metadata: Optional[dict[str, Any]] = None,
    ) -> ExecutionLogEntry:
        entry = ExecutionLogEntry(
            id=f"log-{uuid.uuid4().hex[:10]}",
            run_id=state.run_id,
            timestamp=_utc_now(),
            agent_id=agent_id,
            agent_name=agent_name,
            event_type=event_type,
            message=message,
            duration_ms=duration_ms,
            metadata=metadata or {},
        )
        state.execution_logs.append(entry)
        return entry

    def _execute_with_retry(
        self,
        state: SharedWorkflowState,
        *,
        agent_id: str,
        agent_name: str,
        input_payload: dict[str, Any],
        fn: Callable[[], T],
        summarize_output: Callable[[T], tuple[str, dict[str, Any]]],
    ) -> tuple[T, dict[str, Any]]:
        """Execute a specialized agent step, retrying once on transient failure."""
        started_iso = _utc_now()
        t0 = time.perf_counter()
        self._set_agent_status(
            state,
            agent_id,
            status="running",
            started_at=started_iso,
            input_payload=input_payload,
            summary=f"Running {agent_name}...",
        )
        self._append_log(
            state,
            agent_id=agent_id,
            agent_name=agent_name,
            event_type="agent_started",
            message=f"{agent_name} started execution.",
            metadata=input_payload,
        )

        last_exc: Optional[Exception] = None
        for attempt in range(2):
            try:
                before_snap = state.snapshot()
                result = fn()
                elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
                completed_iso = _utc_now()
                summary_msg, out_payload = summarize_output(result)

                self._set_agent_status(
                    state,
                    agent_id,
                    status="completed",
                    completed_at=completed_iso,
                    duration_ms=elapsed_ms,
                    retries=attempt,
                    summary=summary_msg,
                    output_payload=out_payload,
                )
                self._append_log(
                    state,
                    agent_id=agent_id,
                    agent_name=agent_name,
                    event_type="agent_completed",
                    message=summary_msg,
                    duration_ms=elapsed_ms,
                    metadata=out_payload,
                )

                after_snap = state.snapshot()
                diff = compute_state_diff(
                    step=len(state.state_diffs) + 1,
                    agent_id=agent_id,
                    agent_name=agent_name,
                    before=before_snap,
                    after=after_snap,
                )
                state.state_diffs.append(diff)
                return result, {
                    "duration_ms": elapsed_ms,
                    "retries": attempt,
                    "summary": summary_msg,
                    "output_payload": out_payload,
                    "diff": diff.model_dump(),
                }
            except Exception as exc:
                last_exc = exc
                if attempt == 0:
                    self._append_log(
                        state,
                        agent_id=agent_id,
                        agent_name=agent_name,
                        event_type="agent_retrying",
                        message=f"{agent_name} failed on attempt 1 ({exc}); retrying once.",
                    )
                    continue

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        self._set_agent_status(
            state,
            agent_id,
            status="failed",
            completed_at=_utc_now(),
            duration_ms=elapsed_ms,
            retries=1,
            summary=f"Failed after retry: {last_exc}",
            error_message=str(last_exc),
        )
        self._append_log(
            state,
            agent_id=agent_id,
            agent_name=agent_name,
            event_type="agent_failed",
            message=f"{agent_name} failed after retry: {last_exc}",
            duration_ms=elapsed_ms,
        )
        assert last_exc is not None
        raise last_exc

    def _build_steps(
        self,
        *,
        student_profile: Optional[StudentProfile],
        resume_text: Optional[str],
        target_role: Optional[str],
        goal: str,
        resume_fn: Optional[Callable[[], Any]] = None,
        job_fn: Optional[Callable[[], Any]] = None,
        eligibility_fn: Optional[Callable[[], Any]] = None,
        prep_fn: Optional[Callable[[], Any]] = None,
    ) -> tuple[SharedWorkflowState, list[dict[str, Any]]]:
        mode_info = get_mode_info()
        resolved_profile = student_profile or (None if resume_text else get_active_student())
        resolved_role = (
            target_role
            or (resolved_profile.preferred_role if resolved_profile else None)
            or "All"
        )
        state = SharedWorkflowState(
            run_id=f"run-{uuid.uuid4().hex[:10]}",
            mode=str(mode_info["mode"]),
            goal=goal,
            target_role=resolved_role,
            resume_text=resume_text,
            student_profile=resolved_profile,
        )
        return state, [
            {
                "resume_fn": resume_fn,
                "job_fn": job_fn,
                "eligibility_fn": eligibility_fn,
                "prep_fn": prep_fn,
            }
        ]

    def _run_core(
        self,
        *,
        state: SharedWorkflowState,
        hooks: dict[str, Any],
        emit: Optional[Callable[[str, dict[str, Any]], None]] = None,
        preserve_fallback_route: bool = False,
    ) -> CareerAnalyzeResponse:
        orch_t0 = time.perf_counter()
        orch_start = _utc_now()
        self._set_agent_status(
            state,
            "orchestrator",
            status="running",
            started_at=orch_start,
            input_payload={"goal": state.goal, "target_role": state.target_role},
            summary="Orchestrator initialized shared state and routing rules.",
        )
        self._append_log(
            state,
            agent_id="orchestrator",
            agent_name="Orchestrator Agent",
            event_type="agent_started",
            message=f"Orchestrator received goal: '{state.goal}' (Target role: {state.target_role}).",
            metadata={"mode": state.mode, "target_role": state.target_role},
        )
        if emit:
            emit(
                "pipeline_started",
                {
                    "run_id": state.run_id,
                    "mode": state.mode,
                    "target_role": state.target_role,
                    "agent_statuses": [s.model_dump() for s in state.agent_statuses],
                },
            )
            emit(
                "agent_started",
                {
                    "agent_id": "orchestrator",
                    "agent_name": "Orchestrator Agent",
                    "timestamp": orch_start,
                    "input_payload": {"goal": state.goal, "target_role": state.target_role},
                },
            )

        # Conditional Route 1: Ask-for-Resume branch
        if state.student_profile is None and not (state.resume_text and state.resume_text.strip()):
            state.route_taken = "ask_for_resume_branch"
            state.route_reason = (
                "No student profile or resume text found. Routing to ask_for_resume_branch "
                "instead of running downstream job/eligibility agents."
            )
            state.recommended_actions = [
                "Upload a PDF resume on the Resume Analysis page, or click 'Load Demo Student' to test Arun's profile."
            ]
            for skip_id in ("resume_agent", "job_agent", "eligibility_agent", "preparation_agent"):
                self._set_agent_status(
                    state,
                    skip_id,
                    status="skipped",
                    summary="Skipped: awaiting student resume upload or demo profile.",
                )
            orch_ms = round((time.perf_counter() - orch_t0) * 1000.0, 2)
            self._set_agent_status(
                state,
                "orchestrator",
                status="completed",
                completed_at=_utc_now(),
                duration_ms=orch_ms,
                summary="Routed to ask_for_resume_branch (no student profile available).",
                output_payload={"route_taken": state.route_taken},
            )
            self._append_log(
                state,
                agent_id="orchestrator",
                agent_name="Orchestrator Agent",
                event_type="route_decision",
                message=state.route_reason,
                duration_ms=orch_ms,
            )
            if emit:
                emit(
                    "route_decision",
                    {"route_taken": state.route_taken, "reason": state.route_reason},
                )
            response = self._to_response(state)
            if emit:
                emit("pipeline_completed", response.model_dump())
            return response

        # Step 1: Resume Analysis Agent
        def default_resume_step() -> dict[str, Any]:
            used_fb = False
            if state.student_profile is None and state.resume_text:
                prof, used_fb = analyze_resume_text(
                    state.resume_text,
                    filename="uploaded_or_pasted.pdf",
                    preferred_role=state.target_role if state.target_role != "All" else "Python Developer",
                )
                prof = save_student_profile(prof)
                state.student_profile = prof
            assert state.student_profile is not None
            state.resume_strength = compute_resume_strength(state.student_profile)
            if used_fb:
                state.used_fallback = True
            return {"profile": state.student_profile, "strength": state.resume_strength, "used_fallback": used_fb}

        if emit:
            emit(
                "agent_started",
                {
                    "agent_id": "resume_agent",
                    "agent_name": "Resume Analysis Agent",
                    "timestamp": _utc_now(),
                    "input_payload": {
                        "has_existing_profile": state.student_profile is not None,
                        "has_resume_text": bool(state.resume_text),
                    },
                },
            )
        _, res_meta = self._execute_with_retry(
            state,
            agent_id="resume_agent",
            agent_name="Resume Analysis Agent",
            input_payload={
                "has_existing_profile": state.student_profile is not None,
                "student_name": state.student_profile.name if state.student_profile else None,
            },
            fn=hooks["resume_fn"] or default_resume_step,
            summarize_output=lambda r: (
                f"Verified profile for {state.student_profile.name or 'Student'} "
                f"({len(state.student_profile.skills)} skills, Resume Strength {state.resume_strength.score}/100).",
                {
                    "degree": state.student_profile.degree,
                    "branch": state.student_profile.branch,
                    "cgpa": state.student_profile.cgpa,
                    "backlogs": state.student_profile.backlogs,
                    "skills": state.student_profile.skills,
                    "resume_strength_score": state.resume_strength.score,
                },
            ),
        )
        if emit:
            emit("agent_completed", {"agent_id": "resume_agent", **res_meta})
            emit("state_updated", res_meta["diff"])

        # Step 2: Job Research Agent
        def default_job_step() -> list[Any]:
            # Always evaluate against all 20 jobs when target_role is All, otherwise filter by target_role
            jobs = search_jobs(target_role=state.target_role)
            state.matched_jobs = jobs
            return jobs

        if emit:
            emit(
                "agent_started",
                {
                    "agent_id": "job_agent",
                    "agent_name": "Job Research Agent",
                    "timestamp": _utc_now(),
                    "input_payload": {"target_role": state.target_role},
                },
            )
        _, job_meta = self._execute_with_retry(
            state,
            agent_id="job_agent",
            agent_name="Job Research Agent",
            input_payload={"target_role": state.target_role},
            fn=hooks["job_fn"] or default_job_step,
            summarize_output=lambda jobs: (
                f"Retrieved {len(jobs)} fictional demonstration job records for role '{state.target_role}'.",
                {
                    "job_count": len(jobs),
                    "companies": [j.company_name for j in jobs[:6]],
                },
            ),
        )
        if emit:
            emit("agent_completed", {"agent_id": "job_agent", **job_meta})
            emit("state_updated", job_meta["diff"])

        # Step 3: Eligibility & Skill Matching Agent
        def default_elig_step() -> dict[str, Any]:
            assert state.student_profile is not None
            elig = evaluate_all_jobs(state.student_profile, state.matched_jobs)
            gaps, radar = compute_skill_gaps_and_radar(
                state.student_profile, state.matched_jobs, elig
            )
            state.eligibility_results = elig
            state.eligible_count = sum(1 for e in elig if e.eligible)
            state.average_skill_match = (
                round(
                    sum(e.skill_match_percentage for e in elig) / len(elig),
                    1,
                )
                if elig
                else 0.0
            )
            state.skill_gaps = gaps
            state.skill_radar = radar
            if state.eligible_count == 0 and elig:
                state.closest_gap_recommendations = sorted(
                    elig,
                    key=lambda e: (1 if e.academic_eligible else 0, e.skill_match_percentage),
                    reverse=True,
                )[:3]
            return {"elig": elig, "eligible_count": state.eligible_count}

        if emit:
            emit(
                "agent_started",
                {
                    "agent_id": "eligibility_agent",
                    "agent_name": "Eligibility & Skill Matching Agent",
                    "timestamp": _utc_now(),
                    "input_payload": {
                        "jobs_to_evaluate": len(state.matched_jobs),
                        "student_cgpa": state.student_profile.cgpa if state.student_profile else None,
                    },
                },
            )
        _, elig_meta = self._execute_with_retry(
            state,
            agent_id="eligibility_agent",
            agent_name="Eligibility & Skill Matching Agent",
            input_payload={"jobs_to_evaluate": len(state.matched_jobs)},
            fn=hooks["eligibility_fn"] or default_elig_step,
            summarize_output=lambda r: (
                f"Evaluated {len(state.eligibility_results)} companies deterministically: "
                f"{state.eligible_count} eligible, avg skill match {state.average_skill_match:.1f}%.",
                {
                    "eligible_count": state.eligible_count,
                    "average_skill_match": state.average_skill_match,
                    "top_missing_skills": [g.skill for g in state.skill_gaps if not g.student_has][:5],
                },
            ),
        )
        if emit:
            emit("agent_completed", {"agent_id": "eligibility_agent", **elig_meta})
            emit("state_updated", elig_meta["diff"])

        # Conditional Route 2 & 3 checks
        if preserve_fallback_route and state.route_taken == "antigravity_fallback_branch":
            pass
        elif state.eligible_count == 0:
            state.route_taken = "closest_gap_branch"
            state.route_reason = (
                "Zero jobs met all eligibility criteria. Activating closest_gap_branch to prioritize "
                "highest-leverage missing skills and closest-fit opportunities."
            )
        elif state.used_fallback:
            state.route_taken = "gemini_fallback_branch"
            state.route_reason = (
                "Gemini API call failed validation/connectivity; seamlessly completed via offline_fallback."
            )
        else:
            state.route_taken = "standard_pipeline"
            state.route_reason = (
                f"Found {state.eligible_count} eligible roles; generating targeted interview & upskilling plan."
            )

        self._append_log(
            state,
            agent_id="orchestrator",
            agent_name="Orchestrator Agent",
            event_type="route_decision",
            message=state.route_reason,
            metadata={"route_taken": state.route_taken},
        )
        if emit:
            emit(
                "route_decision",
                {"route_taken": state.route_taken, "reason": state.route_reason},
            )

        # Step 4: Career Preparation Agent
        def default_prep_step() -> dict[str, Any]:
            role_for_prep = (
                state.target_role
                if state.target_role not in ("All", "All Roles", "")
                else (state.student_profile.preferred_role or "Python Developer")
            )
            rm, rm_fb = generate_roadmap(
                student=state.student_profile,
                target_role=role_for_prep,
                skill_gaps=state.skill_gaps,
                eligibility_results=state.eligibility_results,
                route_context=state.route_taken,
            )
            if rm_fb:
                state.used_fallback = True
                state.route_taken = "gemini_fallback_branch"
            saved_rm = save_roadmap(
                rm,
                state.student_profile.id if state.student_profile else None,
            )
            state.preparation_plan = saved_rm
            missing_names = [g.skill for g in state.skill_gaps if not g.student_has]
            state.interview_questions = get_interview_questions(
                target_role=role_for_prep,
                missing_skills=missing_names,
            )
            actions: list[str] = []
            if missing_names:
                actions.append(
                    f"Prioritize learning '{missing_names[0]}' — it appears most frequently across your target jobs."
                )
            if state.eligible_count == 0 and state.closest_gap_recommendations:
                top_close = state.closest_gap_recommendations[0]
                actions.append(
                    f"Closest target is {top_close.company_name} ({top_close.skill_match_percentage:.0f}% match); "
                    f"close {', '.join(top_close.missing_skills[:2]) or 'academic requirements'}."
                )
            elif state.eligible_count > 0:
                top_elig = next((e for e in state.eligibility_results if e.eligible), None)
                if top_elig:
                    actions.append(
                        f"You are already eligible for {top_elig.company_name} ({top_elig.skill_match_percentage:.0f}% match) — practice {top_elig.role} mock questions."
                    )
            if state.resume_strength and state.resume_strength.tips:
                actions.append(state.resume_strength.tips[0].message)
            state.recommended_actions = actions
            return {"roadmap": saved_rm, "questions": len(state.interview_questions)}

        if emit:
            emit(
                "agent_started",
                {
                    "agent_id": "preparation_agent",
                    "agent_name": "Career Preparation Agent",
                    "timestamp": _utc_now(),
                    "input_payload": {
                        "route_taken": state.route_taken,
                        "missing_skills": [g.skill for g in state.skill_gaps if not g.student_has][:5],
                    },
                },
            )
        _, prep_meta = self._execute_with_retry(
            state,
            agent_id="preparation_agent",
            agent_name="Career Preparation Agent",
            input_payload={"route_taken": state.route_taken},
            fn=hooks["prep_fn"] or default_prep_step,
            summarize_output=lambda r: (
                f"Generated 7-day & 30-day roadmaps ({len(state.preparation_plan.seven_day_plan) + len(state.preparation_plan.thirty_day_plan)} tasks) "
                f"and {len(state.interview_questions)} interview questions.",
                {
                    "roadmap_id": state.preparation_plan.id if state.preparation_plan else None,
                    "tasks_count": state.preparation_plan.total_count if state.preparation_plan else 0,
                    "questions_count": len(state.interview_questions),
                },
            ),
        )
        if emit:
            emit("agent_completed", {"agent_id": "preparation_agent", **prep_meta})
            emit("state_updated", prep_meta["diff"])

        # Finalize Orchestrator
        orch_total_ms = round((time.perf_counter() - orch_t0) * 1000.0, 2)
        self._set_agent_status(
            state,
            "orchestrator",
            status="completed",
            completed_at=_utc_now(),
            duration_ms=orch_total_ms,
            summary=(
                f"Pipeline complete via {state.route_taken}: {state.eligible_count}/"
                f"{len(state.eligibility_results)} eligible jobs, {len(state.state_diffs)} state diffs recorded."
            ),
            output_payload={
                "route_taken": state.route_taken,
                "eligible_count": state.eligible_count,
                "average_skill_match": state.average_skill_match,
            },
        )
        self._append_log(
            state,
            agent_id="orchestrator",
            agent_name="Orchestrator Agent",
            event_type="pipeline_completed",
            message="Orchestrator compiled final CareerReport and persisted audit logs.",
            duration_ms=orch_total_ms,
        )

        response = self._to_response(state)
        save_analysis_record(
            run_id=state.run_id,
            student_id=state.student_profile.id if state.student_profile else None,
            goal=state.goal,
            target_role=state.target_role,
            mode=state.mode,
            used_fallback=state.used_fallback,
            route_taken=state.route_taken,
            route_reason=state.route_reason,
            eligible_count=state.eligible_count,
            total_jobs=len(state.matched_jobs),
            average_skill_match=state.average_skill_match,
            resume_strength_score=state.resume_strength.score if state.resume_strength else 0,
            payload=response.model_dump(),
            skill_gaps=state.skill_gaps,
            logs=state.execution_logs,
        )
        if emit:
            emit("pipeline_completed", response.model_dump())
        return response

    def _to_response(self, state: SharedWorkflowState) -> CareerAnalyzeResponse:
        return CareerAnalyzeResponse(
            run_id=state.run_id,
            mode=state.mode,
            engine_used=state.engine_used,
            used_fallback=state.used_fallback,
            route_taken=state.route_taken,
            route_reason=state.route_reason,
            goal=state.goal,
            target_role=state.target_role,
            student_profile=state.student_profile,
            resume_strength=state.resume_strength,
            matched_jobs=state.matched_jobs,
            eligibility_results=state.eligibility_results,
            eligible_count=state.eligible_count,
            average_skill_match=state.average_skill_match,
            skill_gaps=state.skill_gaps,
            skill_radar=state.skill_radar,
            closest_gap_recommendations=state.closest_gap_recommendations,
            preparation_plan=state.preparation_plan,
            interview_questions=state.interview_questions,
            recommended_actions=state.recommended_actions,
            agent_statuses=state.agent_statuses,
            execution_logs=state.execution_logs,
            state_diffs=state.state_diffs,
            sdk_thoughts=state.sdk_thoughts,
            sdk_tool_calls=state.sdk_tool_calls,
            sdk_summary=state.sdk_summary,
            created_at=_utc_now(),
        )

    @staticmethod
    def _should_use_antigravity(engine: str) -> bool:
        if engine == "antigravity":
            return True
        if engine == "deterministic":
            return False
        ag = get_antigravity_status()
        return bool(ag.get("sdk_enabled") and ag.get("sdk_ready"))

    async def _run_antigravity_path(
        self,
        *,
        state: SharedWorkflowState,
        hooks: dict[str, Any],
        emit: Optional[Callable[[str, dict[str, Any]], None]] = None,
    ) -> CareerAnalyzeResponse:
        if state.student_profile is None and not (state.resume_text and state.resume_text.strip()):
            return self._run_core(state=state, hooks=hooks, emit=emit)

        orch_t0 = time.perf_counter()
        orch_start = _utc_now()
        self._set_agent_status(
            state,
            "orchestrator",
            status="running",
            started_at=orch_start,
            input_payload={"goal": state.goal, "target_role": state.target_role, "engine": "antigravity_sdk"},
            summary="Google Antigravity SDK Orchestrator initialized.",
        )
        self._append_log(
            state,
            agent_id="orchestrator",
            agent_name="Orchestrator Agent",
            event_type="agent_started",
            message="Starting Google Antigravity SDK Agent loop with sandboxed CareerPilot tools.",
        )
        if emit:
            emit(
                "pipeline_started",
                {
                    "run_id": state.run_id,
                    "mode": state.mode,
                    "engine_used": "antigravity_sdk",
                    "target_role": state.target_role,
                    "agent_statuses": [s.model_dump() for s in state.agent_statuses],
                },
            )
            emit(
                "agent_started",
                {
                    "agent_id": "orchestrator",
                    "agent_name": "Orchestrator Agent",
                    "timestamp": orch_start,
                    "input_payload": {"engine": "antigravity_sdk", "target_role": state.target_role},
                },
            )

        try:
            await run_antigravity_orchestration(state, emit=emit)
        except AntigravityFallbackError as exc:
            state.used_fallback = True
            state.engine_used = "deterministic_orchestrator"
            state.route_taken = "antigravity_fallback_branch"
            state.route_reason = (
                f"Antigravity SDK unavailable ({exc}); seamlessly executed deterministic orchestrator."
            )
            self._append_log(
                state,
                agent_id="orchestrator",
                agent_name="Orchestrator Agent",
                event_type="route_decision",
                message=state.route_reason,
                metadata={"route_taken": state.route_taken},
            )
            if emit:
                emit(
                    "route_decision",
                    {"route_taken": state.route_taken, "reason": state.route_reason},
                )
            return self._run_core(
                state=state,
                hooks=hooks,
                emit=emit,
                preserve_fallback_route=True,
            )

        # Guarantee deterministic completeness even if the LLM loop stopped early
        if state.student_profile is not None and not state.eligibility_results:
            if not state.matched_jobs:
                state.matched_jobs = search_jobs(target_role=state.target_role)
            elig = evaluate_all_jobs(state.student_profile, state.matched_jobs)
            gaps, radar = compute_skill_gaps_and_radar(state.student_profile, state.matched_jobs, elig)
            state.eligibility_results = elig
            state.eligible_count = sum(1 for e in elig if e.eligible)
            state.average_skill_match = (
                round(sum(e.skill_match_percentage for e in elig) / len(elig), 1) if elig else 0.0
            )
            state.skill_gaps = gaps
            state.skill_radar = radar
            if state.resume_strength is None:
                state.resume_strength = compute_resume_strength(state.student_profile)

        if state.preparation_plan is None and state.student_profile is not None:
            role_for_prep = (
                state.target_role
                if state.target_role not in ("All", "All Roles", "")
                else (state.student_profile.preferred_role or "Python Developer")
            )
            rm, _ = generate_roadmap(
                student=state.student_profile,
                target_role=role_for_prep,
                skill_gaps=state.skill_gaps,
                eligibility_results=state.eligibility_results,
                route_context=state.route_taken,
            )
            state.preparation_plan = save_roadmap(rm, state.student_profile.id)
            missing_names = [g.skill for g in state.skill_gaps if not g.student_has]
            state.interview_questions = get_interview_questions(
                target_role=role_for_prep, missing_skills=missing_names
            )

        if state.eligible_count == 0 and state.eligibility_results:
            state.route_taken = "closest_gap_branch"
            state.route_reason = "Zero eligible roles; closest_gap_branch activated."
        else:
            state.route_taken = "antigravity_sdk_pipeline"
            state.route_reason = (
                f"Google Antigravity SDK executed {len(state.sdk_tool_calls)} tool call(s) "
                f"with deterministic eligibility math ({state.eligible_count}/{len(state.eligibility_results)} eligible)."
            )

        orch_total_ms = round((time.perf_counter() - orch_t0) * 1000.0, 2)
        self._set_agent_status(
            state,
            "orchestrator",
            status="completed",
            completed_at=_utc_now(),
            duration_ms=orch_total_ms,
            summary=state.route_reason,
            output_payload={
                "engine_used": state.engine_used,
                "sdk_tool_calls": len(state.sdk_tool_calls),
                "eligible_count": state.eligible_count,
            },
        )
        self._append_log(
            state,
            agent_id="orchestrator",
            agent_name="Orchestrator Agent",
            event_type="pipeline_completed",
            message="Antigravity SDK Orchestrator compiled final CareerReport.",
            duration_ms=orch_total_ms,
        )
        response = self._to_response(state)
        save_analysis_record(
            run_id=state.run_id,
            student_id=state.student_profile.id if state.student_profile else None,
            goal=state.goal,
            target_role=state.target_role,
            mode=state.mode,
            used_fallback=state.used_fallback,
            route_taken=state.route_taken,
            route_reason=state.route_reason,
            eligible_count=state.eligible_count,
            total_jobs=len(state.matched_jobs),
            average_skill_match=state.average_skill_match,
            resume_strength_score=state.resume_strength.score if state.resume_strength else 0,
            payload=response.model_dump(),
            skill_gaps=state.skill_gaps,
            logs=state.execution_logs,
        )
        if emit:
            emit("route_decision", {"route_taken": state.route_taken, "reason": state.route_reason})
            emit("pipeline_completed", response.model_dump())
        return response

    async def run_pipeline_async(
        self,
        *,
        student_profile: Optional[StudentProfile] = None,
        resume_text: Optional[str] = None,
        target_role: Optional[str] = None,
        goal: str = "Analyze placement readiness and generate preparation plan.",
        engine: str = "auto",
        resume_fn: Optional[Callable[[], Any]] = None,
        job_fn: Optional[Callable[[], Any]] = None,
        eligibility_fn: Optional[Callable[[], Any]] = None,
        prep_fn: Optional[Callable[[], Any]] = None,
    ) -> CareerAnalyzeResponse:
        state, hook_list = self._build_steps(
            student_profile=student_profile,
            resume_text=resume_text,
            target_role=target_role,
            goal=goal,
            resume_fn=resume_fn,
            job_fn=job_fn,
            eligibility_fn=eligibility_fn,
            prep_fn=prep_fn,
        )
        if self._should_use_antigravity(engine):
            return await self._run_antigravity_path(state=state, hooks=hook_list[0], emit=None)
        return self._run_core(state=state, hooks=hook_list[0], emit=None)

    def run_pipeline(
        self,
        *,
        student_profile: Optional[StudentProfile] = None,
        resume_text: Optional[str] = None,
        target_role: Optional[str] = None,
        goal: str = "Analyze placement readiness and generate preparation plan.",
        engine: str = "auto",
        resume_fn: Optional[Callable[[], Any]] = None,
        job_fn: Optional[Callable[[], Any]] = None,
        eligibility_fn: Optional[Callable[[], Any]] = None,
        prep_fn: Optional[Callable[[], Any]] = None,
    ) -> CareerAnalyzeResponse:
        state, hook_list = self._build_steps(
            student_profile=student_profile,
            resume_text=resume_text,
            target_role=target_role,
            goal=goal,
            resume_fn=resume_fn,
            job_fn=job_fn,
            eligibility_fn=eligibility_fn,
            prep_fn=prep_fn,
        )
        if self._should_use_antigravity(engine):
            return asyncio.run(
                self._run_antigravity_path(state=state, hooks=hook_list[0], emit=None)
            )
        return self._run_core(state=state, hooks=hook_list[0], emit=None)

    async def stream_pipeline(
        self,
        *,
        student_profile: Optional[StudentProfile] = None,
        resume_text: Optional[str] = None,
        target_role: Optional[str] = None,
        goal: str = "Analyze placement readiness and generate preparation plan.",
        engine: str = "auto",
        pace_ms: int = 0,
    ) -> AsyncIterator[tuple[str, dict[str, Any]]]:
        events: list[tuple[str, dict[str, Any]]] = []
        state, hook_list = self._build_steps(
            student_profile=student_profile,
            resume_text=resume_text,
            target_role=target_role,
            goal=goal,
        )
        if self._should_use_antigravity(engine):
            queue: asyncio.Queue[Optional[tuple[str, dict[str, Any]]]] = asyncio.Queue()

            async def _runner() -> None:
                try:
                    await self._run_antigravity_path(
                        state=state,
                        hooks=hook_list[0],
                        emit=lambda ev, payload: queue.put_nowait((ev, payload)),
                    )
                finally:
                    await queue.put(None)

            task = asyncio.create_task(_runner())
            while True:
                item = await queue.get()
                if item is None:
                    break
                ev_name, payload = item
                yield ev_name, payload
                if pace_ms > 0 and ev_name in ("agent_started", "agent_completed", "route_decision"):
                    await asyncio.sleep(pace_ms / 1000.0)
            await task
            return

        self._run_core(
            state=state,
            hooks=hook_list[0],
            emit=lambda ev, payload: events.append((ev, payload)),
        )
        for ev_name, payload in events:
            yield ev_name, payload
            if pace_ms > 0 and ev_name in ("agent_started", "agent_completed", "route_decision"):
                await asyncio.sleep(pace_ms / 1000.0)


orchestrator = CareerPilotOrchestrator()
