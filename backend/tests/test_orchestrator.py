"""Tests for Agent 5 (Orchestrator): routing, retry-once, state diffs, and logs."""

import pytest

from agents.orchestrator import orchestrator
from schemas import StudentProfile
from services.database import init_db, load_demo_student


@pytest.fixture()
def isolated_db(tmp_path):
    db_file = tmp_path / "test_orch.db"
    init_db(db_file)
    return db_file


def test_orchestrator_standard_pipeline_with_demo_student(isolated_db):
    load_demo_student()
    result = orchestrator.run_pipeline(target_role="Python Developer")

    assert result.route_taken == "standard_pipeline"
    assert result.student_profile is not None
    assert result.student_profile.name == "Arun"
    assert len(result.agent_statuses) == 5
    assert all(a.status == "completed" for a in result.agent_statuses)
    assert all(a.duration_ms is not None and a.duration_ms >= 0 for a in result.agent_statuses)
    assert len(result.state_diffs) == 4
    assert len(result.execution_logs) >= 8
    assert result.preparation_plan is not None
    assert len(result.preparation_plan.seven_day_plan) == 7

    company_a = next(e for e in result.eligibility_results if e.company_name == "Company A")
    assert company_a.skill_match_percentage == 75.0
    assert company_a.eligible is True


def test_orchestrator_ask_for_resume_branch(isolated_db):
    # No active student in isolated_db and no resume_text provided
    result = orchestrator.run_pipeline(student_profile=None, resume_text=None)

    assert result.route_taken == "ask_for_resume_branch"
    assert result.student_profile is None
    statuses = {a.agent_id: a.status for a in result.agent_statuses}
    assert statuses["orchestrator"] == "completed"
    assert statuses["resume_agent"] == "skipped"
    assert statuses["job_agent"] == "skipped"


def test_orchestrator_closest_gap_branch(isolated_db):
    # Student with 0 eligible jobs triggers closest_gap_branch
    low_cgpa_student = StudentProfile(
        id="low-1",
        name="Meera",
        degree="BE",
        branch="Civil Engineering",
        cgpa=5.8,
        backlogs=3,
        skills=["Python"],
    )
    result = orchestrator.run_pipeline(student_profile=low_cgpa_student, target_role="All")

    assert result.eligible_count == 0
    assert result.route_taken == "closest_gap_branch"
    assert len(result.closest_gap_recommendations) == 3
    assert result.preparation_plan is not None
    assert result.preparation_plan.route_context == "closest_gap_branch"


def test_orchestrator_retries_transient_failure_once(isolated_db):
    load_demo_student()
    attempts = {"count": 0}

    def flaky_job_step():
        attempts["count"] += 1
        if attempts["count"] == 1:
            raise RuntimeError("Transient job lookup hiccup")
        from agents.job_agent import search_jobs

        jobs = search_jobs(target_role="Python Developer")
        return jobs

    # Note: job_fn hook must populate state if overriding; test retry wrapper directly via _execute_with_retry
    from agents.state import SharedWorkflowState

    state = SharedWorkflowState(run_id="retry-test")
    res, meta = orchestrator._execute_with_retry(
        state,
        agent_id="job_agent",
        agent_name="Job Research Agent",
        input_payload={"target_role": "Python Developer"},
        fn=flaky_job_step,
        summarize_output=lambda jobs: (f"Recovered {len(jobs)} jobs", {"count": len(jobs)}),
    )
    assert attempts["count"] == 2
    assert meta["retries"] == 1
    assert len(res) == 3
    assert any(l.event_type == "agent_retrying" for l in state.execution_logs)


def test_orchestrator_gemini_fallback_branch(isolated_db, monkeypatch):
    from services.gemini_service import GeminiFallbackError
    import agents.preparation_agent as prep_mod

    load_demo_student()
    monkeypatch.setattr(prep_mod, "is_gemini_available", lambda: True)

    def _boom(**_kwargs):
        raise GeminiFallbackError("Simulated Gemini schema failure after retry")

    monkeypatch.setattr(prep_mod, "generate_structured", _boom)

    result = orchestrator.run_pipeline(target_role="Python Developer")
    assert result.used_fallback is True
    assert result.route_taken == "gemini_fallback_branch"
    assert result.preparation_plan is not None
    assert result.preparation_plan.mode == "offline_fallback"
    assert len(result.preparation_plan.seven_day_plan) == 7

