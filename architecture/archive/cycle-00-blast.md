# Cycle 0 Archive — Legacy B.L.A.S.T. Execution History

> **Archived:** 2026-11-24 upon adopting the **S.C.O.P.E.** Framework (`AGENTS.md` + `architecture/`).
> Legacy planning documents `UI_IMPLEMENTATION_PLAN.md` and `GIT_IMPLEMENTATION_PLAN.md` remain at the repository root for historical reference.

---

## Archived `task_plan.md` (B.L.A.S.T. Cycle 0)

# SkillVerify — Master Task Plan
> **CSE 4181 · Mobile Application Development · Team Unemployed**
> Stack: React (Frontend) + NestJS (Backend) | Updated: 2026-09-01

---

### Team Roster & Ownership

| Member | ID | Primary Domain |
|---|---|---|
| **Zesrab Tanjeel Khan** | 0112230941 | Backend (NestJS), Auth & RBAC, CV Generation |
| **Muntaka Tasnim Rahman** | 0112230954 | Frontend (React), Applicant UX & Leaderboard |
| **Mohammad Akibul Hasan** | 0112230167 | Frontend (React), Employer Dashboard & Admin Console |

### Phase Map (B.L.A.S.T)

| Phase | Code | Weeks | Focus |
|---|---|---|---|
| Blueprint | B | 1-2 | Architecture, schemas, Figma, DB design |
| Link | L | 2 | Backend connections, env verification |
| Architect | A | 3-8 | Role-based feature build |
| Stylize | S | 8 | UI refinement, CV polish, leaderboard |
| Trigger | T | 9 | QA, bug fixes, deployment, presentation |

### Week 1 - Research & Design (Blueprint)
- Zesrab: Draft `gemini.md` TypeScript interfaces (Auth, Quiz, Course, CV); Define NestJS module tree (auth, quiz, course, cv, leaderboard, admin); Choose database: Firebase Firestore vs MongoDB Atlas; Set up monorepo structure (`/frontend`, `/backend`, `/shared/types`); Initialize NestJS project with TypeScript strict mode.
- Muntaka: Wireframe Applicant flows (Browse -> Quiz -> Pass/Fail -> Groom -> Reapply); Create Figma prototype; Define shared React component library structure.
- Akibul: Wireframe Employer flows (Post Job -> Create Quiz -> Upload Course -> View Leaderboard); Wireframe Admin Console; Set up React project with Vite + TailwindCSS + shadcn/ui.

### Week 2 - Figma Finalization & DB Connection (Blueprint -> Link)
- Zesrab: Configure `.env`; Write DB connection verification script (`scripts/verify-db.js`); Write Cloud Storage connection verification script; Set up NestJS `ConfigModule` and `DatabaseModule`; Initialize Mongoose/Firebase Admin SDK.
- Muntaka: Finalize Applicant screens; Set up React Router v6 route structure for Applicant role; Build `AuthContext` + `useAuth` hook skeleton.
- Akibul: Finalize Employer + Admin screens; Set up React Router v6 route structure for Employer and Admin roles; Build role-based `PrivateRoute` wrapper component.

### Week 3 - Auth, Job Circulars & Quiz Engine (Architect - Layer 4)
- Zesrab: Implement `AuthModule`, `UserModule`, `JobModule`, `QuizModule`; Write unit tests (`AuthGuard`, `RolesGuard`, `QuizGrader`).
- Muntaka: Build Login/Register pages; Job Browse page; Quiz page (question renderer, timer, submit handler).
- Akibul: Build Employer Login page; Employer Dashboard; Quiz Builder.

### Week 4 - Applicant Flow: Pass/Fail Gate (Architect - Layer 1)
- Zesrab: Enforce gating (`RULE-001`); Implement `QuizAttemptModule` (`RULE-002`); Add attempt state machine.
- Muntaka: Build Quiz Result page; Integrate gating; Build Applicant Profile page.
- Akibul: Build Employer Applications Received list; Add Last Updated timestamp display.

### Week 5 - Grooming Course Build (Architect - Layer 2 + Layer 4)
- Zesrab: Implement `CourseModule`, `ProgressModule`; Integrate Cloud Storage; Enforce course-completion check before final quiz attempt (`RULE-003`).
- Muntaka: Build Grooming Course Dashboard; Module completion tracker; Gate Final Attempt button.
- Akibul: Build Course Creator; Course Completion View.

### Week 6 - CV Auto-Generation (Architect - Layer 4)
- Zesrab: Implement `CVModule` (Puppeteer + Handlebars); Define CV template; Store generated PDF to Cloud Storage; Expose `GET /cv/:applicantId`.
- Muntaka: Build CV Preview page; Add Regenerate CV button.
- Akibul: Integrate CV download into Employer Leaderboard; Build CV Download Manager (top N CVs as ZIP — deferred to Cycle 2).

### Week 7 - Leaderboard & Ranking (Architect - Layer 1 & 2)
- Zesrab: Implement `LeaderboardModule`; Expose `GET /leaderboard/:jobId` (employer + applicant-limited views).
- Muntaka: Build Applicant Leaderboard page.
- Akibul: Build Employer Leaderboard page; Select Top N bulk action (deferred to Cycle 2).

### Week 8 - Admin Console & Stylize (Architect - Layer 3 + Stylize)
- Zesrab: Implement `AdminModule` system-wide overrides; Audit logging; Finalize RBAC.
- Muntaka: UI refinement pass for Applicant flows; Loading skeletons.
- Akibul: Build Admin Console (user management, company management, content moderation); UI refinement pass for Employer + Admin dashboards.

### Week 9 - QA, Bug Fixes & Launch (Trigger)
- Zesrab: E2E test applicant & employer journeys; Security audit; Deploy backend; Configure production env vars.
- Muntaka: Cross-browser + responsive testing; Accessibility audit (WCAG 2.1 AA); Fix critical UI bugs.
- Akibul: Integration testing; Admin Console edge case testing; Deploy frontend; Finalize presentation slides and demo video.

### Risk Register
- PDF generation instability (Puppeteer): Fallback to `pdfmake`; test in CI.
- NestJS DI failures on module lazy-loading: Use `forwardRef()` pattern; integration test all guards.
- Quiz attempt state corruption: Implement idempotent state machine with DB transactions.
- Cloud Storage costs: Use Firebase free tier; cap file sizes.
- Team merge conflicts on shared types: Lock `gemini.md` interfaces; PR review required for changes.

---

## Archived `progress.md` (B.L.A.S.T. Cycle 0)

> Updated: 2026-09-05 | Governed by `gemini.md`
> Reported Status at Cycle 0 Close: BLAST Execution Complete (90% Trigger)

### Cycle 0 Milestones
- `task_plan.md`, `findings.md`, `progress.md`, `gemini.md` created.
- Monorepo workspaces (`/shared`, `/backend`, `/frontend`) established with `@skillverify/shared` compiled across apps.
- Mongoose connection layer with In-Memory auto-fallback & auto-seeder (`backend/src/database.helper.ts`, `backend/src/seed-data.ts`).
- Legacy test log reported 4 suites / 12 Jest tests passing on 2026-09-05 (`roles.guard.spec.ts`, `quiz.service.spec.ts`, `leaderboard.service.spec.ts`, `e2e-pipeline.spec.ts`) — subsequently broken during post-v1.0 feature additions (`Cannot find module '@skillverify/shared'`, re-baselined in Cycle 1).
- Toast notification context and Handlebars/Puppeteer CV template integrated.
- Additional v1.2.0 modules built outside Cycle 0 tracking: `notifications`, `badges`, `public`, `messages`, `ai`, `analytics`, `admin` pipeline extensions.
