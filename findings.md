# SkillVerify — Technical Findings, 12-Layer Decision Table & Threat Model

> **Cycle:** 1 (S.C.O.P.E. Retrofit & Delta Evolution) | **Tier:** T1 Production | **Updated:** 2026-11-24
> **Authoritative Contracts:** `@architecture/schemas.md` (mirrored in `gemini.md` v1.3.0)

---

## 1. Locked Delta 1A Discovery Summary & Surface Classification

- **North Star Goal:** Maintain a tamper-proof hiring platform where applicants prove skills via proctored assessments (`RULE-001`–`RULE-018`), remediate gaps through checkpointed grooming courses (`RULE-003`, `RULE-019`), and earn auto-generated CVs (`RULE-004`) and cryptographically verifiable badges (`RULE-020`), enhanced with **Tokens.bd** cloud AI generation.
- **Tier:** **T1 Production** (Promotes runtime DTO validation, rate limiting, health/readiness probes, and strict ownership/RBAC enforcement into Cycle 1).
- **Surface Classification:**
  1. **Public & Verification Surface:** `/` (Landing), `/jobs`, `/jobs/:id`, `/companies/:employerId`, `/verify` (Badge Lookup — Cycle 1 Delta), `/verify/:slug` (Public Portfolio — `RULE-023`), `/login`, `/register`, `/forgot-password`, `/reset-password`.
  2. **Authenticated App Surface:** Applicant (`QuizPage`, `GroomingPage`, `ApplicantProfilePage`, `CVPreviewPage`, `MyApplicationsPage`, `ApplicantLeaderboardPage`), Employer (`EmployerDashboardPage`, `CreateJobPage`, `EditJobPage`, `QuizBuilderPage`, `CourseCreatorPage`, `EmployerLeaderboardPage`, `EmployerAnalyticsPage`, `EmployerProfilePage`), Admin (`AdminDashboardPage`), Shared (`NotificationsPage`).
- **Aesthetic Constraint:** Preserve the incumbent **Soft Neo-Brutalist** `DESIGN.md` (`#FFDC58` Cyber Yellow, `#FFFDF5` Canvas, `#B4F481` Success Mint, hard black borders/offset shadows). Delta 1B extends UI components inside existing `DESIGN.md` tokens only.

---

## 2. The 12-Layer Decision Table (`T1 Production`)

| Layer | Status | Selected Tech | Rationale | Revisit Trigger |
|---|---|---|---|---|
| **1. Frontend** | Required | React 18 + Vite 5 + TailwindCSS (`DESIGN.md`) + React Query | Existing SPA with Soft Neo-Brutalist design system; Cycle 1 fixes undefined Tailwind tokens (`neo-yellow`/`neo-mint`), dark-mode contrast, and adds Delta 1B screens. | Migrate to SSR/Next.js only if SEO indexing of dynamic job pages becomes a business requirement. |
| **2. APIs & Backend** | Required | NestJS 10 + `class-validator` DTOs + Tokens.bd (`https://tokens.bd/v1`) / Ollama AI Gateway | Existing modular REST API; T1 promotes `forbidNonWhitelisted: true` DTO validation and adds Tokens.bd OpenAI-compatible AI gateway with Ollama/template fallback. | Split AI generation into async BullMQ worker jobs if P95 generation latency exceeds 30s at scale. |
| **3. Database & Storage** | Required | MongoDB (Mongoose 8) + Firebase Storage (dev static `/storage-mock` fallback) | Rich leaderboard aggregations and atomic state tracking; `mongodb-memory-server` strictly dev-only when local MongoDB is inactive. | Add MongoDB replica-set read replicas or S3/R2 storage when concurrent uploads/DB size exceed M0 limits. |
| **4. Auth & Permissions** | Required | Stateless JWT (`15m` access / `7d` refresh) + `JwtAuthGuard` + `RolesGuard` + Resource Ownership Checks | Enforces `Applicant` / `Employer` / `Admin` RBAC plus strict per-job `employerId` isolation and SHA-256 hashed password reset tokens. | Add MFA / OAuth2 SSO if enterprise employer accounts require SAML/OIDC (`T2`). |
| **5. Hosting & Deployment** | Lite | Monorepo build (`npm run build`) ready for Render/Railway (API) + Vercel/Netlify (SPA) | Cycle 1 prepares health probes, clean `.env.example`, and CI gates; actual staging/prod deploy occurs after Gate 2 approval. | Activate automated staging/prod deploys upon Cycle 1 Gate 2 sign-off. |
| **6. Cloud & Compute** | Lite | Single-instance Node.js + Puppeteer/Handlebars PDF engine | Handles current assessment + PDF generation workloads; `PUPPETEER_EXECUTABLE_PATH` configurable. | Switch to `pdfmake` or dedicated worker container if concurrent PDF renders exceed 512MB RAM (`SOP-002`). |
| **7. CI/CD & Version Control** | Required | Git + GitHub Actions CI (`tsc`, `jest`, `build`, `gitleaks` secret scan) | Prevents broken test suites (like current 0/4 Jest state) and secret leaks from reaching main. | Add Playwright E2E staging checks and canary rollbacks at `T2`. |
| **8. Security & RLS** | Required | Application-layer Tenant Isolation (RLS parity), `CLIENT_URL` CORS allowlist, `escapeRegex`, `RULE-023` PII stripping | Closes cross-employer leaks, ReDoS/regex crashes, token leaks, and CORS spec violations. | Add external penetration testing and WAF rules when opening public production traffic. |
| **9. Rate Limiting** | Required | `@nestjs/throttler` (Auth `10/min`, AI `10/min`, Default `120/min`, HTTP `429` + `Retry-After`) | Protects auth routes from brute-force and prevents unbounded Tokens.bd wallet spend (`RULE-025`). | Move throttler storage to Redis (`upstash-ratelimit-js`) when scaling beyond 1 backend instance. |
| **10. Caching & CDN** | Lite | In-memory 60s TTL cache for `GET /api/ai/status` (`/v1/models` & `/v1/tokens/usage`) | Prevents hammering Tokens.bd usage endpoints while keeping wallet balance accurate; hashed Vite assets cached in browser. | Add Redis (`redis-best-practices`) if >1 backend replica or `>500 req/min`. |
| **11. Load Balancing & Scaling** | Deferred | Single Node process (`0.0.0.0:3001`) + `/api/healthz/live` & `/api/healthz/ready` | Probes built in Cycle 1 for T1 readiness; multi-instance reverse proxy/pooling deferred until traffic grows. | Promote when concurrent quiz-takers exceed `100` or horizontal scaling is enabled (`T2`). |
| **12. Error Tracking & Logs** | Lite | Structured NestJS Logger + `HttpExceptionFilter` + `x-tokens-request-id` correlation | Surfaces actionable error codes without exposing secrets (`Fail Loudly`). | Integrate Sentry (with read-only MCP in Phase 5) prior to public multi-tenant launch. |

### Dependency Security Audit Triage (Cycle 1 Phase 5)
- Ran non-breaking `npm audit fix` (without `--force`) and restored `@nestjs/common@10.4.22` in Slice 5.2, reducing vulnerabilities from `60` total (`42` prod, `3` critical) to **`48` total (`32` prod, `1` critical)**: patched `handlebars` (Critical), `proxy-addr` (Critical), `mongoose`, `@grpc/grpc-js`, `node-forge`, `follow-redirects`, and `brace-expansion` inside `package-lock.json` without altering `package.json` manifests.
- Remaining production advisories (`32`: `15` moderate, `16` high, `1` critical):
  - `tar@6.2.1` (**1 Critical** — transitive via `bcrypt@5.1.1 -> @mapbox/node-pre-gyp@1.0.11`, invoked solely at package install time to extract prebuilt binaries, never at API runtime; resolving requires major upgrade to `bcrypt@6`).
  - `qs@6.14.3` (4 moderate advisories, patched `>=6.16.1`), `file-type@20.4.1` (2 moderate advisories under `@nestjs/common@10.4.22`), plus major-version breaking upgrades (`@nestjs/core` 10→12, `puppeteer` 22→25, `firebase-admin` 12→14, `react-router-dom` 6→7, `@nestjs/cli` 10→12) scheduled in the Cycle 2 backlog (`architecture/maintenance.md` Section 7).

---

## 3. Active Skill & MCP Inventory (`10` Skills — Within `<= 14` Limit)

- **Core S.C.O.P.E. Skills (5):** `scope`, `verification-before-completion`, `systematic-debugging`, `test-driven-development`, `requesting-code-review`.
- **UI & Frontend Skills (4):** `frontend-design` (App UIs/dashboards, Delta 1B preserving `DESIGN.md`), `impeccable` (Delta 1B `PRODUCT.md` + Phase 4 polish/critique), `web-design-guidelines` (Phase 4 WCAG 2.1 AA audit), `vercel-react-best-practices` (Phase 3/4 React perf).
- **Domain Integration Skill (1):** `tokens-bd-api` (Tokens.bd gateway integration, models, BDT/USD pricing, structured outputs, error handling).
- **Built-in Commands & MCPs (Exempt from Limit):** `/scope`, `/grill-me`, `/plan`, `/browser`, `/learn`; `context7` MCP (keyless docs lookup in `.agents/mcp_config.json`).

---

## 4. Confirmed Audit Findings (14 Issues) & Continuation Track Routing

| # | Severity | Finding | Track | Resolution Target |
|---|---|---|---|---|
| 1 | Critical | `AuthService.forgotPassword` returns live `resetToken` in HTTP JSON | **Track A** | Phase 3 (SHA-256 hashed token, optional dev preview flag) |
| 2 | Critical | `QuizService.getQuizByJobId` leaks answer keys & explanations to non-owning employers | **Track B** | Phase 3 (strict `job.employerId === user.sub` check) |
| 3 | Critical | `LeaderboardService.getLeaderboard` exposes competitor candidate names/scores/CV URLs (`RULE-005`/`013`) | **Track B** | Phase 3 (strict `job.employerId === user.sub` check) |
| 4 | High | `main.ts` uses `origin: '*'` with `credentials: true` | **Track B** | Phase 3 (`CLIENT_URL` allowlist) |
| 5 | High | `MessagesService.getThread` ignores `isApplicant`, returning `403` for applicants (`RULE-021`) | **Track B** | Phase 3 (fix participant + eligibility check) |
| 6 | High | `UsersController.updateProfile` drops `isPublic` & `publicSlug` (`RULE-023`) | **Track A** | Phase 3 (allowlist + sparse unique index + `409` check) |
| 7 | High | `ProgressService` never updates `QuizAttempt.state` to `GROOMING_COMPLETE`; `FINAL_FAILED` never sets `LOCKED`; Admin reset leaves stale `servedQuestionIds`/`integrityEvents` | **Track A** | Phase 3 (atomic state-machine & reset sync) |
| 8 | High | `QuizService.startQuizAttempt` overwrites `startedAt` on repeat calls (`RULE-011` timer bypass) | **Track A** | Phase 3 (immutable `startedAt` per attempt cycle) |
| 9 | Medium | `JobsService.findAll` uses unescaped `RegExp` (e.g. `"C++"` crashes with `500`) | **Track B** | Phase 3 (`escapeRegex` helper) |
| 10 | High | All 4 Jest suites fail (`Cannot find module '@skillverify/shared'`) | **Track B** | Phase 3 (Jest `moduleNameMapper` + regression suite) |
| 11 | Medium | `QuizBuilderPage`, `AiQuizGeneratorModal`, `MessageThreadModal` use undefined `bg-neo-yellow`/`bg-neo-mint` + unreadable `dark:text-white` on light cards | **Track C** | Phase 4 (map tokens in `tailwind.config.js` + fix contrast) |
| 12 | Medium | `frontend/src/api/client.ts` hardcodes `/api/auth/refresh` ignoring `VITE_API_BASE_URL` | **Track B** | Phase 3 (use configured `api.defaults.baseURL`) |
| 13 | Low | Notification links point to `/job/:id/quiz` & `/applicant/applications` instead of `/quiz/:jobId` & `/my-applications` | **Track B** | Phase 3 (fix notification route strings) |
| 14 | Medium | `StorageService` returns `/storage-mock/...` with no Express static handler; `database.helper.ts` imports missing `mongodb-memory-server` | **Track B** | Phase 3 (mount dev static route + add devDependency + lazy import) |

---

## 5. One-Page T1 Threat Model Sketch

- **Critical Assets:** `TOKENS_API_KEY` (paid AI gateway balance), `JWT_SECRET`/`JWT_REFRESH_SECRET`, `Quiz` answer keys & explanations (`RULE-012`), candidate PII (`email`, `phone` under `RULE-023`), `QuizAttempt` state & scores (`RULE-001`–`003`).
- **Primary Attack Vectors & Mitigations:**
  1. *Account Takeover via Password Reset Leak:* Mitigated by storing SHA-256 `resetPasswordTokenHash`, removing token from production HTTP responses, and rate-limiting `/api/auth/*` (`10/min`).
  2. *Competitor / Applicant Quiz Answer Harvesting:* Mitigated by enforcing `job.employerId === user.sub` on `getQuizByJobId`, redacting answers in `QuizService` until pass/Attempt 2 (`RULE-012`), and blocking `Quiz` access from `POST /api/ai/skill-gap-brief` (`RULE-026`).
  3. *AI Gateway Wallet Drain (`TOKENS_API_KEY`):* Mitigated by keeping `TOKENS_API_KEY` strictly server-side (`RULE-025`), enforcing `@Roles` + `job.employerId` ownership, clamping `max_tokens` (`4096`), and applying `@nestjs/throttler` (`10 req/min`) + server model allowlist.
  4. *Mass Assignment & ReDoS Injection:* Mitigated by `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })` with `class-validator` DTOs and `escapeRegex()` on MongoDB `$regex` search filters.
  5. *Timer Reset & Attempt Replay:* Mitigated by immutable per-cycle `startedAt` (`RULE-011`) and server-enforced 2-attempt cap (`RULE-002`).
