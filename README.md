<div align="center">

# CareerPilot AI

### Multi-Agent AI Career Guidance & Placement Intelligence Platform

[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React 18](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=000000)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Google Antigravity SDK](https://img.shields.io/badge/Antigravity_SDK-0.1.24-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://github.com/google-antigravity/antigravity-sdk-python)
[![SQLite](https://img.shields.io/badge/SQLite-WAL_Mode-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)

**5 specialized AI agents • Real-time SSE 3D Agent Topology • Deterministic Python eligibility math • Interactive What-If Career Simulator • Runs 100% offline or with Google Gemini & Antigravity Python SDK**

</div>

---

> **Academic & Fictional Data Notice:** All 20 company profiles and eligibility criteria in `backend/data/jobs.json` (including **Company A**) are fictional demonstration records built for evaluating multi-agent orchestration — they are not live recruitment vacancies.

---

## Why CareerPilot AI?

Most student career tools are either static dashboards or single-prompt LLM wrappers that hallucinate CGPA rules and skill match percentages. **CareerPilot AI** separates **deterministic verification** from **agentic reasoning**:

- **Five independent Python agents** collaborate over a shared state object (`SharedWorkflowState`), recording real microsecond/millisecond timings and step-by-step state diffs.
- **Deterministic Python computes all math** — branch rules, CGPA cutoffs, backlog limits, alias normalization (`ML` → `Machine Learning`, `cpp` → `C++`), and exact `(matched / total) × 100` match percentages. LLMs never invent or override eligibility scores.
- **Works immediately without an API key** in **Offline Demo Mode**, and seamlessly upgrades to **Google Gemini (`gemini-3.5-flash`)** and the **Google Antigravity Python SDK (`google-antigravity`)** when configured in `backend/.env`.

---

## Multi-Agent Architecture

```mermaid
flowchart TD
    U["Student PDF Resume / Goal"] --> O["Agent 5: Orchestrator Agent<br/>(SharedWorkflowState + Conditional Routing + SSE)"]
    O -->|"Has Resume / Profile"| R["Agent 1: Resume Analysis Agent<br/>(PyMuPDF + Taxonomy / Gemini)"]
    O -->|"No Resume / Profile"| ASK["ask_for_resume_branch"]
    R --> J["Agent 2: Job Research Agent<br/>(20 Fictional Roles in SQLite)"]
    J --> E["Agent 3: Eligibility & Skill Matching Agent<br/>(100% Deterministic Rules + Alias Map)"]
    E -->|"0 Eligible Jobs"| CG["closest_gap_branch"]
    E -->|"1+ Eligible Jobs"| P["Agent 4: Career Preparation Agent<br/>(7/30-Day Roadmaps + Interview Coach)"]
    CG --> P
    P --> REP["Final Career Report + PDF Export + Audit Logs"]
```

### Conditional Routing Branches
1. **`standard_pipeline`** / **`antigravity_sdk_pipeline`**: Full 5-agent execution with tailored roadmaps and interview questions.
2. **`ask_for_resume_branch`**: Triggered when no student profile or resume text exists — skips downstream matching and prompts for PDF upload or Demo Student load.
3. **`closest_gap_branch`**: Triggered when `0` companies are eligible — surfaces the top 3 closest-fit opportunities and tunes roadmaps for gap recovery.
4. **`gemini_fallback_branch` / `antigravity_fallback_branch`**: Triggered automatically if Gemini/SDK credentials are missing, rate-limited (`429`), or fail Pydantic schema validation — falls back cleanly to deterministic offline execution.

---

## 11 Signature Features

1. **Interactive 3D Holographic AI Core (`CareerCore3D`)**: Mouse-draggable 3D icosahedron wireframe + 3 tilted gyroscopic orbital rings with 5 orbiting agent satellites that accelerate during live SSE orchestration.
2. **3D Neural Agent Topology (`LiveAgentGraph`)**: Interactive perspective 3D pipeline canvas with glowing energy conduits, animated data packets, status radar rings, and click-to-inspect Input/Output JSON slices.
3. **Shared-State Diff Inspector**: Chronological timeline revealing exact keys added or mutated in `SharedWorkflowState` by each agent.
4. **Deterministic What-If Career Simulator**: Real-time sliders/toggles for CGPA, backlogs, branch, and skills with high-leverage insights (e.g., *"Learn DSA → unlock 4 more jobs"*).
5. **Explainable Eligibility Audit**: Every company verdict includes green/red criteria chips and an expandable deterministic rule log (`student.cgpa >= job.min_cgpa`, skill alias matches).
6. **6-Domain Skill Radar & Demand Heatmap**: Recharts radar comparing candidate coverage vs. target market demand, ranked by company frequency.
7. **Resume Strength Score (`0–100`)**: Deterministic breakdown across academics, technical skills, projects, internships, and verification with prioritized tips.
8. **Interactive 7-Day & 30-Day Roadmaps**: Checkable daily tasks with estimated study time, streak counter, and SQLite + localStorage persistence.
9. **Mock Interview Mode + Score History**: Question bank across Technical, DSA, Aptitude, and HR with instant Gemini or offline rubric evaluation and trend chart.
10. **Power-User UX**: `Ctrl+K` Command Palette, Dark/Light theme toggle, skeleton loaders, toast notifications, and spatial glassmorphism UI.
11. **One-Click PDF Career Report Export**: Generates a multi-section placement readiness report (`fpdf2`) ready for faculty or placement review.

---

## Google Antigravity Python SDK Integration

CareerPilot AI integrates [`google-antigravity`](https://github.com/google-antigravity/antigravity-sdk-python) (`services/antigravity_service.py`) as an optional autonomous orchestration runtime:

- **5 Typed Custom Tools** registered in `LocalAgentConfig(tools=[...])`:
  - `analyze_student_profile`
  - `research_fictional_jobs`
  - `evaluate_deterministic_eligibility`
  - `simulate_skill_unlock`
  - `generate_career_roadmap`
- **Declarative Sandbox Policies**: Enforces `deny("*")` with explicit `allow(...)` only for the 5 CareerPilot tools (`CapabilitiesConfig(enable_subagents=False, enabled_tools=[])`) so shell/filesystem tools remain strictly blocked.
- **Live SSE Streaming**: Pipes `response.thoughts` (`agent_thought`) and `response.tool_calls` (`sdk_tool_call`) straight into the **Agent Activity** telemetry panel.

---

## Project Structure

```text
careerpilot-ai/
├── backend/
│   ├── agents/
│   │   ├── orchestrator.py        # Agent 5: Central coordinator, routing, retry-once, SSE
│   │   ├── resume_agent.py        # Agent 1: PDF/text parsing + Resume Strength scorer
│   │   ├── job_agent.py           # Agent 2: Role & criteria filtering over 20 demo jobs
│   │   ├── eligibility_agent.py   # Agent 3: Deterministic eligibility, radar & What-If math
│   │   ├── preparation_agent.py   # Agent 4: 7/30-day roadmaps & interview evaluator
│   │   └── state.py               # SharedWorkflowState & state-diff computation
│   ├── data/
│   │   ├── jobs.json              # 20 fictional demo job specs (including Company A)
│   │   └── sample_resume_arun.pdf # Ready-to-upload sample PDF resume
│   ├── services/
│   │   ├── antigravity_service.py # Google Antigravity SDK runtime & sandboxed tools
│   │   ├── database.py            # SQLite (WAL mode) 8-table schema & demo seeder
│   │   ├── gemini_service.py      # Gemini / Vertex Express structured JSON client
│   │   ├── pdf_service.py         # PyMuPDF extraction + corrupt/scanned PDF guards
│   │   └── report_service.py      # fpdf2 Career Report PDF generator
│   ├── tests/                     # 23 unit & integration tests (pytest)
│   ├── main.py                    # FastAPI server & SSE endpoints
│   ├── schemas.py                 # Pydantic v2 models
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/            # CareerCore3D, LiveAgentGraph, TiltCard3D, WhatIfSimulator...
│   │   ├── pages/                 # All 9 full-featured application pages
│   │   ├── hooks/                 # AppContext (SSE + state) & count-up animations
│   │   ├── services/api.ts        # Typed REST & EventSource SSE client
│   │   └── types/index.ts
│   ├── package.json
│   └── vite.config.ts
├── start.bat                      # One-click Windows launcher
└── README.md
```

---

## Quick Start (Windows — No Docker Required)

### Prerequisites
- **Python 3.11+** (`python --version`)
- **Node.js 20+ LTS** (`node --version`)

### Option 1: One-Click Launcher
1. Clone or download this repository.
2. Double-click **`start.bat`**.
   - Checks Python & Node.js, creates `backend/.env` from `backend/.env.example` if missing, installs any missing Python & npm dependencies, starts FastAPI (`http://127.0.0.1:8000`) and Vite (`http://localhost:5173`), and opens your browser.

### Option 2: Manual Startup
**Backend:**
```powershell
cd backend
python -m pip install -r requirements.txt
copy .env.example .env
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

**Frontend (new terminal):**
```powershell
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`**.

---

## Optional Gemini & Antigravity SDK Setup

CareerPilot AI works **100% offline** out of the box. To enable cloud LLM reasoning and live `google-antigravity` SDK orchestration, edit `backend/.env`:

```env
GEMINI_API_KEY=your_google_ai_studio_or_vertex_key
GEMINI_MODEL=gemini-3.5-flash
USE_ANTIGRAVITY_SDK=true
USE_VERTEX_AI=false
GOOGLE_CLOUD_PROJECT=
GOOGLE_CLOUD_LOCATION=us-central1
DATABASE_PATH=data/careerpilot.db
```

> Never commit `backend/.env` to a public GitHub repository. It is excluded by `.gitignore`.

---

## API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service status, active AI mode & Antigravity SDK status |
| `GET` | `/api/antigravity/info` | Registered SDK tools, auth mode & declarative security policies |
| `POST` | `/api/demo/load` | Load built-in demo student **Arun** (`BE AI & DS`, `7.65 CGPA`) |
| `POST` | `/api/resume/upload` | Upload & parse PDF resume via PyMuPDF |
| `PUT` | `/api/student` | Save verified/edited student profile to SQLite |
| `GET` / `POST` | `/api/jobs`, `/api/jobs/search` | List & filter the 20 fictional demo roles |
| `POST` | `/api/eligibility/check` | Run deterministic eligibility & skill radar calculation |
| `POST` | `/api/eligibility/simulate` | What-If Simulator (CGPA, backlogs, branch, skill unlocks) |
| `POST` | `/api/career/analyze` | Run full 5-agent pipeline (`auto`, `deterministic`, `antigravity`) |
| `GET` | `/api/career/stream` | Real-time Server-Sent Events (`agent_started`, `agent_thought`, `sdk_tool_call`, `state_updated`, `pipeline_completed`) |
| `POST` / `PATCH` | `/api/roadmap/generate`, `/api/roadmap/tasks/{id}` | Generate & persist 7/30-day task progress |
| `GET` / `POST` | `/api/interview/questions`, `/api/interview/feedback` | Mock interview questions & answer scoring |
| `GET` | `/api/report/pdf` | Download formatted Career Readiness PDF report |

---

## Running Verification Tests

```powershell
cd backend
python -m pytest -v
```

```powershell
cd frontend
npm run build
```

All **23 backend pytest tests** (deterministic eligibility, Company A `75%`/Eligible, DSA `+4` unlock, PyMuPDF error handling, orchestrator routing/retries, Antigravity SDK sandbox/streaming, and REST/SSE/PDF endpoints) and **TypeScript + Vite production build** pass cleanly.

---

## 3-Minute Demo Flow

1. Open **`http://localhost:5173`** → interact with the **3D Neural Core** on the Welcome Hero and click **Run Full Demo**.
2. Watch the **3D Neural Agent Topology** animate live on **Agent Activity**, inspect any node's Input/Output JSON, and expand **Shared-State Diff Inspector**.
3. Open **Eligibility Checker** → verify **Company A** (`Branch Pass`, `CGPA Pass`, `Backlogs Pass`, `Matched: Python, SQL, Flask`, `Missing: DSA`, **`75% Match`**, **`Eligible`**) → switch to **What-If Simulator** and click **`Learn DSA -> unlock 4 more jobs`**.
4. Visit **Skill Gap Analysis** (6-axis Radar), **Career Roadmap** (checkable tasks), **Interview Prep** (Mock Interview scorer), and **Resume Analysis** (upload `backend/data/sample_resume_arun.pdf`), then click **Export PDF**.
