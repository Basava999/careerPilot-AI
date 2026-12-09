"""Tests for Google Antigravity Python SDK integration."""

from types import SimpleNamespace
import pytest
from fastapi.testclient import TestClient

from agents.orchestrator import orchestrator
from main import app
from services import antigravity_service
from services.database import init_db, load_demo_student


@pytest.fixture()
def isolated_db(tmp_path):
    db_file = tmp_path / "test_ag_sdk.db"
    init_db(db_file)
    return db_file


def test_antigravity_sdk_installed_and_config_builds():
    status = antigravity_service.get_antigravity_status()
    assert status["sdk_installed"] is True
    assert status["sdk_version"] is not None
    assert len(status["registered_tools"]) == 5
    assert "deny('*')" in status["security_policies"]

    from agents.state import SharedWorkflowState

    state = SharedWorkflowState(run_id="cfg-test")
    tools = antigravity_service.build_career_tools(state)
    assert len(tools) == 5

    cfg = antigravity_service.build_local_agent_config(tools)
    assert len(cfg.tools) == 5
    assert len(cfg.policies) == 6
    assert cfg.capabilities.enabled_tools == []


def test_orchestrator_antigravity_fallback_without_credentials(isolated_db, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_CLOUD_PROJECT", raising=False)
    load_demo_student()

    res = orchestrator.run_pipeline(target_role="All", engine="antigravity")
    assert res.used_fallback is True
    assert res.route_taken == "antigravity_fallback_branch"
    assert res.engine_used == "deterministic_orchestrator"
    company_a = next(e for e in res.eligibility_results if e.company_name == "Company A")
    assert company_a.skill_match_percentage == 75.0
    assert company_a.eligible is True


def test_orchestrator_antigravity_streaming_with_mocked_agent(isolated_db, monkeypatch):
    load_demo_student()
    monkeypatch.setenv("GEMINI_API_KEY", "AIzaSyDummyTestKeyForMockedSdk12345")

    class _FakeResponse:
        def __init__(self, tools):
            self._tools = tools
            self._thoughts = [
                "Inspecting Arun's student profile and Resume Strength.",
                "Running deterministic eligibility math across 20 fictional jobs.",
            ]
            self._calls = []
            # Execute the actual registered CareerPilot tools so state & math are real
            fn_map = {fn.__name__: fn for fn in tools}
            fn_map["analyze_student_profile"]("Python Developer")
            self._calls.append(SimpleNamespace(name="analyze_student_profile", args={"preferred_role": "Python Developer"}))
            fn_map["research_fictional_jobs"]("All")
            self._calls.append(SimpleNamespace(name="research_fictional_jobs", args={"target_role": "All"}))
            fn_map["evaluate_deterministic_eligibility"]()
            self._calls.append(SimpleNamespace(name="evaluate_deterministic_eligibility", args={}))
            fn_map["simulate_skill_unlock"]("DSA")
            self._calls.append(SimpleNamespace(name="simulate_skill_unlock", args={"skill_to_add": "DSA"}))
            fn_map["generate_career_roadmap"]("Python Developer")
            self._calls.append(SimpleNamespace(name="generate_career_roadmap", args={"target_role": "Python Developer"}))

        @property
        async def thoughts(self):
            for t in self._thoughts:
                yield t

        @property
        async def tool_calls(self):
            for c in self._calls:
                yield c

        def __aiter__(self):
            async def _gen():
                for tok in ["Arun is ", "eligible for 5 jobs (Company A: 75%)."]:
                    yield tok

            return _gen()

    class _FakeAgent:
        def __init__(self, config):
            self.config = config

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        async def chat(self, prompt):
            return _FakeResponse(self.config.tools)

    monkeypatch.setattr(antigravity_service, "Agent", _FakeAgent)

    with TestClient(app) as client:
        with client.stream(
            "GET",
            "/api/career/stream?target_role=All&engine=antigravity&pace_ms=0",
        ) as stream:
            assert stream.status_code == 200
            raw_sse = "".join(stream.iter_text())

        assert "event: agent_thought" in raw_sse
        assert "event: sdk_tool_call" in raw_sse
        assert "event: pipeline_completed" in raw_sse

        analyze = client.post(
            "/api/career/analyze",
            json={"target_role": "All", "engine": "antigravity"},
        )
        assert analyze.status_code == 200
        body = analyze.json()
        assert body["engine_used"] == "antigravity_sdk"
        assert len(body["sdk_thoughts"]) == 2
        assert len(body["sdk_tool_calls"]) == 5
        assert "Company A: 75%" in (body["sdk_summary"] or "")
        company_a = next(e for e in body["eligibility_results"] if e["company_name"] == "Company A")
        assert company_a["skill_match_percentage"] == 75.0
        assert company_a["eligible"] is True


def test_antigravity_info_and_health_endpoints(isolated_db):
    with TestClient(app) as client:
        info = client.get("/api/antigravity/info")
        assert info.status_code == 200
        data = info.json()
        assert data["sdk_installed"] is True
        assert len(data["registered_tools"]) == 5

        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["antigravity_sdk"]["sdk_installed"] is True
