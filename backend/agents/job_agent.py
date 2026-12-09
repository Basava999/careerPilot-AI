"""Agent 2: Job Research Agent.

Retrieves fictional demonstration job records from SQLite (seeded from jobs.json),
filters by target role, search query, branch, or CGPA ceiling, and ranks candidates.
"""

from __future__ import annotations

from typing import Optional

from agents.eligibility_agent import normalize_branch
from schemas import JobRecord
from services.database import get_all_jobs


def search_jobs(
    *,
    target_role: Optional[str] = None,
    query: str = "",
    branch: Optional[str] = None,
    max_min_cgpa: Optional[float] = None,
) -> list[JobRecord]:
    jobs = get_all_jobs()
    filtered = jobs

    if target_role and target_role.strip() not in ("", "All", "All Roles"):
        role_low = target_role.strip().lower()
        role_matches = [
            j
            for j in filtered
            if role_low == j.role.lower() or role_low in j.role.lower()
        ]
        if role_matches:
            filtered = role_matches

    if query and query.strip():
        q = query.strip().lower()
        filtered = [
            j
            for j in filtered
            if q in j.company_name.lower()
            or q in j.role.lower()
            or q in j.location.lower()
            or any(q in s.lower() for s in j.required_skills)
        ]

    if branch and branch.strip():
        norm_b = normalize_branch(branch)
        if norm_b:
            filtered = [
                j
                for j in filtered
                if norm_b in [normalize_branch(ab) or ab for ab in j.accepted_branches]
            ]

    if max_min_cgpa is not None:
        filtered = [j for j in filtered if j.min_cgpa <= float(max_min_cgpa)]

    # Deterministic ranking: Company A first if present, then higher package & lower CGPA barrier
    filtered.sort(
        key=lambda j: (
            1 if j.company_name == "Company A" else 0,
            j.package_lpa,
            -j.min_cgpa,
        ),
        reverse=True,
    )
    return filtered


def get_available_roles() -> list[str]:
    jobs = get_all_jobs()
    seen: list[str] = []
    for j in jobs:
        if j.role not in seen:
            seen.append(j.role)
    return seen
