"""Ensure pytest runs remain deterministic and isolated from live .env credentials."""

import pytest


@pytest.fixture(autouse=True)
def isolate_live_env_credentials(monkeypatch):
    for var in (
        "GEMINI_API_KEY",
        "USE_ANTIGRAVITY_SDK",
        "USE_VERTEX_AI",
        "GOOGLE_GENAI_USE_VERTEXAI",
        "GOOGLE_CLOUD_PROJECT",
    ):
        monkeypatch.delenv(var, raising=False)
