"""Optional Google Gemini API integration with strict Pydantic validation and retry-once fallback."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Type, TypeVar

from dotenv import load_dotenv
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env", override=False)

T = TypeVar("T", bound=BaseModel)


class GeminiFallbackError(Exception):
    """Raised when Gemini is unconfigured or fails twice so agents fall back to offline mode."""


def get_gemini_model() -> str:
    return (os.getenv("GEMINI_MODEL") or "gemini-3.5-flash").strip()


def _get_api_key() -> str:
    return (os.getenv("GEMINI_API_KEY") or "").strip()


def is_gemini_available() -> bool:
    key = _get_api_key()
    if not key:
        return False
    lower = key.lower()
    placeholders = ("your_api_key", "your-gemini-api-key", "replace_me", "changeme", "paste_")
    if any(p in lower for p in placeholders):
        return False
    return len(key) >= 12


def get_mode_info() -> dict[str, str | bool]:
    available = is_gemini_available()
    return {
        "mode": "gemini_ai" if available else "offline_demo",
        "gemini_configured": available,
        "gemini_model": get_gemini_model(),
    }


def generate_structured(
    *,
    prompt: str,
    system_instruction: str,
    schema_cls: Type[T],
) -> T:
    """Invoke Gemini with JSON schema enforcement, retrying once on error or invalid output."""
    if not is_gemini_available():
        raise GeminiFallbackError("GEMINI_API_KEY is not configured.")

    try:
        from google import genai
        from google.genai import types
    except Exception as exc:
        raise GeminiFallbackError(f"google-genai package unavailable: {exc}") from exc

    use_vertex = (os.getenv("USE_VERTEX_AI") or os.getenv("GOOGLE_GENAI_USE_VERTEXAI") or "").strip().lower() in (
        "1",
        "true",
        "yes",
        "on",
    )
    client = (
        genai.Client(vertexai=True, api_key=_get_api_key())
        if use_vertex
        else genai.Client(api_key=_get_api_key())
    )
    model_name = get_gemini_model()
    last_error: Exception | None = None

    for attempt in range(2):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    response_schema=schema_cls,
                    temperature=0.2,
                ),
            )
            raw_text = (getattr(response, "text", None) or "").strip()
            if not raw_text:
                raise ValueError("Empty JSON response from Gemini.")
            return schema_cls.model_validate_json(raw_text)
        except Exception as exc:
            last_error = exc
            if attempt == 0:
                continue

    raise GeminiFallbackError(f"Gemini structured generation failed after retry: {last_error}")
