"""End-to-end FastAPI API integration tests."""

from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from main import app
from services.database import init_db

SAMPLE_PDF = Path(__file__).resolve().parent.parent / "data" / "sample_resume_arun.pdf"


@pytest.fixture()
def client(tmp_path):
    init_db(tmp_path / "test_api.db")
    with TestClient(app) as c:
        yield c


def test_health_and_jobs_endpoints(client):
    health = client.get("/api/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["jobs_seeded"] == 20
    assert body["mode"] in ("offline_demo", "gemini_ai")

    jobs_resp = client.get("/api/jobs")
    assert jobs_resp.status_code == 200
    assert jobs_resp.json()["total"] == 20
    assert jobs_resp.json()["is_fictional_demo"] is True


def test_demo_load_analyze_stream_simulate_roadmap_interview_and_pdf(client):
    # 1. Load demo student
    load_resp = client.post("/api/demo/load")
    assert load_resp.status_code == 200
    assert load_resp.json()["student"]["name"] == "Arun"

    # 2. Run full career analysis
    analyze_resp = client.post("/api/career/analyze", json={"target_role": "All"})
    assert analyze_resp.status_code == 200
    analysis = analyze_resp.json()
    assert analysis["eligible_count"] == 5
    company_a = next(
        e for e in analysis["eligibility_results"] if e["company_name"] == "Company A"
    )
    assert company_a["skill_match_percentage"] == 75.0
    assert company_a["eligible"] is True

    # 3. SSE Stream endpoint
    with client.stream("GET", "/api/career/stream?target_role=Python%20Developer&pace_ms=0") as stream:
        assert stream.status_code == 200
        raw_sse = "".join(stream.iter_text())
    assert "event: pipeline_started" in raw_sse
    assert "event: agent_completed" in raw_sse
    assert "event: pipeline_completed" in raw_sse

    # 4. What-If Simulation (+DSA unlocks 4 jobs)
    sim_resp = client.post(
        "/api/eligibility/simulate",
        json={"overrides": {"skills": ["Python", "C++", "Java", "SQL", "Flask", "DSA"]}},
    )
    assert sim_resp.status_code == 200
    assert sim_resp.json()["delta_eligible"] == 4

    # 5. Roadmap task toggle persistence
    rm_resp = client.get("/api/roadmap/latest")
    assert rm_resp.status_code == 200
    first_task = rm_resp.json()["roadmap"]["seven_day_plan"][0]
    patch_resp = client.patch(
        f"/api/roadmap/tasks/{first_task['id']}", json={"completed": True}
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["roadmap"]["completed_count"] == 1

    # 6. Interview questions & feedback
    q_resp = client.get("/api/interview/questions?role=Python%20Developer")
    assert q_resp.status_code == 200
    q = q_resp.json()["questions"][0]
    fb_resp = client.post(
        "/api/interview/feedback",
        json={
            "question_id": q["id"],
            "question_text": q["question"],
            "category": q["category"],
            "target_role": "Python Developer",
            "key_concepts": q["key_concepts"],
            "model_answer": q["model_answer"],
            "user_answer": "Generators use yield for lazy evaluation so memory stays low when streaming large responses.",
        },
    )
    assert fb_resp.status_code == 200
    assert fb_resp.json()["feedback"]["score"] >= 40

    # 7. PDF Export
    pdf_resp = client.get("/api/report/pdf")
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF-")


def test_resume_pdf_upload_and_error_cases(client):
    # Valid sample PDF
    with SAMPLE_PDF.open("rb") as f:
        ok = client.post(
            "/api/resume/upload",
            files={"file": ("sample_resume_arun.pdf", f, "application/pdf")},
        )
    assert ok.status_code == 200
    data = ok.json()
    assert data["student_profile"]["name"] == "Arun"
    assert data["student_profile"]["cgpa"] == 7.65

    # Corrupt PDF
    bad = client.post(
        "/api/resume/upload",
        files={"file": ("corrupt.pdf", b"not-a-pdf", "application/pdf")},
    )
    assert bad.status_code == 422
    assert bad.json()["code"] == "CORRUPT_PDF"
