"""Agent 3: Deterministic Eligibility & Skill Matching Agent.

All eligibility verdicts, skill match percentages, alias normalization,
skill gap rankings, and what-if simulations are computed using deterministic
Python rules. LLMs never compute or override these numbers.
"""

from __future__ import annotations

from collections import defaultdict
import re
from typing import Optional

from schemas import (
    CriterionCheck,
    EligibilityResult,
    JobRecord,
    SkillGapItem,
    SkillRadarPoint,
    SkillUnlockInsight,
    StudentProfile,
    WhatIfOverrides,
    WhatIfResponse,
)

SKILL_ALIASES: dict[str, str] = {
    "py": "Python",
    "python": "Python",
    "python3": "Python",
    "python 3": "Python",
    "cpp": "C++",
    "c++": "C++",
    "c plus plus": "C++",
    "c": "C",
    "java": "Java",
    "core java": "Java",
    "js": "JavaScript",
    "javascript": "JavaScript",
    "ts": "TypeScript",
    "typescript": "TypeScript",
    "sql": "SQL",
    "mysql": "SQL",
    "postgresql": "SQL",
    "postgres": "SQL",
    "sqlite": "SQL",
    "flask": "Flask",
    "django": "Django",
    "fastapi": "FastAPI",
    "fast api": "FastAPI",
    "dsa": "DSA",
    "data structures": "DSA",
    "data structures and algorithms": "DSA",
    "data structures & algorithms": "DSA",
    "algorithms": "DSA",
    "ml": "Machine Learning",
    "machine learning": "Machine Learning",
    "dl": "Deep Learning",
    "deep learning": "Deep Learning",
    "nlp": "NLP",
    "natural language processing": "NLP",
    "llm": "LLMs",
    "llms": "LLMs",
    "large language models": "LLMs",
    "genai": "Generative AI",
    "gen ai": "Generative AI",
    "generative ai": "Generative AI",
    "langchain": "LangChain",
    "lang chain": "LangChain",
    "sklearn": "Scikit-learn",
    "scikit learn": "Scikit-learn",
    "scikit-learn": "Scikit-learn",
    "tf": "TensorFlow",
    "tensorflow": "TensorFlow",
    "pytorch": "PyTorch",
    "torch": "PyTorch",
    "pandas": "Pandas",
    "numpy": "NumPy",
    "powerbi": "Power BI",
    "power bi": "Power BI",
    "tableau": "Tableau",
    "excel": "Excel",
    "ms excel": "Excel",
    "statistics": "Statistics",
    "stats": "Statistics",
    "oop": "OOP",
    "oops": "OOP",
    "object oriented programming": "OOP",
    "spring boot": "Spring Boot",
    "springboot": "Spring Boot",
    "microservices": "Microservices",
    "micro services": "Microservices",
    "rest": "REST APIs",
    "rest api": "REST APIs",
    "rest apis": "REST APIs",
    "restful apis": "REST APIs",
    "node": "Node.js",
    "nodejs": "Node.js",
    "node.js": "Node.js",
    "react": "React",
    "reactjs": "React",
    "react.js": "React",
    "redis": "Redis",
    "docker": "Docker",
    "k8s": "Kubernetes",
    "kubernetes": "Kubernetes",
    "aws": "AWS",
    "git": "Git",
    "github": "Git",
    "linux": "Linux",
    "os": "Operating Systems",
    "operating systems": "Operating Systems",
    "system design": "System Design",
    "html": "HTML",
    "css": "CSS",
    "tailwind": "Tailwind CSS",
    "tailwindcss": "Tailwind CSS",
}

BRANCH_ALIASES: dict[str, str] = {
    "cs": "CS",
    "cse": "CS",
    "computer science": "CS",
    "computer science and engineering": "CS",
    "computer science & engineering": "CS",
    "computer engineering": "CS",
    "it": "IT",
    "information technology": "IT",
    "ai & ds": "AI & DS",
    "aids": "AI & DS",
    "ai&ds": "AI & DS",
    "ai and ds": "AI & DS",
    "artificial intelligence and data science": "AI & DS",
    "artificial intelligence & data science": "AI & DS",
    "ai & ml": "AI & ML",
    "aiml": "AI & ML",
    "ai&ml": "AI & ML",
    "ai and ml": "AI & ML",
    "artificial intelligence and machine learning": "AI & ML",
    "artificial intelligence & machine learning": "AI & ML",
    "data science": "Data Science",
    "ds": "Data Science",
    "ece": "ECE",
    "electronics and communication": "ECE",
    "electronics and communication engineering": "ECE",
    "electronics & communication": "ECE",
    "eee": "EEE",
    "electrical and electronics": "EEE",
    "mechanical": "Mechanical",
    "mechanical engineering": "Mechanical",
    "civil": "Civil",
    "civil engineering": "Civil",
}

RADAR_DOMAINS: dict[str, list[str]] = {
    "Core Programming": ["Python", "Java", "C++", "C", "JavaScript", "TypeScript", "OOP"],
    "DSA & Algorithms": ["DSA", "System Design", "Operating Systems"],
    "Backend & APIs": ["Flask", "Django", "FastAPI", "Spring Boot", "Node.js", "REST APIs", "Microservices", "Redis"],
    "Databases & SQL": ["SQL", "Pandas", "Excel"],
    "AI / ML & Data": ["Machine Learning", "Deep Learning", "Scikit-learn", "TensorFlow", "PyTorch", "NLP", "LLMs", "Generative AI", "LangChain", "Statistics", "Power BI", "Tableau"],
    "Cloud & DevOps": ["Docker", "Kubernetes", "AWS", "Git", "Linux"],
}


def _clean_key(raw: str) -> str:
    return re.sub(r"\s+", " ", raw.strip().lower())


def normalize_skill(skill: str) -> str:
    if not skill:
        return ""
    cleaned = _clean_key(skill)
    if cleaned in SKILL_ALIASES:
        return SKILL_ALIASES[cleaned]
    return skill.strip()


def normalize_branch(branch: Optional[str]) -> Optional[str]:
    if not branch or not branch.strip():
        return None
    cleaned = _clean_key(branch)
    if cleaned in BRANCH_ALIASES:
        return BRANCH_ALIASES[cleaned]
    return branch.strip()


def evaluate_job_eligibility(student: StudentProfile, job: JobRecord) -> EligibilityResult:
    # 1. Branch eligibility (strict: never accept a branch not in accepted_branches)
    norm_student_branch = normalize_branch(student.branch)
    norm_accepted = [normalize_branch(b) or b for b in job.accepted_branches]
    if norm_student_branch is None:
        branch_eligible = False
        branch_reason = "Student branch is missing/unknown; cannot verify branch eligibility."
        student_branch_display = "Unknown"
    else:
        branch_eligible = norm_student_branch in norm_accepted
        student_branch_display = f"{student.branch} ({norm_student_branch})"
        if branch_eligible:
            branch_reason = (
                f"Branch '{norm_student_branch}' matches accepted branches: "
                f"{', '.join(job.accepted_branches)}."
            )
        else:
            branch_reason = (
                f"Branch '{norm_student_branch}' is not in accepted branches "
                f"[{', '.join(job.accepted_branches)}]."
            )

    # 2. CGPA eligibility
    if student.cgpa is None:
        cgpa_eligible = False
        cgpa_reason = f"Student CGPA is unknown; minimum required is {job.min_cgpa:.2f}."
        student_cgpa_display = "Unknown"
    else:
        cgpa_eligible = float(student.cgpa) >= float(job.min_cgpa)
        student_cgpa_display = f"{student.cgpa:.2f}"
        if cgpa_eligible:
            cgpa_reason = f"CGPA {student.cgpa:.2f} meets minimum threshold >= {job.min_cgpa:.2f}."
        else:
            gap = round(job.min_cgpa - float(student.cgpa), 2)
            cgpa_reason = (
                f"CGPA {student.cgpa:.2f} is {gap:.2f} below required minimum {job.min_cgpa:.2f}."
            )

    # 3. Backlogs eligibility
    if student.backlogs is None:
        backlogs_eligible = False
        backlogs_reason = (
            f"Backlog count is unknown; maximum allowed is {job.max_backlogs}."
        )
        student_backlogs_display = "Unknown"
    else:
        backlogs_eligible = int(student.backlogs) <= int(job.max_backlogs)
        student_backlogs_display = str(student.backlogs)
        if backlogs_eligible:
            backlogs_reason = (
                f"{student.backlogs} active backlogs within limit (<= {job.max_backlogs})."
            )
        else:
            backlogs_reason = (
                f"{student.backlogs} active backlogs exceeds limit of {job.max_backlogs}."
            )

    # 4. Deterministic Skill Match Percentage: (matched / total_required) * 100
    student_skill_map: dict[str, str] = {}
    for raw_sk in student.skills:
        canon = normalize_skill(raw_sk)
        if canon:
            student_skill_map[canon.lower()] = raw_sk

    matched_skills: list[str] = []
    missing_skills: list[str] = []
    alias_matches: dict[str, str] = {}

    for req_raw in job.required_skills:
        req_canon = normalize_skill(req_raw)
        if req_canon.lower() in student_skill_map:
            matched_skills.append(req_raw)
            orig_student_skill = student_skill_map[req_canon.lower()]
            if orig_student_skill.strip().lower() != req_raw.strip().lower():
                alias_matches[orig_student_skill] = req_raw
        else:
            missing_skills.append(req_raw)

    total_required = len(job.required_skills)
    if total_required > 0:
        skill_match_pct = round((len(matched_skills) / total_required) * 100.0, 2)
    else:
        skill_match_pct = 100.0

    min_skill_pct = float(job.min_skill_match_pct)
    skill_threshold_met = skill_match_pct >= min_skill_pct
    if skill_threshold_met:
        skill_reason = (
            f"Matched {len(matched_skills)}/{total_required} required skills "
            f"({skill_match_pct:.0f}% >= {min_skill_pct:.0f}% threshold)."
        )
    else:
        skill_reason = (
            f"Matched {len(matched_skills)}/{total_required} required skills "
            f"({skill_match_pct:.0f}% < {min_skill_pct:.0f}% threshold). "
            f"Missing: {', '.join(missing_skills)}."
        )

    academic_eligible = branch_eligible and cgpa_eligible and backlogs_eligible
    eligible = academic_eligible and skill_threshold_met

    criteria_breakdown = [
        CriterionCheck(
            criterion="Branch",
            passed=branch_eligible,
            student_value=student_branch_display,
            required_value=", ".join(job.accepted_branches),
            rule="student.branch in job.accepted_branches",
            reason=branch_reason,
        ),
        CriterionCheck(
            criterion="CGPA",
            passed=cgpa_eligible,
            student_value=student_cgpa_display,
            required_value=f">= {job.min_cgpa:.2f}",
            rule="student.cgpa >= job.min_cgpa",
            reason=cgpa_reason,
        ),
        CriterionCheck(
            criterion="Backlogs",
            passed=backlogs_eligible,
            student_value=student_backlogs_display,
            required_value=f"<= {job.max_backlogs}",
            rule="student.backlogs <= job.max_backlogs",
            reason=backlogs_reason,
        ),
        CriterionCheck(
            criterion="Skill Readiness",
            passed=skill_threshold_met,
            student_value=f"{skill_match_pct:.0f}% ({len(matched_skills)}/{total_required})",
            required_value=f">= {min_skill_pct:.0f}%",
            rule="(matched_required / total_required) * 100 >= min_skill_match_pct",
            reason=skill_reason,
        ),
    ]

    if eligible:
        explanation = (
            f"Eligible for {job.company_name} ({job.role}) with {skill_match_pct:.0f}% skill match."
            + (
                f" Missing skill to strengthen readiness: {', '.join(missing_skills)}."
                if missing_skills
                else " All required skills matched."
            )
        )
    else:
        failed_names = [c.criterion for c in criteria_breakdown if not c.passed]
        explanation = (
            f"Not eligible for {job.company_name} ({job.role}). "
            f"Failed criteria: {', '.join(failed_names)}."
        )

    return EligibilityResult(
        job_id=job.id,
        company_name=job.company_name,
        role=job.role,
        package_lpa=job.package_lpa,
        location=job.location,
        is_fictional_demo=job.is_fictional_demo,
        eligible=eligible,
        academic_eligible=academic_eligible,
        branch_eligible=branch_eligible,
        cgpa_eligible=cgpa_eligible,
        backlogs_eligible=backlogs_eligible,
        skill_threshold_met=skill_threshold_met,
        matched_skills=matched_skills,
        missing_skills=missing_skills,
        alias_matches=alias_matches,
        skill_match_percentage=skill_match_pct,
        min_skill_match_pct=min_skill_pct,
        criteria_breakdown=criteria_breakdown,
        explanation=explanation,
    )


def evaluate_all_jobs(
    student: StudentProfile, jobs: list[JobRecord]
) -> list[EligibilityResult]:
    results = [evaluate_job_eligibility(student, job) for job in jobs]
    results.sort(
        key=lambda r: (
            1 if r.eligible else 0,
            1 if r.academic_eligible else 0,
            r.skill_match_percentage,
            r.package_lpa,
        ),
        reverse=True,
    )
    return results


def compute_skill_gaps_and_radar(
    student: StudentProfile,
    jobs: list[JobRecord],
    eligibility_results: list[EligibilityResult],
) -> tuple[list[SkillGapItem], list[SkillRadarPoint]]:
    student_canon = {normalize_skill(s).lower() for s in student.skills if normalize_skill(s)}
    demand_companies: dict[str, list[str]] = defaultdict(list)

    for job in jobs:
        for req in job.required_skills:
            canon = normalize_skill(req)
            if job.company_name not in demand_companies[canon]:
                demand_companies[canon].append(job.company_name)

    gaps: list[SkillGapItem] = []
    for skill_name, companies in demand_companies.items():
        has_skill = skill_name.lower() in student_canon
        demand = len(companies)
        priority = "High" if demand >= 4 else ("Medium" if demand >= 2 else "Low")
        gaps.append(
            SkillGapItem(
                skill=skill_name,
                demand_count=demand,
                priority=priority,
                companies_requiring=companies,
                student_has=has_skill,
            )
        )

    gaps.sort(key=lambda g: (0 if not g.student_has else 1, -g.demand_count, g.skill))

    # Build 6-axis radar comparing student coverage vs target job demand
    target_skills_canon: set[str] = set()
    for job in jobs:
        for req in job.required_skills:
            target_skills_canon.add(normalize_skill(req).lower())

    radar: list[SkillRadarPoint] = []
    for domain, domain_skills in RADAR_DOMAINS.items():
        canon_domain = [normalize_skill(s).lower() for s in domain_skills]
        relevant = [s for s in canon_domain if s in target_skills_canon]
        denom = relevant if relevant else canon_domain[:3]
        student_hits = sum(1 for s in denom if s in student_canon)
        student_score = round((student_hits / max(len(denom), 1)) * 100.0, 1)
        target_score = 100.0 if relevant else 60.0
        radar.append(
            SkillRadarPoint(
                domain=domain,
                student_score=student_score,
                target_score=target_score,
            )
        )

    return gaps, radar


def simulate_what_if(
    base_student: StudentProfile,
    overrides: WhatIfOverrides,
    jobs: list[JobRecord],
) -> WhatIfResponse:
    scoped_jobs = jobs
    if overrides.target_role and overrides.target_role not in ("All", "All Roles", ""):
        filtered = [j for j in jobs if j.role.lower() == overrides.target_role.lower()]
        if filtered:
            scoped_jobs = filtered

    baseline_results = evaluate_all_jobs(base_student, scoped_jobs)
    baseline_eligible_ids = {r.job_id for r in baseline_results if r.eligible}

    simulated_student = base_student.model_copy(
        update={
            "cgpa": overrides.cgpa if overrides.cgpa is not None else base_student.cgpa,
            "backlogs": (
                overrides.backlogs if overrides.backlogs is not None else base_student.backlogs
            ),
            "branch": overrides.branch if overrides.branch is not None else base_student.branch,
            "skills": (
                overrides.skills if overrides.skills is not None else list(base_student.skills)
            ),
        }
    )

    simulated_results = evaluate_all_jobs(simulated_student, scoped_jobs)
    simulated_eligible_ids = {r.job_id for r in simulated_results if r.eligible}

    newly_unlocked = [
        r
        for r in simulated_results
        if r.job_id in simulated_eligible_ids and r.job_id not in baseline_eligible_ids
    ]
    newly_lost = [
        r
        for r in baseline_results
        if r.job_id in baseline_eligible_ids and r.job_id not in simulated_eligible_ids
    ]

    # Compute "Learn X -> unlock N more jobs" insights relative to current simulated student
    sim_skills_canon = {
        normalize_skill(s).lower() for s in simulated_student.skills if normalize_skill(s)
    }
    candidate_skills: list[str] = []
    seen_lower: set[str] = set()
    for job in scoped_jobs:
        for req in job.required_skills:
            canon = normalize_skill(req)
            if canon.lower() not in sim_skills_canon and canon.lower() not in seen_lower:
                seen_lower.add(canon.lower())
                candidate_skills.append(canon)

    base_sim_avg = (
        sum(r.skill_match_percentage for r in simulated_results) / max(len(simulated_results), 1)
    )
    insights: list[SkillUnlockInsight] = []
    for cand in candidate_skills:
        plus_student = simulated_student.model_copy(
            update={"skills": list(simulated_student.skills) + [cand]}
        )
        plus_results = evaluate_all_jobs(plus_student, scoped_jobs)
        unlocked = [
            r
            for r in plus_results
            if r.eligible and r.job_id not in simulated_eligible_ids
        ]
        plus_avg = sum(r.skill_match_percentage for r in plus_results) / max(
            len(plus_results), 1
        )
        gain = round(plus_avg - base_sim_avg, 1)
        if unlocked or gain >= 2.0:
            count = len(unlocked)
            msg = (
                f"Learn {cand} -> unlock {count} more job{'s' if count != 1 else ''}"
                if count > 0
                else f"Learn {cand} -> +{gain:.1f}% avg skill match"
            )
            insights.append(
                SkillUnlockInsight(
                    skill=cand,
                    jobs_unlocked=count,
                    unlocked_companies=[u.company_name for u in unlocked],
                    avg_match_gain=gain,
                    message=msg,
                )
            )

    insights.sort(key=lambda i: (-i.jobs_unlocked, -i.avg_match_gain, i.skill))

    return WhatIfResponse(
        baseline_eligible_count=len(baseline_eligible_ids),
        simulated_eligible_count=len(simulated_eligible_ids),
        delta_eligible=len(simulated_eligible_ids) - len(baseline_eligible_ids),
        newly_unlocked_jobs=newly_unlocked,
        newly_lost_jobs=newly_lost,
        simulated_results=simulated_results,
        skill_unlock_insights=insights[:8],
    )
