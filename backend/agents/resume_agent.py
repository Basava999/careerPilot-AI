"""Agent 1: Resume Analysis Agent.

Extracts structured student profile information from resume text using
deterministic offline parsing (regex + curated skills taxonomy) or optional
Gemini structured output with Pydantic validation and offline fallback.
Never invents missing fields: unavailable fields remain None/empty with 0.0 confidence.
"""

from __future__ import annotations

import re
from typing import Optional

from pydantic import BaseModel, Field

from agents.eligibility_agent import normalize_skill
from schemas import (
    ConfidenceScores,
    ResumeStrength,
    ResumeStrengthTip,
    StudentProfile,
)
from services.gemini_service import (
    GeminiFallbackError,
    generate_structured,
    is_gemini_available,
)

SKILL_TAXONOMY: list[str] = [
    "Python",
    "C++",
    "C#",
    "Java",
    "JavaScript",
    "TypeScript",
    "SQL",
    "MySQL",
    "PostgreSQL",
    "MongoDB",
    "Flask",
    "Django",
    "FastAPI",
    "Spring Boot",
    "Node.js",
    "React",
    "Angular",
    "Next.js",
    "HTML",
    "CSS",
    "Tailwind CSS",
    "DSA",
    "Data Structures",
    "Algorithms",
    "OOP",
    "Machine Learning",
    "Deep Learning",
    "NLP",
    "LLMs",
    "Generative AI",
    "LangChain",
    "Scikit-learn",
    "TensorFlow",
    "PyTorch",
    "Pandas",
    "NumPy",
    "Power BI",
    "Tableau",
    "Excel",
    "Statistics",
    "REST APIs",
    "Microservices",
    "Redis",
    "Docker",
    "Kubernetes",
    "AWS",
    "Azure",
    "GCP",
    "Git",
    "Linux",
    "Operating Systems",
    "System Design",
    "DBMS",
]

DEGREE_PATTERNS: list[tuple[str, str]] = [
    (r"\bB\.?\s*Tech\b|\bBachelor of Technology\b", "B.Tech"),
    (r"\bB\.?\s*E\.?\b|\bBachelor of Engineering\b", "BE"),
    (r"\bM\.?\s*Tech\b|\bMaster of Technology\b", "M.Tech"),
    (r"\bM\.?\s*E\.?\b|\bMaster of Engineering\b", "ME"),
    (r"\bM\.?\s*C\.?\s*A\.?\b|\bMaster of Computer Applications\b", "MCA"),
    (r"\bB\.?\s*C\.?\s*A\.?\b|\bBachelor of Computer Applications\b", "BCA"),
    (r"\bB\.?\s*Sc\.?\b", "B.Sc"),
    (r"\bM\.?\s*Sc\.?\b", "M.Sc"),
]

BRANCH_PATTERNS: list[tuple[str, str]] = [
    (r"Artificial Intelligence\s*(?:&|and)\s*Data Science|AI\s*&\s*DS|AIDS", "Artificial Intelligence and Data Science"),
    (r"Artificial Intelligence\s*(?:&|and)\s*Machine Learning|AI\s*&\s*ML|AIML", "Artificial Intelligence and Machine Learning"),
    (r"Computer Science\s*(?:&|and)?\s*Engineering|\bCSE\b|\bComputer Science\b", "Computer Science and Engineering"),
    (r"\bInformation Technology\b|\bI\.?T\.?\b", "Information Technology"),
    (r"\bData Science\b", "Data Science"),
    (r"Electronics\s*(?:&|and)\s*Communication(?:\s*Engineering)?|\bECE\b", "Electronics and Communication"),
    (r"Electrical\s*(?:&|and)\s*Electronics(?:\s*Engineering)?|\bEEE\b", "Electrical and Electronics"),
    (r"\bMechanical Engineering\b", "Mechanical Engineering"),
    (r"\bCivil Engineering\b", "Civil Engineering"),
]


class _GeminiResumeSchema(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    degree: Optional[str] = None
    branch: Optional[str] = None
    cgpa: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    backlogs: Optional[int] = Field(default=None, ge=0, le=50)
    skills: list[str] = Field(default_factory=list)
    projects: list[str] = Field(default_factory=list)
    internships: list[str] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)


def _extract_email(text: str) -> Optional[str]:
    match = re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", text)
    return match.group(0) if match else None


def _extract_name(text: str) -> tuple[Optional[str], float]:
    explicit = re.search(r"(?im)^\s*(?:Name|Candidate|Student)\s*[:\-]\s*([A-Za-z][A-Za-z .'-]{1,50})$", text)
    if explicit:
        return explicit.group(1).strip(), 0.94

    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    skip_words = {"resume", "curriculum vitae", "cv", "profile", "summary", "education", "skills", "projects"}
    for line in lines[:5]:
        low = line.lower()
        if low in skip_words or "@" in line or any(ch.isdigit() for ch in line):
            continue
        words = line.split()
        if 1 <= len(words) <= 4 and all(re.match(r"^[A-Za-z.'-]+$", w) for w in words):
            return line, 0.78
    return None, 0.0


def _extract_degree(text: str) -> tuple[Optional[str], float]:
    explicit = re.search(r"(?im)^\s*Degree\s*[:\-]\s*([A-Za-z. ]{2,40})$", text)
    if explicit:
        val = explicit.group(1).strip()
        for pat, canon in DEGREE_PATTERNS:
            if re.search(pat, val, re.IGNORECASE):
                return canon, 0.95
        return val, 0.85

    for pat, canon in DEGREE_PATTERNS:
        if re.search(pat, text, re.IGNORECASE):
            return canon, 0.88
    return None, 0.0


def _extract_branch(text: str) -> tuple[Optional[str], float]:
    explicit = re.search(r"(?im)^\s*(?:Branch|Department|Specialization|Stream)\s*[:\-]\s*(.+)$", text)
    if explicit:
        val = explicit.group(1).strip()
        for pat, canon in BRANCH_PATTERNS:
            if re.search(pat, val, re.IGNORECASE):
                return canon, 0.95
        return val[:80], 0.82

    for pat, canon in BRANCH_PATTERNS:
        if re.search(pat, text, re.IGNORECASE):
            return canon, 0.86
    return None, 0.0


def _extract_cgpa(text: str) -> tuple[Optional[float], float]:
    patterns = [
        r"(?i)(?:CGPA|GPA|CPI)\s*[:\-]?\s*(\d{1,2}(?:\.\d{1,2})?)\s*(?:/\s*10(?:\.0)?)?",
        r"(?i)(\d(?:\.\d{1,2}))\s*/\s*10(?:\.0)?\s*(?:CGPA|GPA)?",
    ]
    for idx, pat in enumerate(patterns):
        match = re.search(pat, text)
        if match:
            try:
                val = float(match.group(1))
                if 0.0 <= val <= 10.0:
                    return round(val, 2), (0.95 if idx == 0 else 0.85)
            except ValueError:
                continue
    return None, 0.0


def _extract_backlogs(text: str) -> tuple[Optional[int], float]:
    patterns = [
        r"(?i)(?:Active\s+)?Backlogs?\s*[:\-]?\s*(\d+)",
        r"(?i)(\d+)\s+(?:active\s+)?backlogs?",
        r"(?i)\b(?:no|zero|nil|none)\s+(?:active\s+)?backlogs?\b",
    ]
    for idx, pat in enumerate(patterns):
        match = re.search(pat, text)
        if match:
            if idx == 2:
                return 0, 0.90
            try:
                val = int(match.group(1))
                if 0 <= val <= 50:
                    return val, 0.94
            except ValueError:
                continue
    return None, 0.0


def _skill_present(text: str, skill: str) -> bool:
    escaped = re.escape(skill)
    # Use non-alphanumeric boundaries so C++, C#, Node.js, .NET match safely
    pattern = rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])"
    return re.search(pattern, text, re.IGNORECASE) is not None


def _extract_skills(text: str) -> tuple[list[str], float]:
    found: list[str] = []
    seen_lower: set[str] = set()

    for skill in SKILL_TAXONOMY:
        if _skill_present(text, skill):
            canon = normalize_skill(skill)
            if canon.lower() not in seen_lower:
                seen_lower.add(canon.lower())
                found.append(canon)

    if not found:
        return [], 0.0
    conf = 0.92 if len(found) >= 3 else 0.78
    return found, conf


def _extract_section_items(text: str, headers: list[str]) -> tuple[list[str], float]:
    lines = [ln.strip() for ln in text.splitlines()]
    stop_headers = {
        "education", "skills", "technical skills", "projects", "academic projects",
        "internships", "experience", "work experience", "certifications",
        "certificates", "achievements", "summary", "profile", "contact",
    }

    items: list[str] = []
    capture = False
    for line in lines:
        if not line:
            continue
        clean_header = re.sub(r"[:\-]+$", "", line).strip().lower()
        # Single-line inline format e.g. "Projects: InsightRural, SmartGrid"
        inline_match = re.match(
            rf"(?i)^(?:{'|'.join(headers)})\s*[:\-]\s*(.+)$",
            line,
        )
        if inline_match:
            raw_val = inline_match.group(1).strip()
            parts = [p.strip(" •-*") for p in re.split(r"[;|,]", raw_val) if p.strip()]
            items.extend(parts)
            capture = True
            continue

        if clean_header in headers:
            capture = True
            continue
        if capture and clean_header in stop_headers:
            capture = False
            continue
        if capture:
            cleaned = re.sub(r"^[•\-*\d.)]+\s*", "", line).strip()
            # Keep title portion before long dash descriptions if concise, or full concise line
            if 2 <= len(cleaned) <= 120:
                title = cleaned.split(" - ")[0].split(" — ")[0].strip()
                if title and title not in items:
                    items.append(title[:90])

    # Deduplicate while preserving order
    deduped: list[str] = []
    seen: set[str] = set()
    for item in items:
        key = item.lower()
        if key not in seen:
            seen.add(key)
            deduped.append(item)

    if not deduped:
        return [], 0.0
    return deduped[:8], 0.84


def extract_resume_offline(
    raw_text: str,
    *,
    filename: Optional[str] = None,
    preferred_role: Optional[str] = "Python Developer",
) -> StudentProfile:
    name, name_conf = _extract_name(raw_text)
    email = _extract_email(raw_text)
    degree, degree_conf = _extract_degree(raw_text)
    branch, branch_conf = _extract_branch(raw_text)
    cgpa, cgpa_conf = _extract_cgpa(raw_text)
    backlogs, backlogs_conf = _extract_backlogs(raw_text)
    skills, skills_conf = _extract_skills(raw_text)
    projects, proj_conf = _extract_section_items(raw_text, ["projects", "project", "academic projects"])
    internships, intern_conf = _extract_section_items(raw_text, ["internships", "internship", "experience", "work experience"])
    certifications, cert_conf = _extract_section_items(raw_text, ["certifications", "certification", "certificates"])

    return StudentProfile(
        name=name,
        email=email,
        degree=degree,
        branch=branch,
        cgpa=cgpa,
        backlogs=backlogs,
        skills=skills,
        projects=projects,
        internships=internships,
        certifications=certifications,
        preferred_role=preferred_role or "Python Developer",
        raw_text_preview=raw_text[:2000],
        source_filename=filename,
        extraction_mode="offline_parser",
        confidence_scores=ConfidenceScores(
            name=name_conf,
            degree=degree_conf,
            branch=branch_conf,
            cgpa=cgpa_conf,
            backlogs=backlogs_conf,
            skills=skills_conf,
            projects=proj_conf,
            internships=intern_conf,
            certifications=cert_conf,
        ),
        is_verified=False,
        is_demo=False,
    )


def analyze_resume_text(
    raw_text: str,
    *,
    filename: Optional[str] = None,
    preferred_role: Optional[str] = "Python Developer",
) -> tuple[StudentProfile, bool]:
    """Analyze resume text with Gemini if configured, else offline parser.

    Returns (StudentProfile, used_fallback).
    """
    offline_profile = extract_resume_offline(
        raw_text, filename=filename, preferred_role=preferred_role
    )

    if not is_gemini_available():
        return offline_profile, False

    system_instruction = (
        "You are an accurate academic resume parser. Extract ONLY facts explicitly present "
        "in the resume text. NEVER guess or invent missing values—return null for missing "
        "scalar fields (name, email, degree, branch, cgpa, backlogs) and [] for missing lists."
    )
    prompt = f"Extract structured student profile from this resume:\n\n{raw_text[:6000]}"

    try:
        parsed = generate_structured(
            prompt=prompt,
            system_instruction=system_instruction,
            schema_cls=_GeminiResumeSchema,
        )
        # Merge conservatively: normalize skills, preserve null if absent
        norm_skills: list[str] = []
        seen: set[str] = set()
        for sk in parsed.skills:
            c = normalize_skill(sk)
            if c and c.lower() not in seen:
                seen.add(c.lower())
                norm_skills.append(c)

        profile = StudentProfile(
            name=parsed.name,
            email=parsed.email,
            degree=parsed.degree,
            branch=parsed.branch,
            cgpa=parsed.cgpa,
            backlogs=parsed.backlogs,
            skills=norm_skills,
            projects=parsed.projects,
            internships=parsed.internships,
            certifications=parsed.certifications,
            preferred_role=preferred_role or "Python Developer",
            raw_text_preview=raw_text[:2000],
            source_filename=filename,
            extraction_mode="gemini_ai",
            confidence_scores=ConfidenceScores(
                name=0.95 if parsed.name else 0.0,
                degree=0.95 if parsed.degree else 0.0,
                branch=0.95 if parsed.branch else 0.0,
                cgpa=0.95 if parsed.cgpa is not None else 0.0,
                backlogs=0.92 if parsed.backlogs is not None else 0.0,
                skills=0.95 if norm_skills else 0.0,
                projects=0.90 if parsed.projects else 0.0,
                internships=0.90 if parsed.internships else 0.0,
                certifications=0.90 if parsed.certifications else 0.0,
            ),
            is_verified=False,
            is_demo=False,
        )
        return profile, False
    except GeminiFallbackError:
        return offline_profile.model_copy(
            update={"extraction_mode": "offline_fallback"}
        ), True


def compute_resume_strength(profile: StudentProfile) -> ResumeStrength:
    """Deterministic 0-100 Resume Strength scorer with concrete improvement tips."""
    breakdown: dict[str, int] = {
        "academic_completeness": 0,
        "technical_skills": 0,
        "projects_impact": 0,
        "experience_credentials": 0,
        "verification": 0,
    }
    tips: list[ResumeStrengthTip] = []

    # 1. Academic completeness (max 25)
    acad = 0
    if profile.name:
        acad += 5
    else:
        tips.append(ResumeStrengthTip(category="Profile", impact="high", message="Add your full name so exported placement reports are properly addressed."))
    if profile.degree:
        acad += 5
    else:
        tips.append(ResumeStrengthTip(category="Education", impact="high", message="Specify your degree (e.g., BE / B.Tech) for eligibility verification."))
    if profile.branch:
        acad += 5
    else:
        tips.append(ResumeStrengthTip(category="Education", impact="high", message="Add your engineering branch (e.g., AI & DS, CS, IT) to unlock branch matching."))
    if profile.cgpa is not None:
        acad += 5
    else:
        tips.append(ResumeStrengthTip(category="Academics", impact="high", message="Include your current CGPA (out of 10) to qualify for CGPA-gated roles."))
    if profile.backlogs is not None:
        acad += 5
    else:
        tips.append(ResumeStrengthTip(category="Academics", impact="medium", message="State active backlogs explicitly (0 if none) to pass recruiter screening."))
    breakdown["academic_completeness"] = acad

    # 2. Technical skills breadth (max 30)
    skill_count = len(profile.skills)
    skills_pts = min(30, skill_count * 4)
    breakdown["technical_skills"] = skills_pts
    canon_skills = {normalize_skill(s).lower() for s in profile.skills}
    if skill_count < 6:
        tips.append(ResumeStrengthTip(category="Skills", impact="high", message=f"List at least 6-8 core technical skills (currently {skill_count}) across languages, frameworks, and databases."))
    if "dsa" not in canon_skills:
        tips.append(ResumeStrengthTip(category="Skills", impact="high", message="Add DSA (Data Structures & Algorithms) practice and list it once proficient—it unlocks multiple SDE & Python roles."))
    if "git" not in canon_skills and "docker" not in canon_skills:
        tips.append(ResumeStrengthTip(category="Tooling", impact="medium", message="Include version control (Git) or containerization (Docker) to boost engineering readiness."))

    # 3. Projects (max 25)
    proj_count = len(profile.projects)
    proj_pts = min(25, proj_count * 10 + (5 if proj_count >= 2 else 0))
    breakdown["projects_impact"] = proj_pts
    if proj_count == 0:
        tips.append(ResumeStrengthTip(category="Projects", impact="high", message="Add at least 2 technical projects with measurable outcomes and tech stack."))
    elif proj_count == 1:
        tips.append(ResumeStrengthTip(category="Projects", impact="medium", message="Add a second deployed project (e.g., a REST API or ML pipeline) to strengthen your portfolio."))

    # 4. Internships & Certifications (max 15)
    exp_pts = min(10, len(profile.internships) * 10) + min(5, len(profile.certifications) * 3)
    breakdown["experience_credentials"] = exp_pts
    if not profile.internships:
        tips.append(ResumeStrengthTip(category="Experience", impact="medium", message="Add internship, hackathon, or open-source experience to stand out in campus shortlists."))
    if not profile.certifications:
        tips.append(ResumeStrengthTip(category="Credentials", impact="low", message="Add 1-2 relevant technical certifications (Cloud, SQL, or Python) to strengthen credibility."))

    # 5. Profile verification (max 5)
    ver_pts = 5 if profile.is_verified else 0
    breakdown["verification"] = ver_pts

    total = min(100, sum(breakdown.values()))
    if total >= 85:
        tier = "Placement Ready"
    elif total >= 65:
        tier = "Competitive"
    elif total >= 45:
        tier = "Developing"
    else:
        tier = "Needs Attention"

    return ResumeStrength(
        score=total,
        tier=tier,
        breakdown=breakdown,
        tips=tips[:5],
    )
