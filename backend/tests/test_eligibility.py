"""Deterministic tests for Agent 3 (Eligibility & Skill Matching Agent)."""

from pathlib import Path
import json

from agents.eligibility_agent import (
    evaluate_all_jobs,
    evaluate_job_eligibility,
    normalize_branch,
    normalize_skill,
    simulate_what_if,
)
from schemas import JobRecord, StudentProfile, WhatIfOverrides
from services.database import build_demo_student_profile

JOBS_PATH = Path(__file__).resolve().parent.parent / "data" / "jobs.json"


def _load_jobs() -> list[JobRecord]:
    raw = json.loads(JOBS_PATH.read_text(encoding="utf-8"))
    return [JobRecord(**item) for item in raw]


def test_company_a_arun_exact_case():
    jobs = _load_jobs()
    company_a = next(j for j in jobs if j.company_name == "Company A")
    arun = build_demo_student_profile()

    result = evaluate_job_eligibility(arun, company_a)

    assert result.branch_eligible is True
    assert result.cgpa_eligible is True
    assert result.backlogs_eligible is True
    assert result.matched_skills == ["Python", "SQL", "Flask"]
    assert result.missing_skills == ["DSA"]
    assert result.skill_match_percentage == 75.0
    assert result.eligible is True


def test_skill_alias_normalization():
    assert normalize_skill("ML") == "Machine Learning"
    assert normalize_skill("dl") == "Deep Learning"
    assert normalize_skill("Data Structures and Algorithms") == "DSA"
    assert normalize_skill("cpp") == "C++"
    assert normalize_skill("postgres") == "SQL"

    jobs = _load_jobs()
    ml_job = next(j for j in jobs if j.id == "job-016")  # NeuroScale Systems
    student = StudentProfile(
        name="Test Student",
        degree="BE",
        branch="AI & DS",
        cgpa=8.0,
        backlogs=0,
        skills=["py", "postgres", "ML", "tf"],
    )
    res = evaluate_job_eligibility(student, ml_job)
    assert res.skill_match_percentage == 100.0
    assert res.eligible is True
    assert len(res.alias_matches) == 4


def test_strict_branch_rejection_never_assumes_unlisted():
    jobs = _load_jobs()
    # ApexGrid Corp accepts ONLY ["CS", "IT"]
    apex = next(j for j in jobs if j.id == "job-007")
    arun = build_demo_student_profile()  # AI & DS

    res = evaluate_job_eligibility(arun, apex)
    assert res.branch_eligible is False
    assert res.eligible is False
    assert "not in accepted branches" in res.criteria_breakdown[0].reason

    # Unlisted branch like Biotechnology must also fail
    bio = arun.model_copy(update={"branch": "Biotechnology"})
    res_bio = evaluate_job_eligibility(bio, apex)
    assert res_bio.branch_eligible is False
    assert res_bio.eligible is False


def test_missing_or_null_fields_handled_safely():
    jobs = _load_jobs()
    company_a = next(j for j in jobs if j.company_name == "Company A")
    incomplete = StudentProfile(name="Incomplete", skills=["Python"])

    res = evaluate_job_eligibility(incomplete, company_a)
    assert res.branch_eligible is False
    assert res.cgpa_eligible is False
    assert res.backlogs_eligible is False
    assert res.eligible is False
    assert res.skill_match_percentage == 25.0


def test_what_if_simulator_adding_dsa_unlocks_four_jobs():
    jobs = _load_jobs()
    arun = build_demo_student_profile()

    sim = simulate_what_if(
        arun,
        WhatIfOverrides(skills=list(arun.skills) + ["DSA"]),
        jobs,
    )
    assert sim.baseline_eligible_count == 5
    assert sim.simulated_eligible_count == 9
    assert sim.delta_eligible == 4
    assert len(sim.newly_unlocked_jobs) == 4

    # Baseline insight should recommend DSA unlocking 4 jobs
    base_sim = simulate_what_if(arun, WhatIfOverrides(), jobs)
    dsa_insight = next(i for i in base_sim.skill_unlock_insights if i.skill == "DSA")
    assert dsa_insight.jobs_unlocked == 4
    assert "unlock 4 more jobs" in dsa_insight.message


def test_branch_aliases():
    assert normalize_branch("Artificial Intelligence and Data Science") == "AI & DS"
    assert normalize_branch("Computer Science and Engineering") == "CS"
    assert normalize_branch("Information Technology") == "IT"
    assert normalize_branch(None) is None
    assert len(_load_jobs()) == 20
    assert len(evaluate_all_jobs(build_demo_student_profile(), _load_jobs())) == 20
