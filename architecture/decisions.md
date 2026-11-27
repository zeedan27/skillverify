# Architecture Decision Records (ADR Log)

> Governed by S.C.O.P.E. (`AGENTS.md`). Every structural change, new external integration, and security escalation is logged here.

---

## ADR-001: Adopt S.C.O.P.E. Framework & Archive Cycle 0 (B.L.A.S.T.)
- **Date:** 2026-11-24
- **Status:** Accepted
- **Context:** SkillVerify was initialized under a legacy B.L.A.S.T. workflow and expanded beyond `task_plan.md` with v1.2.0 modules (`notifications`, `badges`, `public`, `messages`, `ai`, `analytics`). Several regressions, missing governance files, and unverified runtime layers accumulated.
- **Decision:** Retrofit S.C.O.P.E. governance (`AGENTS.md`, `architecture/schemas.md`, stack SOPs, `.agents/`), archive legacy Cycle 0 artifacts into `architecture/archive/cycle-00-blast.md`, and route Cycle 1 work through Continuation Tracks **Track A (Delta S.C.O.P.E.)**, **Track B (Fast-Path Anneal)**, and **Track C (Refinement Loop preserving `DESIGN.md`)**.
- **Consequences:** All edits in `src/` are gated behind Delta 1A + Delta 1B + Gate 1; shared types remain synchronized across `architecture/schemas.md`, `gemini.md` v1.3.0, and `@skillverify/shared`.

---

## ADR-002: MongoDB Persistence, Lazy Dev Memory Fallback & Storage Strategy
- **Date:** 2026-11-24 (Re-affirmed from Cycle 0)
- **Status:** Accepted
- **Context:** The platform relies on Mongoose aggregation/queries for per-job leaderboards, analytics funnels, and quiz attempt state. Local dev machines often run without a local MongoDB daemon or Firebase service account.
- **Decision:** Keep **MongoDB** (Atlas in staging/prod) as primary datastore with `mongodb-memory-server` strictly gated to non-production fallback (`ENABLE_MEMORY_DB_FALLBACK=true` & `NODE_ENV !== 'production'`, declared in `backend/package.json` `devDependencies` and dynamically imported). Keep **Firebase Storage** for production PDF/course assets with an Express static mount serving `.data/uploads` at `/storage-mock` in local dev only.
- **Consequences:** Production boots fail fast if `MONGODB_URI` is unreachable instead of silently starting an ephemeral in-memory database.

---

## ADR-003: Tokens.bd Primary Cloud AI Gateway + Ollama & Template Fallback Chain
- **Date:** 2026-11-24
- **Status:** Accepted
- **Context:** Current quiz generation depends on an external `gemma4:31b-cloud` Ollama host or CPU-bound `llama3:latest`. We need reliable, fast cloud inference payable in BDT (`৳`) / USD (`$`) across multiple frontier and budget models, plus AI course drafting and candidate skill-gap briefs.
- **Decision:** Integrate **Tokens.bd** (`https://tokens.bd/v1`) via OpenAI-compatible `fetch`/SDK calls authenticated server-side with `TOKENS_API_KEY` (`Authorization: Bearer $TOKENS_API_KEY`). Expose `GET /api/ai/status` (fetching `GET /v1/models` and `GET /v1/tokens/usage` with short-TTL caching) and let employers/applicants choose from a server-curated allowlist of models and providers (`auto`, `tokens-bd`, `ollama-cloud`, `ollama-local`, `template`). Default automatic chain: `tokens-bd` (if configured) → `ollama-cloud` → `ollama-local` → deterministic `template`.
- **Consequences:** Zero API keys exposed to browsers (`RULE-025`); resilient offline/outage behavior; explicit BDT/USD cost transparency.

---

## ADR-004: T1 Production Security Hardening & Track B Escalations
- **Date:** 2026-11-24
- **Status:** Accepted
- **Context:** Security audit uncovered unauthenticated password-reset token disclosure, cross-employer quiz key and leaderboard leaks, CORS `origin: '*'` with `credentials: true`, absent runtime DTO validation, absent rate limiting, and broken `QuizAttempt` state transitions.
- **Decision:** Promote skillverify to **Tier T1 Production**:
  1. Replace raw reset-token HTTP leak with SHA-256 hashed one-time tokens (`resetPasswordTokenHash`, `resetPasswordExpiresAt`) gated behind `ALLOW_DEV_RESET_TOKEN_PREVIEW=true` (development only).
  2. Enforce `job.employerId === user.sub` on `getQuizByJobId` (for employers), `getLeaderboard` (for employers), and `MessagesService.getThread`.
  3. Enforce `class-validator` DTO classes + `forbidNonWhitelisted: true` and `@nestjs/throttler` rate limits.
  4. Add `/api/healthz/live` and `/api/healthz/ready` probes, `User.publicSlug` sparse unique index, `ProgressService → QuizAttempt` `GROOMING_COMPLETE` transition, `FINAL_FAILED → LOCKED` transition, and immutable per-cycle `startedAt`.
- **Consequences:** Resolves all critical/high vulnerabilities before Gate 2 deployment.
