"""Agent 4: Career Preparation Agent.

Generates personalized 7-day sprint and 30-day mastery roadmaps, technical /
DSA / aptitude / HR interview questions with model answers, and evaluates
student interview responses (Gemini AI when configured, rich offline rubric otherwise).
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from pydantic import BaseModel, Field

from schemas import (
    EligibilityResult,
    InterviewFeedbackResponse,
    InterviewQuestion,
    RoadmapResponse,
    RoadmapTask,
    SkillGapItem,
    StudentProfile,
)
from services.gemini_service import (
    GeminiFallbackError,
    generate_structured,
    is_gemini_available,
)


class _GeminiRoadmapItem(BaseModel):
    day_label: str
    title: str
    description: str
    focus_skill: str
    estimated_minutes: int = Field(ge=15, le=240)


class _GeminiRoadmapSchema(BaseModel):
    seven_day_plan: list[_GeminiRoadmapItem]
    thirty_day_plan: list[_GeminiRoadmapItem]


class _GeminiFeedbackSchema(BaseModel):
    score: int = Field(ge=0, le=100)
    strengths: list[str]
    missing_concepts: list[str]
    improvements: list[str]
    overall_feedback: str


SKILL_CURRICULUM: dict[str, tuple[str, str]] = {
    "DSA": (
        "Core Data Structures & Problem Solving",
        "Master Arrays, HashMaps, Two Pointers, Stacks/Queues, Trees, and solve 12 timed medium problems.",
    ),
    "Python": (
        "Pythonic Patterns & Internals",
        "Practice decorators, generators, list/dict comprehensions, async I/O, and clean modular packaging.",
    ),
    "Flask": (
        "Flask REST APIs & Blueprints",
        "Build modular Flask blueprints, request validation, error handlers, and JWT-protected endpoints.",
    ),
    "Django": (
        "Django ORM & DRF Services",
        "Design relational models, migrations, serializers, and viewsets with automated API tests.",
    ),
    "FastAPI": (
        "FastAPI Async Endpoints & Pydantic v2",
        "Build typed async endpoints, dependency injection, OpenAPI docs, and SSE streaming responses.",
    ),
    "SQL": (
        "SQL Joins, Indexing & Query Optimization",
        "Write multi-table JOINs, window functions (RANK, ROW_NUMBER), CTEs, and inspect EXPLAIN plans.",
    ),
    "Docker": (
        "Dockerfiles & Multi-Container Compose",
        "Containerize a Python/Node backend with multi-stage builds, healthchecks, and docker-compose.",
    ),
    "Spring Boot": (
        "Spring Boot REST & JPA Persistence",
        "Implement layered controller-service-repository APIs with Spring Data JPA and exception handling.",
    ),
    "System Design": (
        "Scalable Backend Architecture",
        "Study load balancing, caching (Redis), database sharding, rate limiting, and API pagination.",
    ),
    "Machine Learning": (
        "Supervised ML Pipelines & Evaluation",
        "Implement cross-validation, feature scaling, tree ensembles, and precision/recall error analysis.",
    ),
    "PyTorch": (
        "PyTorch Tensors, Autograd & Training Loops",
        "Write custom Dataset/DataLoader classes, training/validation loops, and model checkpointing.",
    ),
    "TensorFlow": (
        "TensorFlow / Keras Modeling & Export",
        "Build sequential and functional Keras models with callbacks, regularization, and SavedModel export.",
    ),
    "LLMs": (
        "LLM Prompting, Tool Calling & Structured Output",
        "Implement schema-validated JSON extraction, RAG chunking, and latency/token budgeting.",
    ),
    "Generative AI": (
        "Agentic Workflows & Guardrails",
        "Build stateful multi-step tool agents with deterministic verification and graceful fallbacks.",
    ),
    "LangChain": (
        "Composable Chains & Retriever Pipelines",
        "Connect document loaders, vector stores, and structured output parsers cleanly.",
    ),
    "NLP": (
        "Text Embeddings, Tokenization & Classification",
        "Compare TF-IDF baselines vs transformer embeddings and evaluate F1 across edge cases.",
    ),
    "Pandas": (
        "Pandas Data Wrangling & Aggregation",
        "Practice groupby, pivot tables, missing-value imputation, and vectorized transformations.",
    ),
    "Power BI": (
        "DAX Measures & Interactive Dashboards",
        "Build star-schema data models, calculated KPIs, and drill-through executive reports.",
    ),
    "Tableau": (
        "Calculated Fields & Visual Storytelling",
        "Create LOD expressions, interactive filters, and cohort retention dashboards.",
    ),
    "Redis": (
        "In-Memory Caching & Rate Limiting",
        "Implement cache-aside patterns, TTL strategies, and sliding-window rate limiters.",
    ),
    "Node.js": (
        "Async Event Loop & Express/Fastify APIs",
        "Build non-blocking REST handlers, middleware validation, and structured logging.",
    ),
    "Microservices": (
        "Service Boundaries, Messaging & Resilience",
        "Apply circuit breakers, idempotency keys, and health probes across decoupled services.",
    ),
}


QUESTION_BANK: list[InterviewQuestion] = [
    InterviewQuestion(
        id="q-py-1",
        role="Python Developer",
        category="Technical",
        difficulty="Medium",
        question="How do Python generators differ from list comprehensions, and when would you use each in a Flask/FastAPI backend?",
        key_concepts=["lazy evaluation", "yield", "memory", "iterator", "streaming"],
        model_answer=(
            "A list comprehension eagerly allocates all elements in memory at once, whereas a generator "
            "uses `yield` (or generator expressions) for lazy evaluation—producing one item at a time. "
            "In a Flask or FastAPI backend, generators are ideal for streaming large CSV/DB exports or "
            "processing log files without spiking RAM, while list comprehensions suit small collections "
            "where random indexing or repeated iteration is needed."
        ),
        hint="Mention memory footprint, lazy evaluation with yield, and streaming responses.",
    ),
    InterviewQuestion(
        id="q-py-2",
        role="Python Developer",
        category="Technical",
        difficulty="Medium",
        question="Explain SQL indexing and how you would diagnose and speed up a slow SQL query behind a Flask endpoint.",
        key_concepts=["index", "b-tree", "explain", "n+1", "select"],
        model_answer=(
            "First run EXPLAIN / EXPLAIN ANALYZE to inspect full table scans, join strategies, and row "
            "estimates. Add B-tree indexes on high-selectivity WHERE, JOIN, and ORDER BY columns, avoid "
            "SELECT *, fix N+1 query loops with eager joins, and use keyset pagination instead of large OFFSETs."
        ),
        hint="Cover EXPLAIN plan, B-tree indexes, N+1 queries, and projection/pagination.",
    ),
    InterviewQuestion(
        id="q-dsa-1",
        role="All",
        category="DSA",
        difficulty="Medium",
        question="Given an integer array `nums` and integer `k`, how do you find the length of the longest subarray summing to `k` in O(n) time?",
        key_concepts=["prefix sum", "hash map", "o(n)", "complement", "first occurrence"],
        model_answer=(
            "Maintain a running prefix sum and a hash map storing the earliest index where each prefix "
            "sum appeared (initialized with {0: -1}). At index i, if (prefix_sum - k) exists in the map "
            "at index j, the subarray (j+1..i) sums to k with length i - j. Only store prefix_sum if not "
            "already present so the earliest index maximizes length. Time: O(n), Space: O(n)."
        ),
        hint="Think prefix sums + hash map storing the earliest index.",
    ),
    InterviewQuestion(
        id="q-dsa-2",
        role="All",
        category="DSA",
        difficulty="Easy",
        question="How do you detect a cycle in a singly linked list using O(1) extra space, and prove why it works?",
        key_concepts=["floyd", "two pointers", "slow", "fast", "o(1)"],
        model_answer=(
            "Use Floyd's Tortoise and Hare algorithm with slow (1 step) and fast (2 steps) pointers. "
            "If there is no cycle, fast reaches null. If a cycle exists, once both pointers enter the loop, "
            "their relative speed is 1 node per step so fast is guaranteed to catch slow inside the loop "
            "in O(n) time and O(1) space."
        ),
        hint="Use slow and fast pointers (Floyd's cycle detection).",
    ),
    InterviewQuestion(
        id="q-swe-1",
        role="Software Engineer",
        category="Technical",
        difficulty="Medium",
        question="What happens step-by-step from when a user submits an HTTPS API request until your backend returns JSON?",
        key_concepts=["dns", "tls", "load balancer", "routing", "database", "serialization"],
        model_answer=(
            "The client resolves DNS, performs a TCP handshake and TLS negotiation, and sends the HTTP "
            "request. A reverse proxy/load balancer routes it to an application worker, middleware validates "
            "auth/headers, Pydantic/schema validation parses input, business logic queries the database or "
            "cache, and the handler serializes a JSON response with an appropriate HTTP status code."
        ),
        hint="Walk through DNS, TCP/TLS, reverse proxy, validation, DB, and JSON serialization.",
    ),
    InterviewQuestion(
        id="q-java-1",
        role="Java Developer",
        category="Technical",
        difficulty="Medium",
        question="How does Java's HashMap handle collisions internally, and why must `equals()` and `hashCode()` stay consistent?",
        key_concepts=["bucket", "hashcode", "equals", "linked list", "red-black tree"],
        model_answer=(
            "HashMap computes a spread hash to pick a bucket index. Colliding keys in the same bucket "
            "form a linked list, which converts to a balanced red-black tree once bucket size exceeds "
            "TREEIFY_THRESHOLD (8) in Java 8+. If two objects are equal via equals() but return different "
            "hashCodes, lookups land in the wrong bucket and fail to find the key."
        ),
        hint="Mention buckets, Java 8 treeification (threshold 8), and the equals/hashCode contract.",
    ),
    InterviewQuestion(
        id="q-da-1",
        role="Data Analyst",
        category="Technical",
        difficulty="Easy",
        question="Explain the difference between WHERE and HAVING in SQL, and how window functions differ from GROUP BY.",
        key_concepts=["where", "having", "group by", "window function", "partition"],
        model_answer=(
            "WHERE filters individual rows before aggregation, whereas HAVING filters grouped rows after "
            "GROUP BY. Unlike GROUP BY, which collapses rows into one output row per group, window functions "
            "(OVER PARTITION BY) compute rankings or running totals while preserving every original row."
        ),
        hint="Contrast row-level vs post-aggregation filtering, and row preservation in window functions.",
    ),
    InterviewQuestion(
        id="q-ml-1",
        role="Machine Learning Engineer",
        category="Technical",
        difficulty="Medium",
        question="Why is accuracy misleading on imbalanced classification datasets, and how do you prevent data leakage during cross-validation?",
        key_concepts=["precision", "recall", "f1", "pr-auc", "leakage", "pipeline"],
        model_answer=(
            "With 99% negative samples, a trivial majority predictor gets 99% accuracy while missing all "
            "positives; use Precision, Recall, F1, and PR-AUC instead. To prevent data leakage, fit scalers, "
            "imputers, and feature selectors strictly inside each training fold (e.g., sklearn Pipeline) "
            "rather than on the full dataset before splitting."
        ),
        hint="Discuss F1/PR-AUC and fitting preprocessing inside each CV fold.",
    ),
    InterviewQuestion(
        id="q-ai-1",
        role="AI Engineer",
        category="Technical",
        difficulty="Medium",
        question="How do you prevent hallucinations and broken JSON when integrating an LLM into a deterministic backend pipeline?",
        key_concepts=["schema", "pydantic", "retry", "deterministic", "fallback"],
        model_answer=(
            "Separate deterministic math/rules from LLM synthesis, enforce structured JSON output via "
            "schema constraints, validate responses strictly with Pydantic, implement bounded retries "
            "for transient format errors, and provide a rule-based fallback if validation fails."
        ),
        hint="Mention schema validation (Pydantic), retries, fallback, and separating math from LLM.",
    ),
    InterviewQuestion(
        id="q-be-1",
        role="Backend Developer",
        category="Technical",
        difficulty="Medium",
        question="How would you design idempotency and rate limiting for a payment or order-creation REST API?",
        key_concepts=["idempotency key", "redis", "ttl", "429", "transaction"],
        model_answer=(
            "Require an Idempotency-Key header stored in Redis/DB alongside the response inside a transaction "
            "so duplicate retries return the original result safely. For rate limiting, apply a Redis token "
            "bucket or sliding-window counter per API key/IP and return HTTP 429 with Retry-After headers."
        ),
        hint="Cover Idempotency-Key persistence and Redis token-bucket / sliding window + 429.",
    ),
    InterviewQuestion(
        id="q-apt-1",
        role="All",
        category="Aptitude",
        difficulty="Easy",
        question="A backend service reduces latency by 25% after caching. If it previously handled 120 requests/sec linearly with latency, how many requests/sec can it handle now?",
        key_concepts=["160", "0.75", "inverse", "33.3%"],
        model_answer=(
            "If latency drops by 25% (to 0.75 of original), throughput increases by 1 / 0.75 = 4/3 (+33.33%). "
            "120 * (4/3) = 160 requests per second."
        ),
        hint="Throughput is inversely proportional to latency: divide 120 by 0.75.",
    ),
    InterviewQuestion(
        id="q-hr-1",
        role="All",
        category="HR",
        difficulty="Easy",
        question="Walk me through your strongest project (e.g., InsightRural) using the STAR method: what problem did you solve and what was your technical trade-off?",
        key_concepts=["situation", "task", "action", "result", "trade-off", "metrics"],
        model_answer=(
            "Structure your answer with Situation (target users/problem), Task (your ownership), Action "
            "(architecture, stack like Python/Flask/SQL, and why you chose it over heavier alternatives), "
            "and Result (measurable latency, accuracy, or usability outcome plus one lesson learned)."
        ),
        hint="Use STAR (Situation, Task, Action, Result) with concrete stack & trade-off.",
    ),
]


def _build_offline_roadmap(
    *,
    target_role: str,
    missing_skills: list[str],
    route_context: str,
    student: Optional[StudentProfile],
) -> RoadmapResponse:
    prioritized = list(dict.fromkeys(missing_skills))
    if not prioritized:
        prioritized = ["DSA", "System Design", "Docker", "SQL"]

    seven_day: list[RoadmapTask] = []
    # Day 1-4 target top missing skills directly; Day 5-7 cover project, aptitude, mock interview
    for day_idx in range(1, 5):
        skill = prioritized[(day_idx - 1) % len(prioritized)]
        title, desc = SKILL_CURRICULUM.get(
            skill,
            (
                f"{skill} Core Foundations & Practice",
                f"Review official {skill} patterns, solve 3 practical exercises, and write summary notes.",
            ),
        )
        seven_day.append(
            RoadmapTask(
                id=f"rm-7d-{uuid.uuid4().hex[:8]}",
                plan_type="7_day",
                day_label=f"Day {day_idx}",
                title=f"{skill}: {title}",
                description=desc,
                focus_skill=skill,
                estimated_minutes=90,
                completed=False,
            )
        )

    proj_name = (
        student.projects[0]
        if student and student.projects
        else "Capstone Project"
    )
    seven_day.extend(
        [
            RoadmapTask(
                id=f"rm-7d-{uuid.uuid4().hex[:8]}",
                plan_type="7_day",
                day_label="Day 5",
                title=f"Upgrade {proj_name} with Missing Skill Integration",
                description=(
                    f"Add tests, API documentation, and a clean {prioritized[0]} module to {proj_name} "
                    "so you can demo concrete engineering impact."
                ),
                focus_skill=prioritized[0],
                estimated_minutes=120,
                completed=False,
            ),
            RoadmapTask(
                id=f"rm-7d-{uuid.uuid4().hex[:8]}",
                plan_type="7_day",
                day_label="Day 6",
                title=f"Timed Aptitude + {target_role} Technical Drills",
                description=(
                    "Complete one 30-minute quantitative/logical aptitude set plus 5 role-specific "
                    "technical interview questions under timed conditions."
                ),
                focus_skill="Aptitude & Core CS",
                estimated_minutes=75,
                completed=False,
            ),
            RoadmapTask(
                id=f"rm-7d-{uuid.uuid4().hex[:8]}",
                plan_type="7_day",
                day_label="Day 7",
                title="Full Mock Interview & STAR Story Polish",
                description=(
                    f"Run a 45-minute mock interview in CareerPilot AI targeting {target_role} and refine "
                    "your HR/project explanations."
                ),
                focus_skill="Interview Readiness",
                estimated_minutes=60,
                completed=False,
            ),
        ]
    )

    thirty_day: list[RoadmapTask] = []
    week_themes = [
        ("Days 1-7", "Foundations & Critical Gap Closure"),
        ("Days 8-14", "Hands-On Mini-Build & Algorithmic Depth"),
        ("Days 15-21", "Production Practices, Testing & System Design"),
        ("Days 22-30", "Mock Rounds, Resume Polish & Company Drills"),
    ]
    milestones_per_week = 3
    for w_idx, (range_label, theme) in enumerate(week_themes):
        for m_idx in range(milestones_per_week):
            skill = prioritized[(w_idx * milestones_per_week + m_idx) % len(prioritized)]
            if w_idx == 0:
                title = f"Core Mastery: {skill}"
                desc = SKILL_CURRICULUM.get(skill, ("", f"Build fluency in {skill} basics and solve guided exercises."))[1]
                mins = 90
            elif w_idx == 1:
                title = f"Applied {skill} Implementation for {target_role}"
                desc = f"Implement a real-world {skill} feature or 10 medium problems aligned with {target_role} screening."
                mins = 110
            elif w_idx == 2:
                title = f"Architecture, Debugging & {skill} Edge Cases"
                desc = f"Practice failure handling, time/space trade-offs, and automated unit testing around {skill}."
                mins = 100
            else:
                title = (
                    "Full Mock Technical + DSA Round"
                    if m_idx == 0
                    else (
                        "Aptitude & Core CS Revision (DBMS, OS, CN)"
                        if m_idx == 1
                        else f"Final {target_role} Readiness & Portfolio Audit"
                    )
                )
                desc = f"Simulate real placement rounds ({theme}) and verify weak spots."
                mins = 75

            thirty_day.append(
                RoadmapTask(
                    id=f"rm-30d-{uuid.uuid4().hex[:8]}",
                    plan_type="30_day",
                    day_label=f"Week {w_idx + 1} ({range_label})",
                    title=title,
                    description=desc,
                    focus_skill=skill if w_idx < 3 else "Interview Readiness",
                    estimated_minutes=mins,
                    completed=False,
                )
            )

    total_mins = sum(t.estimated_minutes for t in seven_day + thirty_day)
    return RoadmapResponse(
        id=f"roadmap-{uuid.uuid4().hex[:10]}",
        target_role=target_role,
        mode="offline_demo",
        route_context=route_context,
        seven_day_plan=seven_day,
        thirty_day_plan=thirty_day,
        total_estimated_minutes=total_mins,
        completed_count=0,
        total_count=len(seven_day) + len(thirty_day),
        streak_days=0,
        created_at=datetime.now(timezone.utc).isoformat(),
    )


def generate_roadmap(
    *,
    student: Optional[StudentProfile],
    target_role: str,
    skill_gaps: list[SkillGapItem],
    eligibility_results: list[EligibilityResult],
    route_context: str = "standard",
) -> tuple[RoadmapResponse, bool]:
    missing_skills = [g.skill for g in skill_gaps if not g.student_has]
    if not missing_skills and eligibility_results:
        for res in eligibility_results:
            for ms in res.missing_skills:
                if ms not in missing_skills:
                    missing_skills.append(ms)

    offline = _build_offline_roadmap(
        target_role=target_role,
        missing_skills=missing_skills,
        route_context=route_context,
        student=student,
    )

    if not is_gemini_available():
        return offline, False

    skills_str = ", ".join(student.skills) if student else "Unknown"
    missing_str = ", ".join(missing_skills[:8]) or "None identified"
    prompt = (
        f"Create a tailored 7-day sprint (exactly 7 items) and 30-day mastery plan (12 milestones) "
        f"for an engineering student targeting '{target_role}'.\n"
        f"Current skills: {skills_str}\n"
        f"Priority missing skills: {missing_str}\n"
        f"Pipeline route context: {route_context}"
    )
    try:
        parsed = generate_structured(
            prompt=prompt,
            system_instruction=(
                "You are a senior technical placement mentor. Produce concise, practical daily "
                "learning tasks focused on the student's actual skill gaps and target role."
            ),
            schema_cls=_GeminiRoadmapSchema,
        )
        seven_day = [
            RoadmapTask(
                id=f"rm-7d-{uuid.uuid4().hex[:8]}",
                plan_type="7_day",
                day_label=item.day_label,
                title=item.title,
                description=item.description,
                focus_skill=item.focus_skill,
                estimated_minutes=item.estimated_minutes,
                completed=False,
            )
            for item in parsed.seven_day_plan[:7]
        ]
        thirty_day = [
            RoadmapTask(
                id=f"rm-30d-{uuid.uuid4().hex[:8]}",
                plan_type="30_day",
                day_label=item.day_label,
                title=item.title,
                description=item.description,
                focus_skill=item.focus_skill,
                estimated_minutes=item.estimated_minutes,
                completed=False,
            )
            for item in parsed.thirty_day_plan[:12]
        ]
        if not seven_day or not thirty_day:
            raise GeminiFallbackError("Incomplete roadmap generated by Gemini.")

        total_mins = sum(t.estimated_minutes for t in seven_day + thirty_day)
        return (
            RoadmapResponse(
                id=f"roadmap-{uuid.uuid4().hex[:10]}",
                target_role=target_role,
                mode="gemini_ai",
                route_context=route_context,
                seven_day_plan=seven_day,
                thirty_day_plan=thirty_day,
                total_estimated_minutes=total_mins,
                completed_count=0,
                total_count=len(seven_day) + len(thirty_day),
                streak_days=0,
                created_at=datetime.now(timezone.utc).isoformat(),
            ),
            False,
        )
    except GeminiFallbackError:
        return offline.model_copy(update={"mode": "offline_fallback"}), True


def get_interview_questions(
    *,
    target_role: Optional[str] = None,
    category: Optional[str] = None,
    missing_skills: Optional[list[str]] = None,
) -> list[InterviewQuestion]:
    questions = list(QUESTION_BANK)

    # Add dynamic gap-focused questions if missing skills exist
    if missing_skills:
        for sk in missing_skills[:3]:
            if sk.lower() == "dsa":
                continue
            questions.append(
                InterviewQuestion(
                    id=f"q-gap-{sk.lower().replace(' ', '-')}",
                    role=target_role or "All",
                    category="Technical",
                    difficulty="Medium",
                    question=f"You are missing '{sk}' for your target shortlist. How would you explain its core purpose, common pitfalls, and a real project use case?",
                    key_concepts=[sk.lower(), "architecture", "trade-off", "testing", "performance"],
                    model_answer=(
                        f"Define what problem {sk} solves, describe how it fits into a production stack, "
                        "discuss one concrete configuration or scaling pitfall, and explain how you test or verify it."
                    ),
                    hint=f"Focus on practical usage, trade-offs, and testing for {sk}.",
                )
            )

    if target_role and target_role not in ("All", "All Roles", ""):
        questions = [
            q
            for q in questions
            if q.role == "All" or target_role.lower() in q.role.lower() or q.role.lower() in target_role.lower()
        ]

    if category and category not in ("All", ""):
        questions = [q for q in questions if q.category.lower() == category.lower()]

    return questions


def evaluate_interview_answer(
    *,
    question_id: str,
    question_text: str,
    category: str,
    target_role: str,
    key_concepts: list[str],
    model_answer: str,
    user_answer: str,
) -> tuple[InterviewFeedbackResponse, bool]:
    session_id = f"iv-{uuid.uuid4().hex[:10]}"
    now = datetime.now(timezone.utc).isoformat()

    if is_gemini_available():
        prompt = (
            f"Target Role: {target_role} | Category: {category}\n"
            f"Question: {question_text}\n"
            f"Expected key concepts: {', '.join(key_concepts)}\n"
            f"Student answer: {user_answer}\n"
            f"Evaluate fairly on a 0-100 scale with concrete strengths, missing concepts, and improvements."
        )
        try:
            parsed = generate_structured(
                prompt=prompt,
                system_instruction="You are a supportive FAANG technical interviewer scoring a candidate's response.",
                schema_cls=_GeminiFeedbackSchema,
            )
            return (
                InterviewFeedbackResponse(
                    session_id=session_id,
                    question_id=question_id,
                    score=parsed.score,
                    mode="gemini_ai",
                    strengths=parsed.strengths,
                    missing_concepts=parsed.missing_concepts,
                    improvements=parsed.improvements,
                    overall_feedback=parsed.overall_feedback,
                    model_answer=model_answer,
                    created_at=now,
                ),
                False,
            )
        except GeminiFallbackError:
            pass

    # Deterministic offline rubric scorer
    answer_low = user_answer.lower()
    words = [w for w in user_answer.strip().split() if w]
    matched_concepts = [c for c in key_concepts if c.lower() in answer_low]
    missing_concepts = [c for c in key_concepts if c.lower() not in answer_low]

    concept_ratio = len(matched_concepts) / max(len(key_concepts), 1)
    concept_pts = int(round(concept_ratio * 60))
    depth_pts = min(25, len(words) // 2)
    structure_bonus = 15 if any(tok in answer_low for tok in ("example", "because", "o(n)", "trade", "for instance", "step")) else 6
    score = max(15, min(100, concept_pts + depth_pts + structure_bonus))

    strengths: list[str] = []
    if matched_concepts:
        strengths.append(f"Covered key concepts: {', '.join(matched_concepts)}.")
    if len(words) >= 25:
        strengths.append("Provided a structured, detailed explanation.")
    if not strengths:
        strengths.append("Attempted the problem directly without leaving it blank.")

    improvements: list[str] = []
    if missing_concepts:
        improvements.append(f"Explicitly discuss: {', '.join(missing_concepts[:4])}.")
    if len(words) < 20:
        improvements.append("Expand your answer with concrete implementation steps or complexity analysis.")
    if structure_bonus < 15:
        improvements.append("Add a concrete example or trade-off ('because...', 'for example...', or Big-O).")

    tier_msg = (
        "Strong interview-ready answer!"
        if score >= 75
        else ("Good foundation—tighten missing technical terms." if score >= 50 else "Needs deeper technical specifics before interviews.")
    )

    return (
        InterviewFeedbackResponse(
            session_id=session_id,
            question_id=question_id,
            score=score,
            mode="offline_rubric" if not is_gemini_available() else "offline_fallback",
            strengths=strengths,
            missing_concepts=missing_concepts,
            improvements=improvements,
            overall_feedback=f"{tier_msg} (Offline Rubric Score: {score}/100)",
            model_answer=model_answer,
            created_at=now,
        ),
        is_gemini_available(),
    )
