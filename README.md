![SkillVerify — Don't trust resumes. Verify them.](docs/assets/hero-banner.jpg)

# SkillVerify

**Proctored Skill Verification, Remedial Grooming & Tamper-Proof Credential Hiring Platform**

SkillVerify replaces unverified, self-reported resume claims with role-specific proctored assessments, structured second-chance remediation courses, auto-generated verified CVs, and cryptographically verifiable skill badges—wrapped in a Soft Neo-Brutalist web experience.

---

## Interface Showcase

Explore the verified job board, employer skill-pipeline dashboard, and cryptographic credential verification portal (`RULE-020` / `RULE-023`).

![SkillVerify Showcase — Verified Job Board, Employer Dashboard, and Badge Verification Portal](docs/assets/showcase-light.png)

---

## AI Assessment, Grooming Course & Proctored Quiz

End-to-end verification workflow: draft quiz questions with **AI / ML** (Tokens.bd Cloud Gateway with Ollama & deterministic fallback), build remediation **grooming courses with micro-checkpoints**, and deliver **proctored SkillGate assessments** with server-enforced timers and integrity telemetry.

![SkillVerify Assessment Workflow — AI Assessment Generator, Course & Micro-Checkpoint Creator, and SkillGate Assessment Session](docs/assets/assessment-workflow-light.png)

---

## Key Capabilities

- **Proctored Skill-Gated Applications (`RULE-001`, `002`, `011`, `015`, `017`, `018`):**
  - Applicants must pass a role-specific quiz before unlocking application submission.
  - Supports 10–40 question pools with randomized 10–20 question subsets, option shuffling, single-choice and multi-select grading, server-enforced timers (with a 15-second network grace window), and advisory exam integrity telemetry.
- **Remedial Grooming & Checkpoint Micro-Quizzes (`RULE-003`, `019`):**
  - Candidates who do not pass Attempt 1 unlock an employer-curated grooming track (text, video, and downloadable resources) with module checkpoints that gate their second and final attempt.
- **Auto-Generated Verified CVs & Cryptographic Skill Badges (`RULE-004`, `020`, `023`):**
  - Manual CV uploads are forbidden—CVs are rendered dynamically from verified applicant profile data and authenticated assessment scores using Handlebars + Puppeteer.
  - Passing candidates earn Bronze, Silver, or Gold Skill Badges backed by unique 12-character hex verification codes and privacy-safe public portfolios (`/verify/:slug`) that never expose email or phone numbers.
- **Employer Hiring Pipeline & Scoped Leaderboards (`RULE-005`, `006`, `013`, `021`, `022`):**
  - Strictly scoped per `(companyId, jobId)` candidate rankings (applicants see only their own rank and score), pipeline stage management, interview scheduling, offer letters, and direct messaging.
- **Multi-Engine AI Assistance (`RULE-024`, `025`, `026`):**
  - Server-side AI gateway supporting **Tokens.bd** (`https://tokens.bd/v1`), Ollama cloud/local fallback, and deterministic templates for draft quiz generation, grooming course drafting, and candidate skill-gap study briefs.
- **Admin Governance Console (`RULE-007`, `010`, `014`):**
  - User, company, job, quiz, and course moderation, assessment state overrides, and immutable audit logs.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Shared Contracts** | `@skillverify/shared` — TypeScript interfaces, enums, and constitutional DTOs |
| **Backend API** | `@skillverify/backend` — NestJS 10, Mongoose 8 (MongoDB), Passport JWT, Firebase Admin Storage, Puppeteer + Handlebars, Tokens.bd / Ollama AI Gateway |
| **Frontend SPA** | `@skillverify/frontend` — React 18, Vite 5, React Router v6, TanStack Query, Zustand, TailwindCSS (Soft Neo-Brutalism) |

---

## Monorepo Structure

```text
skillverify/
├── shared/          # Canonical TypeScript contracts (@skillverify/shared)
├── backend/         # NestJS 10 REST API & PDF/AI engines (@skillverify/backend)
├── frontend/        # React 18 + Vite 5 Soft Neo-Brutalist SPA (@skillverify/frontend)
├── docs/assets/     # README banner, shotgraft light-mode mockups & .shotspec.json sidecars
├── scripts/         # Connectivity & verification scripts (DB, storage, Tokens.bd AI, seed)
├── architecture/    # S.C.O.P.E. schemas, ADRs, SOPs, and maintenance runbooks
├── AGENTS.md        # Project constitution & S.C.O.P.E. gates
├── PRODUCT.md       # Product brief & operating context
├── DESIGN.md        # Soft Neo-Brutalist design tokens & component recipes
└── gemini.md        # Constitutional TypeScript interfaces & business rules (v1.3.0)
```

---

## Quick Start

### Prerequisites

- **Node.js** 18+ and **npm** 9+
- Optional for production-parity: MongoDB (local or Atlas), Firebase Admin Storage bucket, and a **Tokens.bd** API key (`TOKENS_API_KEY`)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` at the repository root and populate your local values (never commit `.env`):

- `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`
- Optional AI Gateway: `TOKENS_API_KEY`, `TOKENS_BASE_URL`, `TOKENS_DEFAULT_MODEL`, `OLLAMA_HOST`
- Optional Cloud Storage: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET`

Optionally create `frontend/.env.local` with:

```env
VITE_API_BASE_URL=http://localhost:3001/api
```

> **Local Dev Fallback:** When local MongoDB or Firebase credentials are not configured in development, SkillVerify supports an embedded in-memory MongoDB server (auto-seeded with demo data) and local mock storage.

### 3. Build Shared Contracts & Run

```bash
# Compile @skillverify/shared types
npm run build:shared

# Start both backend (http://localhost:3001) and frontend (http://localhost:5173)
npm run dev
```

### Useful Verification & Build Commands

```bash
npm run verify:db                  # Check MongoDB connectivity
npm run verify:storage             # Check Firebase Storage / local mock fallback
npm run verify:ai                  # Check auth readiness, Tokens.bd gateway & Ollama fallback
npm run build                      # Full workspace build (shared + backend + frontend)
npm --workspace=backend test       # Run backend Jest unit & pipeline tests
```

---

## Visual Assets

The light-mode interface showcase and assessment workflow mockups were rendered deterministically offline using **shotgraft** with canonical `.shotspec.json` sidecars stored in [`docs/assets/`](docs/assets/).

---

## Team Roster (`CSE 4181 · Team Unemployed`)

| Member | ID | Primary Domain |
|---|---|---|
| **Zesrab Tanjeel Khan** | `0112230941` | Backend (NestJS), Auth & RBAC, CV Generation |
| **Muntaka Tasnim Rahman** | `0112230954` | Frontend (React), Applicant UX & Leaderboard |
| **Mohammad Akibul Hasan** | `0112230167` | Frontend (React), Employer Dashboard & Admin Console |
