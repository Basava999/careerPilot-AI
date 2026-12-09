"""SQLite database initialization, seeding, and persistence helpers."""

from __future__ import annotations

import json
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator, Optional

from schemas import (
    ConfidenceScores,
    ExecutionLogEntry,
    JobRecord,
    RoadmapResponse,
    RoadmapTask,
    SkillGapItem,
    StudentProfile,
)

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_JOBS_PATH = BASE_DIR / "data" / "jobs.json"
DEFAULT_DB_PATH = BASE_DIR / "data" / "careerpilot.db"

_current_db_path: Path = Path(os.getenv("DATABASE_PATH", str(DEFAULT_DB_PATH)))
if not _current_db_path.is_absolute():
    _current_db_path = BASE_DIR / _current_db_path


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def set_db_path(path: str | Path) -> None:
    global _current_db_path
    _current_db_path = Path(path)


def get_db_path() -> Path:
    return _current_db_path


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), check_same_thread=False, timeout=15.0)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Optional[str | Path] = None) -> None:
    if db_path is not None:
        set_db_path(db_path)

    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS students (
                id TEXT PRIMARY KEY,
                name TEXT,
                email TEXT,
                degree TEXT,
                branch TEXT,
                cgpa REAL,
                backlogs INTEGER,
                skills_json TEXT NOT NULL DEFAULT '[]',
                projects_json TEXT NOT NULL DEFAULT '[]',
                internships_json TEXT NOT NULL DEFAULT '[]',
                certifications_json TEXT NOT NULL DEFAULT '[]',
                preferred_role TEXT DEFAULT 'Python Developer',
                raw_text_preview TEXT,
                source_filename TEXT,
                extraction_mode TEXT DEFAULT 'manual',
                confidence_json TEXT NOT NULL DEFAULT '{}',
                is_verified INTEGER NOT NULL DEFAULT 0,
                is_demo INTEGER NOT NULL DEFAULT 0,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                company_name TEXT NOT NULL,
                role TEXT NOT NULL,
                accepted_branches_json TEXT NOT NULL,
                min_cgpa REAL NOT NULL,
                max_backlogs INTEGER NOT NULL,
                required_skills_json TEXT NOT NULL,
                preferred_skills_json TEXT NOT NULL DEFAULT '[]',
                min_skill_match_pct REAL NOT NULL DEFAULT 50.0,
                package_lpa REAL NOT NULL DEFAULT 8.0,
                location TEXT NOT NULL DEFAULT 'Bengaluru',
                experience_level TEXT NOT NULL DEFAULT 'Fresher / 0-1 yrs',
                description TEXT NOT NULL DEFAULT '',
                is_fictional_demo INTEGER NOT NULL DEFAULT 1,
                disclaimer TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS analyses (
                run_id TEXT PRIMARY KEY,
                student_id TEXT,
                goal TEXT NOT NULL,
                target_role TEXT NOT NULL,
                mode TEXT NOT NULL,
                used_fallback INTEGER NOT NULL DEFAULT 0,
                route_taken TEXT NOT NULL,
                route_reason TEXT NOT NULL,
                eligible_count INTEGER NOT NULL DEFAULT 0,
                total_jobs INTEGER NOT NULL DEFAULT 0,
                average_skill_match REAL NOT NULL DEFAULT 0.0,
                resume_strength_score INTEGER NOT NULL DEFAULT 0,
                payload_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS skill_gaps (
                id TEXT PRIMARY KEY,
                run_id TEXT NOT NULL,
                student_id TEXT,
                skill TEXT NOT NULL,
                demand_count INTEGER NOT NULL,
                priority TEXT NOT NULL,
                companies_json TEXT NOT NULL,
                student_has INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS roadmaps (
                id TEXT PRIMARY KEY,
                student_id TEXT,
                target_role TEXT NOT NULL,
                mode TEXT NOT NULL,
                route_context TEXT NOT NULL DEFAULT 'standard',
                total_estimated_minutes INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS task_progress (
                id TEXT PRIMARY KEY,
                roadmap_id TEXT NOT NULL,
                plan_type TEXT NOT NULL,
                day_label TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                focus_skill TEXT NOT NULL,
                estimated_minutes INTEGER NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                completed_at TEXT,
                sort_order INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (roadmap_id) REFERENCES roadmaps(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS interview_sessions (
                id TEXT PRIMARY KEY,
                student_id TEXT,
                question_id TEXT NOT NULL,
                question_text TEXT NOT NULL,
                category TEXT NOT NULL,
                target_role TEXT NOT NULL,
                user_answer TEXT NOT NULL,
                score INTEGER NOT NULL,
                mode TEXT NOT NULL,
                feedback_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS agent_logs (
                id TEXT PRIMARY KEY,
                run_id TEXT NOT NULL,
                timestamp TEXT NOT NULL,
                agent_id TEXT NOT NULL,
                agent_name TEXT NOT NULL,
                event_type TEXT NOT NULL,
                message TEXT NOT NULL,
                duration_ms REAL,
                metadata_json TEXT NOT NULL DEFAULT '{}'
            );
            """
        )

    seed_jobs_if_empty()


def seed_jobs_if_empty(force: bool = False) -> int:
    if not DEFAULT_JOBS_PATH.exists():
        return 0
    jobs_data = json.loads(DEFAULT_JOBS_PATH.read_text(encoding="utf-8"))
    with get_connection() as conn:
        count = conn.execute("SELECT COUNT(*) FROM jobs").fetchone()[0]
        if count > 0 and not force:
            return count
        if force:
            conn.execute("DELETE FROM jobs")
        for job in jobs_data:
            conn.execute(
                """
                INSERT OR REPLACE INTO jobs (
                    id, company_name, role, accepted_branches_json, min_cgpa,
                    max_backlogs, required_skills_json, preferred_skills_json,
                    min_skill_match_pct, package_lpa, location, experience_level,
                    description, is_fictional_demo, disclaimer
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    job["id"],
                    job["company_name"],
                    job["role"],
                    json.dumps(job["accepted_branches"]),
                    float(job["min_cgpa"]),
                    int(job["max_backlogs"]),
                    json.dumps(job["required_skills"]),
                    json.dumps(job.get("preferred_skills", [])),
                    float(job.get("min_skill_match_pct", 50.0)),
                    float(job.get("package_lpa", 8.0)),
                    job.get("location", "Bengaluru"),
                    job.get("experience_level", "Fresher / 0-1 yrs"),
                    job.get("description", ""),
                    1 if job.get("is_fictional_demo", True) else 0,
                    job.get(
                        "disclaimer",
                        "Fictional demonstration dataset - not an actual recruitment vacancy.",
                    ),
                ),
            )
    return len(jobs_data)


def get_all_jobs() -> list[JobRecord]:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM jobs ORDER BY id ASC").fetchall()
    return [
        JobRecord(
            id=r["id"],
            company_name=r["company_name"],
            role=r["role"],
            accepted_branches=json.loads(r["accepted_branches_json"]),
            min_cgpa=float(r["min_cgpa"]),
            max_backlogs=int(r["max_backlogs"]),
            required_skills=json.loads(r["required_skills_json"]),
            preferred_skills=json.loads(r["preferred_skills_json"]),
            min_skill_match_pct=float(r["min_skill_match_pct"]),
            package_lpa=float(r["package_lpa"]),
            location=r["location"],
            experience_level=r["experience_level"],
            description=r["description"],
            is_fictional_demo=bool(r["is_fictional_demo"]),
            disclaimer=r["disclaimer"],
        )
        for r in rows
    ]


def build_demo_student_profile() -> StudentProfile:
    return StudentProfile(
        id="student-demo-arun",
        name="Arun",
        email="arun.demo@careerpilot.local",
        degree="BE",
        branch="Artificial Intelligence and Data Science",
        cgpa=7.65,
        backlogs=0,
        skills=["Python", "C++", "Java", "SQL", "Flask"],
        projects=["InsightRural"],
        internships=[],
        certifications=[],
        preferred_role="Python Developer",
        raw_text_preview=(
            "Name: Arun\nDegree: BE\nBranch: Artificial Intelligence and Data Science\n"
            "CGPA: 7.65\nBacklogs: 0\nSkills: Python, C++, Java, SQL, Flask\n"
            "Projects: InsightRural"
        ),
        source_filename="demo_profile_arun.json",
        extraction_mode="demo_seed",
        confidence_scores=ConfidenceScores(
            name=1.0,
            degree=1.0,
            branch=1.0,
            cgpa=1.0,
            backlogs=1.0,
            skills=1.0,
            projects=1.0,
            internships=0.0,
            certifications=0.0,
        ),
        is_verified=True,
        is_demo=True,
        updated_at=utc_now_iso(),
    )


def save_student_profile(profile: StudentProfile) -> StudentProfile:
    now = utc_now_iso()
    student_id = profile.id or f"student-{uuid.uuid4().hex[:10]}"
    profile_to_save = profile.model_copy(update={"id": student_id, "updated_at": now})
    with get_connection() as conn:
        conn.execute("UPDATE students SET is_active = 0")
        conn.execute(
            """
            INSERT OR REPLACE INTO students (
                id, name, email, degree, branch, cgpa, backlogs,
                skills_json, projects_json, internships_json, certifications_json,
                preferred_role, raw_text_preview, source_filename, extraction_mode,
                confidence_json, is_verified, is_demo, is_active, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1,
                COALESCE((SELECT created_at FROM students WHERE id = ?), ?), ?)
            """,
            (
                student_id,
                profile_to_save.name,
                profile_to_save.email,
                profile_to_save.degree,
                profile_to_save.branch,
                profile_to_save.cgpa,
                profile_to_save.backlogs,
                json.dumps(profile_to_save.skills),
                json.dumps(profile_to_save.projects),
                json.dumps(profile_to_save.internships),
                json.dumps(profile_to_save.certifications),
                profile_to_save.preferred_role or "Python Developer",
                profile_to_save.raw_text_preview,
                profile_to_save.source_filename,
                profile_to_save.extraction_mode,
                profile_to_save.confidence_scores.model_dump_json(),
                1 if profile_to_save.is_verified else 0,
                1 if profile_to_save.is_demo else 0,
                student_id,
                now,
                now,
            ),
        )
    return profile_to_save


def get_active_student() -> Optional[StudentProfile]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM students WHERE is_active = 1 ORDER BY updated_at DESC LIMIT 1"
        ).fetchone()
    if row is None:
        return None
    conf_raw = json.loads(row["confidence_json"] or "{}")
    return StudentProfile(
        id=row["id"],
        name=row["name"],
        email=row["email"],
        degree=row["degree"],
        branch=row["branch"],
        cgpa=row["cgpa"],
        backlogs=row["backlogs"],
        skills=json.loads(row["skills_json"] or "[]"),
        projects=json.loads(row["projects_json"] or "[]"),
        internships=json.loads(row["internships_json"] or "[]"),
        certifications=json.loads(row["certifications_json"] or "[]"),
        preferred_role=row["preferred_role"] or "Python Developer",
        raw_text_preview=row["raw_text_preview"],
        source_filename=row["source_filename"],
        extraction_mode=row["extraction_mode"] or "manual",
        confidence_scores=ConfidenceScores(**conf_raw),
        is_verified=bool(row["is_verified"]),
        is_demo=bool(row["is_demo"]),
        updated_at=row["updated_at"],
    )


def load_demo_student() -> StudentProfile:
    return save_student_profile(build_demo_student_profile())


def save_analysis_record(
    *,
    run_id: str,
    student_id: Optional[str],
    goal: str,
    target_role: str,
    mode: str,
    used_fallback: bool,
    route_taken: str,
    route_reason: str,
    eligible_count: int,
    total_jobs: int,
    average_skill_match: float,
    resume_strength_score: int,
    payload: dict[str, Any],
    skill_gaps: list[SkillGapItem],
    logs: list[ExecutionLogEntry],
) -> None:
    now = utc_now_iso()
    with get_connection() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO analyses (
                run_id, student_id, goal, target_role, mode, used_fallback,
                route_taken, route_reason, eligible_count, total_jobs,
                average_skill_match, resume_strength_score, payload_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                run_id,
                student_id,
                goal,
                target_role,
                mode,
                1 if used_fallback else 0,
                route_taken,
                route_reason,
                eligible_count,
                total_jobs,
                average_skill_match,
                resume_strength_score,
                json.dumps(payload),
                now,
            ),
        )
        conn.execute("DELETE FROM skill_gaps WHERE run_id = ?", (run_id,))
        for gap in skill_gaps:
            conn.execute(
                """
                INSERT INTO skill_gaps (
                    id, run_id, student_id, skill, demand_count, priority,
                    companies_json, student_has, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    f"gap-{uuid.uuid4().hex[:10]}",
                    run_id,
                    student_id,
                    gap.skill,
                    gap.demand_count,
                    gap.priority,
                    json.dumps(gap.companies_requiring),
                    1 if gap.student_has else 0,
                    now,
                ),
            )
        conn.execute("DELETE FROM agent_logs WHERE run_id = ?", (run_id,))
        for log in logs:
            conn.execute(
                """
                INSERT INTO agent_logs (
                    id, run_id, timestamp, agent_id, agent_name, event_type,
                    message, duration_ms, metadata_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    log.id,
                    log.run_id,
                    log.timestamp,
                    log.agent_id,
                    log.agent_name,
                    log.event_type,
                    log.message,
                    log.duration_ms,
                    json.dumps(log.metadata),
                ),
            )


def get_latest_analysis_payload() -> Optional[dict[str, Any]]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT payload_json FROM analyses ORDER BY created_at DESC LIMIT 1"
        ).fetchone()
    if row is None:
        return None
    return json.loads(row["payload_json"])


def get_recent_analyses(limit: int = 8) -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT run_id, student_id, goal, target_role, mode, used_fallback,
                   route_taken, eligible_count, total_jobs, average_skill_match,
                   resume_strength_score, created_at
            FROM analyses
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [dict(r) for r in rows]


def save_roadmap(roadmap: RoadmapResponse, student_id: Optional[str]) -> RoadmapResponse:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO roadmaps (
                id, student_id, target_role, mode, route_context,
                total_estimated_minutes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                roadmap.id,
                student_id,
                roadmap.target_role,
                roadmap.mode,
                roadmap.route_context,
                roadmap.total_estimated_minutes,
                roadmap.created_at,
            ),
        )
        all_tasks = roadmap.seven_day_plan + roadmap.thirty_day_plan
        for idx, task in enumerate(all_tasks):
            conn.execute(
                """
                INSERT OR REPLACE INTO task_progress (
                    id, roadmap_id, plan_type, day_label, title, description,
                    focus_skill, estimated_minutes, completed, completed_at, sort_order
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    task.id,
                    roadmap.id,
                    task.plan_type,
                    task.day_label,
                    task.title,
                    task.description,
                    task.focus_skill,
                    task.estimated_minutes,
                    1 if task.completed else 0,
                    utc_now_iso() if task.completed else None,
                    idx,
                ),
            )
    return roadmap


def get_latest_roadmap() -> Optional[RoadmapResponse]:
    with get_connection() as conn:
        rm_row = conn.execute(
            "SELECT * FROM roadmaps ORDER BY created_at DESC LIMIT 1"
        ).fetchone()
        if rm_row is None:
            return None
        task_rows = conn.execute(
            "SELECT * FROM task_progress WHERE roadmap_id = ? ORDER BY sort_order ASC",
            (rm_row["id"],),
        ).fetchall()

    seven_day: list[RoadmapTask] = []
    thirty_day: list[RoadmapTask] = []
    completed_dates: set[str] = set()
    completed_count = 0

    for t in task_rows:
        done = bool(t["completed"])
        if done:
            completed_count += 1
            if t["completed_at"]:
                completed_dates.add(t["completed_at"][:10])
        task_obj = RoadmapTask(
            id=t["id"],
            plan_type=t["plan_type"],
            day_label=t["day_label"],
            title=t["title"],
            description=t["description"],
            focus_skill=t["focus_skill"],
            estimated_minutes=int(t["estimated_minutes"]),
            completed=done,
        )
        if t["plan_type"] == "7_day":
            seven_day.append(task_obj)
        else:
            thirty_day.append(task_obj)

    streak = max(len(completed_dates), 1 if completed_count > 0 else 0)
    return RoadmapResponse(
        id=rm_row["id"],
        target_role=rm_row["target_role"],
        mode=rm_row["mode"],
        route_context=rm_row["route_context"],
        seven_day_plan=seven_day,
        thirty_day_plan=thirty_day,
        total_estimated_minutes=int(rm_row["total_estimated_minutes"]),
        completed_count=completed_count,
        total_count=len(task_rows),
        streak_days=streak,
        created_at=rm_row["created_at"],
    )


def update_task_completion(task_id: str, completed: bool) -> Optional[RoadmapResponse]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT roadmap_id FROM task_progress WHERE id = ?", (task_id,)
        ).fetchone()
        if row is None:
            return None
        conn.execute(
            "UPDATE task_progress SET completed = ?, completed_at = ? WHERE id = ?",
            (1 if completed else 0, utc_now_iso() if completed else None, task_id),
        )
    return get_latest_roadmap()


def save_interview_session(
    *,
    session_id: str,
    student_id: Optional[str],
    question_id: str,
    question_text: str,
    category: str,
    target_role: str,
    user_answer: str,
    score: int,
    mode: str,
    feedback: dict[str, Any],
    created_at: str,
) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO interview_sessions (
                id, student_id, question_id, question_text, category,
                target_role, user_answer, score, mode, feedback_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                session_id,
                student_id,
                question_id,
                question_text,
                category,
                target_role,
                user_answer,
                score,
                mode,
                json.dumps(feedback),
                created_at,
            ),
        )


def get_interview_history(limit: int = 20) -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, question_id, question_text, category, target_role,
                   score, mode, feedback_json, created_at
            FROM interview_sessions
            ORDER BY created_at ASC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [
        {
            "session_id": r["id"],
            "question_id": r["question_id"],
            "question_text": r["question_text"],
            "category": r["category"],
            "target_role": r["target_role"],
            "score": r["score"],
            "mode": r["mode"],
            "feedback": json.loads(r["feedback_json"]),
            "created_at": r["created_at"],
        }
        for r in rows
    ]


def get_agent_logs(limit: int = 100, run_id: Optional[str] = None) -> list[ExecutionLogEntry]:
    with get_connection() as conn:
        if run_id:
            rows = conn.execute(
                "SELECT * FROM agent_logs WHERE run_id = ? ORDER BY timestamp ASC LIMIT ?",
                (run_id, limit),
            ).fetchall()
        else:
            latest = conn.execute(
                "SELECT run_id FROM agent_logs ORDER BY timestamp DESC LIMIT 1"
            ).fetchone()
            if latest is None:
                return []
            rows = conn.execute(
                "SELECT * FROM agent_logs WHERE run_id = ? ORDER BY timestamp ASC LIMIT ?",
                (latest["run_id"], limit),
            ).fetchall()

    return [
        ExecutionLogEntry(
            id=r["id"],
            run_id=r["run_id"],
            timestamp=r["timestamp"],
            agent_id=r["agent_id"],
            agent_name=r["agent_name"],
            event_type=r["event_type"],
            message=r["message"],
            duration_ms=r["duration_ms"],
            metadata=json.loads(r["metadata_json"] or "{}"),
        )
        for r in rows
    ]


def reset_demo_data() -> dict[str, Any]:
    with get_connection() as conn:
        conn.execute("DELETE FROM task_progress")
        conn.execute("DELETE FROM roadmaps")
        conn.execute("DELETE FROM skill_gaps")
        conn.execute("DELETE FROM analyses")
        conn.execute("DELETE FROM interview_sessions")
        conn.execute("DELETE FROM agent_logs")
        conn.execute("DELETE FROM students")
    job_count = seed_jobs_if_empty(force=True)
    return {"status": "reset_complete", "jobs_seeded": job_count}
