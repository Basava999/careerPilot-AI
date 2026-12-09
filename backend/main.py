"""FastAPI entrypoint for CareerPilot AI multi-agent placement system."""

from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
from typing import Any, Optional

from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response, StreamingResponse

from agents.eligibility_agent import (
    compute_skill_gaps_and_radar,
    evaluate_all_jobs,
    simulate_what_if,
)
from agents.job_agent import get_available_roles, search_jobs
from agents.orchestrator import orchestrator
from agents.preparation_agent import (
    evaluate_interview_answer,
    generate_roadmap,
    get_interview_questions,
)
from agents.resume_agent import analyze_resume_text, compute_resume_strength
from schemas import (
    CareerAnalyzeRequest,
    EligibilityCheckRequest,
    JobSearchRequest,
    InterviewFeedbackRequest,
    ResumeAnalyzeRequest,
    ResumeUploadResponse,
    RoadmapGenerateRequest,
    StudentProfile,
    TaskUpdateRequest,
    WhatIfRequest,
)
from services.antigravity_service import get_antigravity_status
from services.database import (
    get_active_student,
    get_agent_logs,
    get_all_jobs,
    get_interview_history,
    get_latest_analysis_payload,
    get_latest_roadmap,
    get_recent_analyses,
    init_db,
    load_demo_student,
    reset_demo_data,
    save_interview_session,
    save_roadmap,
    save_student_profile,
    update_task_completion,
)
from services.gemini_service import get_mode_info
from services.pdf_service import PDFExtractionError, extract_text_from_pdf
from services.report_service import generate_career_report_pdf


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="CareerPilot AI API",
    description="Multi-Agent AI Career Guidance & Placement Preparation System",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(PDFExtractionError)
async def pdf_error_handler(_request: Request, exc: PDFExtractionError):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": True,
            "code": exc.code,
            "message": exc.message,
        },
    )


@app.exception_handler(HTTPException)
async def http_error_handler(_request: Request, exc: HTTPException):
    detail = exc.detail
    if isinstance(detail, dict):
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": True, **detail},
        )
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": True, "code": f"HTTP_{exc.status_code}", "message": str(detail)},
    )


def _compute_profile_completion(student: Optional[StudentProfile]) -> int:
    if student is None:
        return 0
    checks = [
        bool(student.name),
        bool(student.degree),
        bool(student.branch),
        student.cgpa is not None,
        student.backlogs is not None,
        len(student.skills) >= 3,
        len(student.projects) >= 1,
        bool(student.preferred_role),
    ]
    return int(round((sum(1 for c in checks if c) / len(checks)) * 100))


def _resolve_student(provided: Optional[StudentProfile]) -> StudentProfile:
    if provided is not None:
        return provided
    active = get_active_student()
    if active is None:
        raise HTTPException(
            status_code=404,
            detail={
                "code": "NO_STUDENT_PROFILE",
                "message": "No student profile found. Upload a resume or click 'Load Demo Student' first.",
            },
        )
    return active


@app.get("/api/health")
def health_check():
    mode_info = get_mode_info()
    return {
        "status": "ok",
        "service": "CareerPilot AI",
        "jobs_seeded": len(get_all_jobs()),
        **mode_info,
        "antigravity_sdk": get_antigravity_status(),
    }


@app.get("/api/antigravity/info")
def antigravity_info():
    return get_antigravity_status()


@app.get("/api/student/current")
def get_current_student():
    student = get_active_student()
    if student is None:
        return {"student": None, "resume_strength": None}
    return {
        "student": student.model_dump(),
        "resume_strength": compute_resume_strength(student).model_dump(),
    }


@app.put("/api/student")
def update_student_profile(profile: StudentProfile):
    saved = save_student_profile(profile.model_copy(update={"is_verified": True}))
    strength = compute_resume_strength(saved)
    return {"student": saved.model_dump(), "resume_strength": strength.model_dump()}


@app.post("/api/demo/load")
def load_demo():
    student = load_demo_student()
    strength = compute_resume_strength(student)
    return {
        "message": "Demo student 'Arun' loaded into active profile.",
        "student": student.model_dump(),
        "resume_strength": strength.model_dump(),
    }


@app.post("/api/demo/reset")
def reset_demo():
    result = reset_demo_data()
    return result


@app.post("/api/resume/upload", response_model=ResumeUploadResponse)
async def upload_resume(
    file: UploadFile = File(...),
    preferred_role: Optional[str] = Form("Python Developer"),
):
    file_bytes = await file.read()
    extracted = extract_text_from_pdf(file_bytes, file.filename or "resume.pdf")
    profile, used_fallback = analyze_resume_text(
        extracted.raw_text,
        filename=extracted.filename,
        preferred_role=preferred_role,
    )
    saved = save_student_profile(profile)
    strength = compute_resume_strength(saved)
    return ResumeUploadResponse(
        filename=extracted.filename,
        page_count=extracted.page_count,
        char_count=extracted.char_count,
        raw_text=extracted.raw_text,
        student_profile=saved,
        resume_strength=strength,
        extraction_mode=saved.extraction_mode,
        used_fallback=used_fallback,
    )


@app.post("/api/resume/analyze")
def analyze_resume_raw(req: ResumeAnalyzeRequest):
    profile, used_fallback = analyze_resume_text(
        req.raw_text,
        filename=req.filename,
        preferred_role=req.preferred_role,
    )
    saved = save_student_profile(profile)
    strength = compute_resume_strength(saved)
    return {
        "student_profile": saved.model_dump(),
        "resume_strength": strength.model_dump(),
        "used_fallback": used_fallback,
    }


@app.get("/api/jobs")
def list_jobs(role: Optional[str] = Query(default=None)):
    jobs = search_jobs(target_role=role)
    student = get_active_student()
    if student is not None:
        elig_map = {e.job_id: e.model_dump() for e in evaluate_all_jobs(student, jobs)}
    else:
        elig_map = {}

    enriched = []
    for job in jobs:
        d = job.model_dump()
        d["eligibility"] = elig_map.get(job.id)
        enriched.append(d)

    return {
        "jobs": enriched,
        "roles": get_available_roles(),
        "total": len(enriched),
        "is_fictional_demo": True,
    }


@app.post("/api/jobs/search")
def search_jobs_endpoint(req: JobSearchRequest):
    jobs = search_jobs(
        target_role=req.role,
        query=req.query,
        branch=req.branch,
        max_min_cgpa=req.max_min_cgpa,
    )
    student = get_active_student()
    elig_map = (
        {e.job_id: e for e in evaluate_all_jobs(student, jobs)}
        if student is not None
        else {}
    )
    enriched = []
    for job in jobs:
        elig = elig_map.get(job.id)
        if req.only_eligible and (elig is None or not elig.eligible):
            continue
        d = job.model_dump()
        d["eligibility"] = elig.model_dump() if elig else None
        enriched.append(d)

    return {"jobs": enriched, "total": len(enriched), "is_fictional_demo": True}


@app.post("/api/eligibility/check")
def check_eligibility(req: EligibilityCheckRequest):
    student = _resolve_student(req.student_profile)
    jobs = search_jobs(target_role=req.target_role)
    results = evaluate_all_jobs(student, jobs)
    gaps, radar = compute_skill_gaps_and_radar(student, jobs, results)
    eligible_count = sum(1 for r in results if r.eligible)
    avg_match = (
        round(sum(r.skill_match_percentage for r in results) / len(results), 1)
        if results
        else 0.0
    )
    return {
        "student": student.model_dump(),
        "results": [r.model_dump() for r in results],
        "eligible_count": eligible_count,
        "total_checked": len(results),
        "average_skill_match": avg_match,
        "skill_gaps": [g.model_dump() for g in gaps],
        "skill_radar": [p.model_dump() for p in radar],
    }


@app.post("/api/eligibility/simulate")
def simulate_eligibility(req: WhatIfRequest):
    student = _resolve_student(req.student_profile)
    jobs = get_all_jobs()
    sim = simulate_what_if(student, req.overrides, jobs)
    return sim.model_dump()


@app.post("/api/career/analyze")
async def run_career_analysis(req: CareerAnalyzeRequest):
    result = await orchestrator.run_pipeline_async(
        student_profile=req.student_profile,
        resume_text=req.resume_text,
        target_role=req.target_role,
        goal=req.goal,
        engine=req.engine,
    )
    return result.model_dump()


@app.get("/api/career/stream")
async def stream_career_analysis(
    target_role: Optional[str] = Query(default="All"),
    goal: str = Query(
        default="Evaluate eligibility, uncover skill gaps, and build an actionable placement roadmap."
    ),
    engine: str = Query(default="auto"),
    pace_ms: int = Query(default=180, ge=0, le=1000),
):
    async def event_generator():
        async for ev_name, payload in orchestrator.stream_pipeline(
            target_role=target_role,
            goal=goal,
            engine=engine,
            pace_ms=pace_ms,
        ):
            data_str = json.dumps(payload)
            yield f"event: {ev_name}\ndata: {data_str}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/roadmap/generate")
def generate_roadmap_endpoint(req: RoadmapGenerateRequest):
    student = get_active_student() if req.student_profile is None else req.student_profile
    role = (
        req.target_role
        or (student.preferred_role if student else None)
        or "Python Developer"
    )
    jobs = search_jobs(target_role=role)
    if student is not None:
        elig = evaluate_all_jobs(student, jobs)
        gaps, _ = compute_skill_gaps_and_radar(student, jobs, elig)
    else:
        elig = []
        gaps = []

    rm, used_fb = generate_roadmap(
        student=student,
        target_role=role,
        skill_gaps=gaps,
        eligibility_results=elig,
        route_context="direct_generation",
    )
    saved = save_roadmap(rm, student.id if student else None)
    return {"roadmap": saved.model_dump(), "used_fallback": used_fb}


@app.get("/api/roadmap/latest")
def get_roadmap_latest():
    rm = get_latest_roadmap()
    return {"roadmap": rm.model_dump() if rm else None}


@app.patch("/api/roadmap/tasks/{task_id}")
def toggle_roadmap_task(task_id: str, body: TaskUpdateRequest):
    updated = update_task_completion(task_id, body.completed)
    if updated is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "TASK_NOT_FOUND", "message": f"Task '{task_id}' not found."},
        )
    return {"roadmap": updated.model_dump()}


@app.get("/api/interview/questions")
def list_interview_questions(
    role: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
):
    student = get_active_student()
    missing: list[str] = []
    if student is not None:
        jobs = search_jobs(target_role=role)
        elig = evaluate_all_jobs(student, jobs)
        gaps, _ = compute_skill_gaps_and_radar(student, jobs, elig)
        missing = [g.skill for g in gaps if not g.student_has]

    questions = get_interview_questions(
        target_role=role,
        category=category,
        missing_skills=missing,
    )
    history = get_interview_history()
    return {
        "questions": [q.model_dump() for q in questions],
        "history": history,
    }


@app.post("/api/interview/feedback")
def submit_interview_feedback(req: InterviewFeedbackRequest):
    student = get_active_student()
    feedback, _ = evaluate_interview_answer(
        question_id=req.question_id,
        question_text=req.question_text,
        category=req.category,
        target_role=req.target_role,
        key_concepts=req.key_concepts,
        model_answer=req.model_answer,
        user_answer=req.user_answer,
    )
    save_interview_session(
        session_id=feedback.session_id,
        student_id=student.id if student else None,
        question_id=req.question_id,
        question_text=req.question_text,
        category=req.category,
        target_role=req.target_role,
        user_answer=req.user_answer,
        score=feedback.score,
        mode=feedback.mode,
        feedback=feedback.model_dump(),
        created_at=feedback.created_at,
    )
    return {
        "feedback": feedback.model_dump(),
        "history": get_interview_history(),
    }


@app.get("/api/report/pdf")
def download_report_pdf():
    student = _resolve_student(None)
    jobs = get_all_jobs()
    elig = evaluate_all_jobs(student, jobs)
    gaps, _ = compute_skill_gaps_and_radar(student, jobs, elig)
    strength = compute_resume_strength(student)
    roadmap = get_latest_roadmap()
    mode_info = get_mode_info()

    pdf_bytes = generate_career_report_pdf(
        student=student,
        resume_strength=strength,
        eligibility_results=elig,
        skill_gaps=gaps,
        roadmap=roadmap,
        mode=str(mode_info["mode"]),
    )
    filename = f"CareerPilot_Report_{(student.name or 'Student').replace(' ', '_')}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/agents/status")
def get_agents_status():
    latest = get_latest_analysis_payload()
    if latest is None:
        from agents.state import default_agent_statuses

        return {
            "has_run": False,
            "run_id": None,
            "route_taken": None,
            "route_reason": None,
            "agent_statuses": [s.model_dump() for s in default_agent_statuses()],
            "state_diffs": [],
        }
    return {
        "has_run": True,
        "run_id": latest.get("run_id"),
        "route_taken": latest.get("route_taken"),
        "route_reason": latest.get("route_reason"),
        "mode": latest.get("mode"),
        "agent_statuses": latest.get("agent_statuses", []),
        "state_diffs": latest.get("state_diffs", []),
    }


@app.get("/api/agents/logs")
def list_agent_logs(run_id: Optional[str] = Query(default=None), limit: int = Query(default=100, le=500)):
    logs = get_agent_logs(limit=limit, run_id=run_id)
    return {"logs": [l.model_dump() for l in logs], "total": len(logs)}


@app.get("/api/dashboard/stats")
def get_dashboard_stats():
    student = get_active_student()
    all_jobs = get_all_jobs()
    mode_info = get_mode_info()
    recent = get_recent_analyses(limit=6)

    if student is None:
        return {
            "has_profile": False,
            "profile_completion_pct": 0,
            "resume_strength_score": 0,
            "total_jobs_available": len(all_jobs),
            "total_jobs_analyzed": 0,
            "eligible_opportunities": 0,
            "average_skill_match": 0.0,
            "readiness_score": 0,
            "top_missing_skills": [],
            "role_match_summary": [],
            "recent_analyses": recent,
            "recommended_actions": [
                "Upload your PDF resume or click 'Load Demo Student' to evaluate eligibility across 20 fictional placements."
            ],
            "mode": str(mode_info["mode"]),
            "gemini_model": str(mode_info["gemini_model"]),
        }

    strength = compute_resume_strength(student)
    elig = evaluate_all_jobs(student, all_jobs)
    gaps, _ = compute_skill_gaps_and_radar(student, all_jobs, elig)
    eligible_count = sum(1 for e in elig if e.eligible)
    avg_match = round(sum(e.skill_match_percentage for e in elig) / max(len(elig), 1), 1)
    profile_pct = _compute_profile_completion(student)
    readiness = min(
        100,
        int(round(0.35 * strength.score + 0.45 * avg_match + 0.20 * (eligible_count / max(len(elig), 1) * 100))),
    )

    role_buckets: dict[str, list[float]] = {}
    role_elig: dict[str, int] = {}
    for res in elig:
        role_buckets.setdefault(res.role, []).append(res.skill_match_percentage)
        role_elig[res.role] = role_elig.get(res.role, 0) + (1 if res.eligible else 0)

    role_summary = [
        {
            "role": role_name,
            "avg_match": round(sum(vals) / len(vals), 1),
            "eligible": role_elig.get(role_name, 0),
            "total": len(vals),
        }
        for role_name, vals in role_buckets.items()
    ]

    missing_gaps = [g for g in gaps if not g.student_has]
    actions: list[str] = []
    if missing_gaps:
        actions.append(
            f"Close top gap '{missing_gaps[0].skill}' (required by {missing_gaps[0].demand_count} fictional companies)."
        )
    if eligible_count > 0:
        best = next(e for e in elig if e.eligible)
        actions.append(f"Prepare for {best.company_name} ({best.role}, {best.skill_match_percentage:.0f}% match).")
    if strength.tips:
        actions.append(strength.tips[0].message)

    return {
        "has_profile": True,
        "profile_completion_pct": profile_pct,
        "resume_strength_score": strength.score,
        "total_jobs_available": len(all_jobs),
        "total_jobs_analyzed": len(elig),
        "eligible_opportunities": eligible_count,
        "average_skill_match": avg_match,
        "readiness_score": readiness,
        "top_missing_skills": [g.model_dump() for g in missing_gaps[:6]],
        "role_match_summary": role_summary,
        "recent_analyses": recent,
        "recommended_actions": actions,
        "mode": str(mode_info["mode"]),
        "gemini_model": str(mode_info["gemini_model"]),
        "latest_analysis": get_latest_analysis_payload(),
    }
