# SkillVerify — Cycle 1 Master Task Plan (S.C.O.P.E.)

> **Governed by:** `AGENTS.md` | **Tier:** T1 Production | **Updated:** 2026-11-24
> **Prior Cycle Archive:** `architecture/archive/cycle-00-blast.md`

---

## Phase 0 Retrofit & Cycle 1 — Delta 1A (Functional, Stack & Schema Specification)
*Status: Completed & Confirmed by User (2026-11-24)*

- [x] Archive legacy B.L.A.S.T. `task_plan.md` and `progress.md` into `architecture/archive/cycle-00-blast.md`
- [x] Create root constitution `AGENTS.md` (`< 150` lines, no YAML frontmatter, `T1 Production`)
- [x] Sanitize `.env.example` (variable names only) and update `.gitignore` (`.tmp/`, `.data/`, `.worktrees/`, `.taste-skill/`)
- [x] Initialize `.agents/mcp_config.json` (keyless `context7`) and `.agents/hooks.json` (Windows-safe quoted `Stop` typecheck)
- [x] Author `architecture/schemas.md` (`RULE-001`–`RULE-026`, Tokens.bd + AI Course + Skill-Gap DTOs, MongoDB indexes, RBAC matrix)
- [x] Sync `gemini.md` to `v1.3.0` (matching `architecture/schemas.md`)
- [x] Author `architecture/decisions.md` (`ADR-001`–`ADR-004`), `architecture/maintenance.md`, and stack SOPs (`auth.md`, `data.md`, `security.md`, `ai-gateway.md`)
- [x] Update `findings.md` with 12-Layer Decision Table, 14 audit findings, Continuation Track routing, and T1 threat sketch
- [x] Update `progress.md` with Cycle 1 Audit Baseline & Phase 0/Delta 1A proof
- [x] **Phase 1A Checkpoint (Hard Stop):** Confirmed by user (`2026-11-24`)

---

## Subphase Delta 1B — UI Extension Specification (Preserving `DESIGN.md`)
*Status: Completed Execution — Paused at Gate 1 Approval*

- [x] Read `frontend-design` (`SKILL.md`) and `impeccable` (`SKILL.md`, `reference/init.md`, `reference/shape.md`, `reference/operate.md`)
- [x] Create root `PRODUCT.md` (`<!-- impeccable:product-schema 1 -->`) capturing users, positioning, constraints (`RULE-001`–`RULE-026`), and accessibility target
- [x] Extend `DESIGN.md` (`v1.1.0`, additive only) with Section `8.1` (`neo-yellow`/`neo-mint` token aliases + WCAG dark-mode contrast invariant) and Section `10` (Cycle 1 Delta component recipes)

### 1B.1 Surface Mode & Skill Mapping
| Surface / Route | `impeccable` Mode | Governing Design Focus |
|---|---|---|
| `/` (`LandingPage`) | **Persuade** | Keep existing hero, Before/After slider, branching diagram, FAQs; add concise link to `/verify`. |
| `/verify` (`BadgeVerifyPage`) & `/verify/:slug` | **Experience** | Artifact-first layout: cryptographic lookup bar + collectible metallic Gold/Silver/Bronze verification card (`RULE-020`, `RULE-023`). |
| `AiQuizGeneratorModal`, `AiCourseGeneratorModal`, `SkillGapBriefPanel`, `QuizBuilderPage`, `CourseCreatorPage`, `JobDetailsPage` | **Operate** | Fixed `rem` scale, scanability, inline progressive disclosure over unnecessary modals, explicit BDT/USD cost labels, active-voice CTAs. |

### 1B.2 Two-Pass `frontend-design` Self-Critique (Defaults Rejected)
1. **Rejected Modal-First Reflex on `JobDetailsPage`:** Instead of hiding the AI Skill-Gap Brief inside another modal popup, `SkillGapBriefPanel` lives inline inside the Required Skills / Remediation block so candidates compare missing skills directly against their study checklist (`impeccable/reference/operate.md`).
2. **Rejected Decorative Eyebrows & Generic Copy:** Removed generic `"AI MAGIC"` labels and vague `"Submit"` buttons in favor of rule-anchored, active-voice labels: `"Generate Questions"`, `"Generate Course Draft"`, `"Generate Study Plan"`, `"Replace Curriculum Draft"`, `"Verify Credential"`.
3. **Rejected White-on-Bright Dark-Mode Anti-Pattern:** Identified and banned `dark:text-white` inside `bg-main`/`bg-neo-yellow`/`bg-neo-mint`/`bg-[#FFFDF5]`/`bg-yellow-50` containers and `dark:text-black` inside `bg-alert-red` badges.

### 1B.3 Screen-by-Screen Wireframes & Active-Voice CTAs

1. **Shared `AiEngineSelector` + Gateway Status Strip** *(embedded in `AiQuizGeneratorModal`, `AiCourseGeneratorModal`, `SkillGapBriefPanel`)*:
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ [Provider: Auto (Tokens.bd → Ollama → Template) v] [Model: DeepSeek v] │
│ Status: [● Tokens.bd Ready · Wallet $12.50]   Rate: ৳37.5 / ৳150 per 1M│
└─────────────────────────────────────────────────────────────────────────┘
```
2. **`AiCourseGeneratorModal`** *(`CourseCreatorPage` — CTA: `"Generate Course Draft"` → `"Append Modules"` / `"Replace Curriculum Draft"`)*:
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ AI Curriculum Generator [RULE-024 DRAFT]                            [X] │
├─────────────────────────────────────────────────────────────────────────┤
│ [Modules: 4 v]   [x] Include Checkpoint Micro-Quizzes (RULE-019)        │
│ [ AiEngineSelector + Gateway Status Strip ]                             │
│ ┌─ Preview Modules (3–6) ─────────────────────────────────────────────┐ │
│ │ Module 1 (TEXT) + Checkpoint Question [bg-neo-mint correct key]     │ │
│ └─────────────────────────────────────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────────────────┤
│ Cancel                  [Append Modules] [Replace Curriculum Draft ->]  │
└─────────────────────────────────────────────────────────────────────────┘
```
3. **Inline `SkillGapBriefPanel`** *(`JobDetailsPage` — CTA: `"Generate Study Plan"`)*:
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Personalized Skill-Gap Study Plan        [Provider v] [Model v] [Btn]   │
│ Summary: 2-3 sentence readiness diagnosis (RULE-026: no quiz access)    │
│ [HIGH]   TypeScript Generics — Focus: ... — Practice: ...               │
│ [MEDIUM] NestJS Guards       — Focus: ... — Practice: ...               │
└─────────────────────────────────────────────────────────────────────────┘
```
4. **Public Badge Verifier (`/verify`)** *(CTA: `"Verify Credential"`)*:
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ [SHIELD] Verify SkillVerify Credential (RULE-020 · RULE-023)            │
│ [ 9F4A2C81B07E                              ] [ Verify Credential ]     │
├─────────────────────────────────────────────────────────────────────────┤
│ [GOLD TIER] [VERIFIED VALID]   Candidate: <Name> · Score: 94%           │
│ Skill: TypeScript · Role: Senior Backend · Issued: Nov 2026             │
│ Privacy Seal: Contact details hidden per RULE-023                       │
└─────────────────────────────────────────────────────────────────────────┘
```

### 1B.4 Five Essential UI States Matrix (Mandatory per View)
| Surface | Loading | Empty / Idle | Success | Partial Error | Fatal Error |
|---|---|---|---|---|---|
| **`AiQuizGeneratorModal` & `AiCourseGeneratorModal`** | Disabled CTAs + spinner + `"Drafting..."` | Config form + `AiEngineSelector` + `RULE-024` notice | Draft preview + `source` / `modelUsed` / `requestId` + `"Replace"` / `"Append"` | Tokens.bd unavailable/429 warning banner while showing Ollama/Template fallback result | Inline red `NeoCard` explaining error + `"Retry"` / switch provider |
| **`SkillGapBriefPanel`** | Skeleton lines inside inline panel | `"Generate Study Plan"` CTA + missing-skills count | Summary + prioritized `studySteps` cards + `source` badge | Fallback to `template` brief with amber advisory note | Inline alert card with `"Try Again"` button (never blocks job details/quiz CTA) |
| **`/verify` (`BadgeVerifyPage`)** | Centered spinner + `"Checking cryptographic code..."` | Instructional prompt + example 12-char format | Metallic Tier certificate card + `"Copy Share Link"` | Invalid code format (< 12 hex chars) inline field validation | `"Invalid or Unregistered Credential"` alert card + `"Clear & Retry"` |

### 1B.5 Track C Contrast & Token Remediation Targets (Executed in Phase 4)
- `frontend/tailwind.config.js` (define `neo-yellow` & `neo-mint` aliases)
- `frontend/src/components/quiz/AiQuizGeneratorModal.tsx`
- `frontend/src/components/pipeline/MessageThreadModal.tsx`
- `frontend/src/components/ui/NeoBadge.tsx` & `NeoButton.tsx`
- `frontend/src/components/Navbar.tsx`
- `frontend/src/pages/employer/QuizBuilderPage.tsx` & `CourseCreatorPage.tsx`
- `frontend/src/pages/applicant/JobDetailsPage.tsx`, `ApplicantProfilePage.tsx`, `GroomingPage.tsx`, `MyApplicationsPage.tsx`, `QuizPage.tsx`
- `frontend/src/pages/public/PublicPortfolioPage.tsx` & `frontend/src/pages/LandingPage.tsx`

---

## Gate 1 Approval Checklist (Macro Blueprint — Hard Stop)
- [x] **Subphase 1A locked:** Functional discovery, Tier (`T1 Production`), 12-Layer Decision Table, 10-skill inventory, T1 threat sketch (`findings.md`), and schemas/contracts (`architecture/schemas.md` + `gemini.md` v1.3.0) confirmed.
- [x] **Subphase 1B locked:** `frontend-design` + `impeccable` `SKILL.md` read; `PRODUCT.md`, `DESIGN.md` `v1.1.0` (preserving Soft Neo-Brutalism), and screen-by-screen UI plan in `task_plan.md` completed.
- [x] **Gate 1 Approval (Hard Stop):** User explicitly approved the Macro Blueprint (`2026-11-24`).

---

## Phase 2 — Connections (Connectivity & Credentials)
*Status: Completed Execution — Paused at Phase 2 Checkpoint*

- [x] Create `.agents/rules/ui-components.md` with valid `trigger: glob` frontmatter (`globs: "frontend/src/**/*.tsx"`).
- [x] Validate `.agents/mcp_config.json`, `.agents/hooks.json`, and `.agents/rules/ui-components.md` syntax and secret-free posture.
- [x] Create `scripts/verify-tokens-bd.js` and add `"verify:ai": "node scripts/verify-tokens-bd.js"` to root `package.json`.
- [x] Execute `npm run verify:db`, `npm run verify:storage`, `npm run verify:ai`, and check git remote + `.github/workflows` readiness.
- [x] Log exact handshake results and any missing-credential advisories in `progress.md`.
- [x] **Phase 2 Checkpoint (Hard Stop):** Confirmed complete by user (`2026-11-27`).

---

## Phase 3 — Organization: Vertical Feature Slices
*Status: Completed Execution — Paused at Phase 3 Checkpoint (`2026-11-27`) | Rule: `<= 5` code files per slice, TDD (Red -> Green), SOP check, Code Review Gates A/B/C*

- [x] Read Phase 3 skills (`test-driven-development`, `systematic-debugging`, `verification-before-completion`, `requesting-code-review`, `tokens-bd-api`, `vercel-react-best-practices`) and `architecture/*.md` SOPs
- [x] **Slice 3.1 (Track B #10, #14 devDep | 2 files):** Sync `shared/types/public.ts` with `v1.3.0` AI contracts; add Jest `moduleNameMapper` & `mongodb-memory-server` devDep in `backend/package.json`
- [x] **Slice 3.2A (Track B #2, #3, #13 | 4 files):** Enforce employer ownership on `QuizService.getQuizByJobId` & `LeaderboardService.getLeaderboard`; fix `/quiz/:jobId` and `/my-applications` notification links
- [x] **Slice 3.2B (Track B #5, #9, #12 | 5 files):** Fix `MessagesService.getThread` applicant authorization (`RULE-021`), escape `$regex` in `JobsService.findAll`, and resolve `api.defaults.baseURL` in `frontend/src/api/client.ts`
- [x] **Slice 3.3 (Track A #7, #8, #13 | 5 files):** Enforce immutable per-cycle `startedAt` (`RULE-011`), `GROOMING_REQUIRED -> GROOMING_COMPLETE` (`RULE-003`), `FINAL_FAILED -> LOCKED` (`RULE-010`), and clean admin override/delete (`RULE-014`)
- [x] **Slice 3.4 (Track A #1, #6 | 5 files):** SHA-256 hashed single-use password reset tokens (no prod HTTP leak) + `JwtStrategy`/refresh status checks + `isPublic`/`publicSlug` validation (`409 Conflict`)
- [x] **Slice 3.5A (Track B #4, #14 + Layer 11 | 5 files):** Add `/api/healthz/live` & `/api/healthz/ready`, `CLIENT_URL` CORS allowlist, `/storage-mock` dev static mount, and lazy `mongodb-memory-server` import
- [x] **Slice 3.5B (T1 Layer 9 | 5 files):** Configure global `@nestjs/throttler` (`AppThrottlerGuard` tracking user/IP) with `@SkipThrottle()` on health probes
- [x] **Slice 3.5C (T1 Layer 2 & 4 | 4 files):** Enforce `class-validator` DTOs + `@Throttle` on `AuthController` and active-account check in `JwtStrategy`
- [x] **Code Review Gate A:** Review Slices `3.1`–`3.5C` (`git diff`), fix Critical/Important issues, run `npm run build` & `npm --workspace=backend test`
- [x] **Slice 3.6A (Delta 1 Backend | 4 files):** Implement `TokensBdGatewayService` (`CURATED_TOKENS_MODELS`, 60s cached `/models` + `/tokens/usage`, `chatJsonCompletion`, error/retry mapping) and refactor `QuizGeneratorService`
- [x] **Slice 3.6B (Delta 2 & 3 Backend | 4 files):** Implement `CourseGeneratorService` (`RULE-019`, `RULE-024`) and `SkillBriefService` (`RULE-026`, zero quiz access)
- [x] **Slice 3.6C (Delta AI Routes | 2 files):** Expose `GET /api/ai/status` (billing redacted for applicants), `POST /api/ai/generate-course`, and `POST /api/ai/skill-gap-brief` with `@Throttle`
- [x] **Code Review Gate B:** Review Slices `3.6A`–`3.6C` (`git diff`), fix Critical/Important issues, run `npm run build` & `npm --workspace=backend test`
- [x] **Slice 3.7 (Delta 1 UI | 3 files):** Map `neo-yellow`/`neo-mint` in `frontend/tailwind.config.js`, build shared `AiEngineSelector`, and upgrade `AiQuizGeneratorModal`
- [x] **Slice 3.8 (Delta 2 UI | 2 files):** Build `AiCourseGeneratorModal` and integrate into `CourseCreatorPage` (`RULE-019`, `RULE-024`)
- [x] **Slice 3.9 (Delta 3 UI | 2 files):** Build inline `SkillGapBriefPanel` and integrate into `JobDetailsPage` (`RULE-026`)
- [x] **Slice 3.10 (Delta 4 UI | 5 files):** Build `/verify` (`BadgeVerifyPage`) and wire navigation links in `App.tsx`, `Navbar.tsx`, `LandingPage.tsx`, and `PublicPortfolioPage.tsx`
- [x] **Code Review Gate C & Phase 3 Checkpoint:** Review Slices `3.7`–`3.10`, run full `tsc` + Jest + `npm run build`, update `progress.md` & `AGENTS.md`, and **stop** before Phase 4 Polish.

---

## Phase 4 — Polish: Track C Look-Preserving Refinement
*Status: Completed Execution — Paused at Phase 4 Checkpoint (`2026-11-27`) | Track C Look-Preserving Only (`DESIGN.md` v1.1.0) | Scope Gate: `<= 5` code files per slice*

- [x] Read `impeccable`, `web-design-guidelines`, `vercel-react-best-practices`, and `verification-before-completion` `SKILL.md` files (+ `impeccable/reference/craft-floor.md`)
- [x] **Slice 4.1 (`5` files | `cc3b5b7`):** Global tokens, `:focus-visible` & `prefers-reduced-motion` (`index.css`), plus dark-mode contrast & keyboard a11y on `NeoButton.tsx`, `NeoBadge.tsx`, `Navbar.tsx`, `NotificationBell.tsx`
- [x] **Slice 4.2 (`5` files | `45d0c5e`):** Modal `Escape`/backdrop/focus restoration + empty-draft import guards & Finding #11 dark-mode contrast across `AiQuizGeneratorModal.tsx`, `AiCourseGeneratorModal.tsx`, `MessageThreadModal.tsx`, `QuizBuilderPage.tsx`, `CourseCreatorPage.tsx`
- [x] **Slice 4.3 (`5` files | `e72c521`):** Public & Landing contrast, hoisted FAQ data, pointer-event touch/keyboard slider, and clipboard safety across `App.tsx`, `LandingPage.tsx`, `BeforeAfterSlider.tsx`, `BranchingDiagram.tsx`, `PublicPortfolioPage.tsx`
- [x] **Slice 4.4 (`5` files | `9615ca4`):** Jobs, Skill-Gap Brief, Badge Verifier & Accordion contrast, `Set` lookups, `aria-live`, and error/retry states across `JobBrowsePage.tsx`, `JobDetailsPage.tsx`, `SkillGapBriefPanel.tsx`, `BadgeVerifyPage.tsx`, `NeoAccordion.tsx`
- [x] **Slice 4.5 (`4` files | `291cb75`):** Core applicant journey dark-mode contrast & focus rings across `QuizPage.tsx`, `GroomingPage.tsx`, `ApplicantProfilePage.tsx`, `MyApplicationsPage.tsx`
- [x] **Slice 4.6 (`5` files | `949c4ad`):** Employer portal & notifications dark-mode contrast fix (`EmployerDashboardPage.tsx`, `EmployerLeaderboardPage.tsx`, `EmployerAnalyticsPage.tsx`, `EmployerProfilePage.tsx`, `NotificationsPage.tsx`) + full monorepo verification (`shared` build, `backend` & `frontend` `tsc`, Jest, `npm run build`)
- [x] **Live `/browser` Verification:** Verified desktop (`1440x900`) & mobile (`390x844`), light & dark modes, all 5 UI states, and keyboard `Escape` modal flows across `/`, `/jobs`, `/jobs/:id`, `/verify`, `/verify/:slug`, `/employer/dashboard`, `QuizBuilderPage`, and `CourseCreatorPage`
- [x] **Phase 4 Checkpoint (Hard Stop):** Log proof & screenshots in `progress.md`, update `AGENTS.md`, and stop for user visual & UX sign-off before Phase 5 Execution. *(Confirmed & signed off by user `2026-11-27`)*

---

## Phase 5 — E: Execution, CI/CD & Gate 2 Production Readiness
*Status: Completed Execution & Gate 2 Staging Verified (`2026-11-28`) | Governed by `AGENTS.md`, `references/caching-and-scaling.md`, `references/skills-and-safety.md` (Deploy Rule)*

- [x] **Read Phase 5 Skills & References First:** `scope/SKILL.md`, `references/caching-and-scaling.md`, `references/skills-and-safety.md`, `references/config-templates.md`, `requesting-code-review/SKILL.md` + `code-reviewer.md`, `verification-before-completion/SKILL.md`
- [x] **Slice 5.1 (`3b1b450` | Layer 7 CI & Secret Scanning | 2 files):**
  - Created `.github/workflows/ci.yml` (`secret-scan` via `gitleaks/gitleaks-action@v2` + `verify-and-build` running `shared` build, `backend` & `frontend` `tsc --noEmit`, `npm --workspace=backend test`, `npm run build`)
  - Created `.gitleaksignore` documenting verified synthetic dummy key in historical commit `a7990b49` (`.env.example:22`)
  - Verified `gitleaks git --redact --no-banner` exits `0` locally
- [x] **Slice 5.2 (`da834db`, `2cf8224`, `8da4faf` | Layer 12 Structured Error Logging & Dependency Audit | 3 files):**
  - TDD Red → Green on `backend/src/common/filters/http-exception.filter.spec.ts` & `http-exception.filter.ts` (structured NestJS `Logger` JSON output, prod 500 redaction, URI/PEM/JSON secret redaction, bounded `requestId`, `[]` validation fallback)
  - Ran non-breaking `npm audit fix` + restored `@nestjs/common@10.4.22` in `package-lock.json` (`PROD` `42 -> 32`, `ALL` `60 -> 48`, `critical` `3 -> 1` install-time `tar@6.2.1` under `bcrypt@5.1.1`)
- [x] **Slice 5.3 (Operational Runbook & Findings Update):**
  - Finalized `architecture/maintenance.md` (env inventory, health/readiness & caching headers, Deploy Rule staging/prod runbooks, secret rotation, Tokens.bd cost caps/alerts, verified rollback procedure, Deferred revisit triggers)
  - Documented Cycle 1 `npm audit` triage and Cycle 2 major-version upgrade targets in `findings.md`
- [x] **Slice 5.4 (Pre-Gate 2 Code Review & Verification):**
  - Ran fresh read-only `requesting-code-review` subagent pass (`998de844-84ca-4364-a4ce-2a443e4d97f5`) on `949c4ad..2cf8224` + `architecture/maintenance.md`
- [x] **Slice 5.5 (`df463b2` | Review Remediation — Important #1 | 5 files):**
  - Centralized `resolveJwtSecret()` across `auth.service.ts`, `auth.module.ts`, `jwt.strategy.ts`, and `rate-limit.guard.ts` with TDD (`auth.service.spec.ts`), enforcing `>= 32`-char non-placeholder secrets in all non-dev/non-test environments
  - Validated full Gate 2 Production Readiness Checklist and logged fresh terminal evidence in `progress.md`; updated `AGENTS.md`
- [x] **Slice 5.6 (`c3a1701` | Updated `scope` Staging Security & Storage | 5 files):**
  - Added `securityHeadersMiddleware` (`X-Content-Type-Options`, `X-Frame-Options`, `CSP: frame-ancestors 'none'`, `Permissions-Policy`, `HSTS` in prod, `Cache-Control: private, no-store` on `/api/*` excl. `/api/healthz/*`) + `65s` keep-alive timeout in `main.ts`
  - Added `PUPPETEER_EXECUTABLE_PATH` support in `CVService.renderPdf` and production durable-storage enforcement in `StorageService` (`security-headers.spec.ts` `3/3` pass)
- [x] **Slice 5.7 (`88c3b92` | Vercel Frontend Config & Public SEO | 5 files):**
  - Added `frontend/public/favicon.svg`, `robots.txt`, `sitemap.xml`, Open Graph + description tags in `frontend/index.html`, and root `vercel.json` (SPA rewrite, immutable `/assets/*`, HTTP security headers)
- [x] **Slice 5.8 (Render Docker Blueprint, Gate 2 ADRs & Updated Verification | 3 infra + docs):**
  - Added multi-stage Chromium `Dockerfile`, `.dockerignore`, and `render.yaml` Blueprint (`starter` SLA + `/api/healthz/ready` + `sync: false` secrets)
  - Recorded `ADR-005` (`tar@6.2.1` install-time Accepted Risk) & `ADR-006` (Vercel + Render staging topology) in `architecture/decisions.md` and updated `architecture/maintenance.md` with spin-down/quota checks and `/browser` smoke test script (`Steps → Success Criteria → Cleanup`)
- [x] **Gate 2 Staging Execution & Sign-Off (`2026-11-28`):**
  - [x] Committed & pushed Slices `5.6–5.8` + Render Blueprint auto-JWT config (`832b89a`) to `origin/main`
  - [x] Deployed `skillverify-api-staging` on Render Free (`https://skillverify-api-staging-65n4.onrender.com`, MongoDB Atlas M0 + `TOKENS_API_KEY`) and wired Vercel (`https://skillverify-iota.vercel.app`, `VITE_API_BASE_URL` + Git redeploy `dpl_JCMVDuqUeADN4RqzAVJeR9ApxgXe`)
  - [x] Executed live `/browser` Gate 2 staging smoke test (`progress.md` §9.1) — ready to commit Gate 2 docs and close Cycle 1 with `/learn`

---

## Cycle 2 Backlog (Deferred by User)
- Employer Top-N Bulk CV ZIP Export (`EmployerLeaderboardPage`)
- Generated Offer Letter PDF (`OfferLetter.pdfUrl`)
