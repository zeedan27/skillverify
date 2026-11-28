# Maintenance, Runbooks & Operations (`@architecture/maintenance.md`)

> Governed by `AGENTS.md` (T1 Production). Finalized at Cycle 1 — Phase 5 (`2026-11-27`).

---

## 1. Environment Variable Inventory

All 26 variable names are declared in `.env.example` (never store raw values in git or read/commit `.env`):
- **Runtime:** `PORT`, `NODE_ENV`, `CLIENT_URL` (comma-separated allowed CORS origins; required in production)
- **Database:** `MONGODB_URI`, `ENABLE_MEMORY_DB_FALLBACK` (`false` / unset in production; `ADR-002`)
- **Auth (`RULE`, `SOP-005`):** `JWT_SECRET`, `JWT_EXPIRES_IN` (`15m`), `JWT_REFRESH_SECRET`, `JWT_REFRESH_EXPIRES_IN` (`7d`), `ALLOW_DEV_RESET_TOKEN_PREVIEW` (**must be unset or `false` in production**). `AuthService.onModuleInit()` aborts production boot if `JWT_SECRET` or `JWT_REFRESH_SECRET` is missing or matches legacy dev placeholders. Both secrets must be >= 32-byte random strings.
- **Tokens.bd AI Gateway (`RULE-025`):** `TOKENS_API_KEY` (server-side only), `TOKENS_BASE_URL` (`https://tokens.bd/v1`), `TOKENS_DEFAULT_MODEL` (`deepseek-ai/deepseek-v4.1-flash-1017`), `TOKENS_MAX_OUTPUT_TOKENS` (`4096`)
- **Ollama Fallback:** `OLLAMA_HOST`, `OLLAMA_CLOUD_MODEL`, `OLLAMA_LOCAL_MODEL`
- **Storage & PDF:** `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET`, `PUPPETEER_EXECUTABLE_PATH`
- **Rate Limiting:** `THROTTLE_TTL_MS` (`60000`), `THROTTLE_LIMIT_DEFAULT` (`120`), `THROTTLE_LIMIT_AUTH` (`10`), `THROTTLE_LIMIT_AI` (`10`)
- **Frontend (`frontend/.env.local` or host env):** `VITE_API_BASE_URL`

---

## 2. Health, Readiness, Graceful Shutdown & Caching Headers

| Endpoint / Control | Purpose | Expected Behavior | Failure / Scaling Posture |
|---|---|---|---|
| `GET /api/healthz/live` | Process liveness probe (`@SkipThrottle()`) | Returns `200` `{ status: "ok", uptimeSeconds, timestamp }` with zero DB dependencies | Orchestrator restarts hung container |
| `GET /api/healthz/ready` | DB + storage + AI readiness probe (`@SkipThrottle()`) | Returns `200` `{ status: "ready", db: "connected", storageMode, aiTokensBdConfigured, timestamp }` | Returns `503` (`degraded`) when `connection.readyState !== 1`; load balancer pulls instance out of rotation |
| **Graceful Shutdown & Timeouts** | `app.enableShutdownHooks()` + `trust proxy = 1` in `main.ts` | Closes NestJS lifecycle hooks and Mongoose connections cleanly on `SIGTERM` | Set upstream reverse-proxy idle timeout below Node server keep-alive (`65s` behind `60s` proxy) to prevent 502s |
| **Caching Headers (`caching-and-scaling.md`)** | CDN / browser cache posture | Vite hashed assets (`dist/assets/*`): `Cache-Control: public, max-age=31536000, immutable`; `index.html`: `no-cache`; `/api/*` (except `/api/healthz/*`): `Cache-Control: private, no-store` enforced directly in `securityHeadersMiddleware` (`main.ts`) + `vercel.json` | Never emit `public` or `s-maxage` on routes inspecting `Authorization` headers |
| **HTTP Security Headers (`caching-and-scaling.md` §5)** | Transport & browser hardening | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`, `Referrer-Policy: strict-origin-when-cross-origin`, `HSTS` (`max-age=2592000` in prod/`vercel.json`) | Required across both Render API and Vercel SPA |
| **Durable Storage & MongoDB Backups** | Firebase Storage + MongoDB Atlas (T1 Production) | `StorageService` aborts uploads with `500` in `NODE_ENV=production` if Firebase env vars are missing (never uses ephemeral container disk). Mongoose default pool (`maxPoolSize <= 10`) + automated daily Atlas snapshots / PITR | Verify snapshot restore quarterly; never use `ENABLE_MEMORY_DB_FALLBACK=true` in staging/prod |

---

## 3. Staging & Production Deployment Runbook (Deploy Rule Compliant)

> **Deploy Rule (`AGENTS.md` / `skills-and-safety.md`):** Deploy ONLY committed code through Git (CI + platform Git integration) or approved platform CLIs. Never upload local folders directly.

### 3.1 Pre-Deploy Checklist, ToS, Spin-Down & Quota Posture
1. Confirm `git status` is clean and `.gitignore` / `.dockerignore` exclude `.env`, `.env.*` (except `.env.example`), `.data/`, `.tmp/`, `dist/`, `node_modules/`.
2. Confirm GitHub Actions CI (`.github/workflows/ci.yml`) is green on `main` (`secret-scan` + `verify-and-build`).
3. **Host Limits & Preview Isolation:**
   - **Render (`render.yaml` + `backend/Dockerfile`):** Free web services spin down after 15m idle (~50s cold starts, 512MB RAM, ephemeral filesystem); `render.yaml` targets `plan: free` for no-card staging evaluation and upgrades to `plan: starter` for commercial/always-on SLA. Firebase Storage handles all durable PDFs/assets.
   - **Vercel (`vercel.json`):** Commercial-eligible on Pro (Hobby is non-commercial); configure Vercel spend management hard limits to prevent metered bandwidth/build overages.
   - **Side-Effect Isolation:** Staging uses dedicated staging `MONGODB_URI`, staging `FIREBASE_STORAGE_BUCKET`, `ALLOW_DEV_RESET_TOKEN_PREVIEW=false`, and a spend-capped `TOKENS_API_KEY`. No background cron jobs or live outbound email senders exist in Cycle 1.

### 3.2 Backend Deployment (Render Blueprint via `render.yaml` + `Dockerfile`)
- **Connect Repo:** In Render Dashboard, **New + → Blueprint** → select `zeedan27/skillverify` (`main`) → detects [render.yaml](file:///d:/Projects/skillverify/render.yaml).
- **Container & Health:** Builds `./backend/Dockerfile` (`node:20-bookworm-slim` + system `chromium`, `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium`, non-root `node` user) and polls `GET /api/healthz/ready`.
- **Required `sync: false` Env Vars (set in Render Dashboard):** `CLIENT_URL` (`https://<staging-frontend>.vercel.app`), `MONGODB_URI`, rotated `>= 32`-char `JWT_SECRET` & `JWT_REFRESH_SECRET`, `TOKENS_API_KEY`, and Firebase Admin vars (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET`).

### 3.3 Frontend Deployment (Vercel Git Integration via `vercel.json`)
- **Connect Repo:** In Vercel Dashboard (or `vercel link` after signing into `vercel-plugin`), import `zeedan27/skillverify` with **Root Directory = `.`** (repo root so `@skillverify/shared` resolves cleanly). [vercel.json](file:///d:/Projects/skillverify/vercel.json) supplies `installCommand`, `buildCommand`, `outputDirectory: "frontend/dist"`, SPA rewrites, immutable `/assets/*` caching, and security headers.
- **Required Env Var (Vercel Project Settings):** `VITE_API_BASE_URL=https://<render-service>.onrender.com/api` (set per Preview/Production environment).

### 3.4 Post-Deploy `/browser` Staging Smoke Test (Steps → Success Criteria → Cleanup)
Run in an isolated `/browser` session against the live staging Vercel + Render URLs, logging Assertion Failures separately from Execution Errors in `progress.md`:
1. **Health & Headers (Signed-Out):** Visit `<API>/api/healthz/live` and `<API>/api/healthz/ready` → *Success:* HTTP `200`, `db: "connected"`, `storageMode: "firebase"`, security headers (`nosniff`, `DENY`, `frame-ancestors 'none'`) present.
2. **Public Surfaces & SEO (Signed-Out):** Visit `/`, `/jobs`, `/verify`, `/favicon.svg`, `/robots.txt` → *Success:* zero 404 assets, zero console/network errors, light/dark contrast intact.
3. **Multi-Role Handoff (Dedicated Test Accounts):** Log in as test **Applicant** (`GET /api/ai/status` redacts billing; `SkillGapBriefPanel` generates brief per `RULE-026`) → switch/log in as test **Employer** (dashboard + `AiQuizGeneratorModal` draft generation + cross-tenant `403` check).
4. **Cleanup:** Delete any temporary test jobs/drafts created during smoke testing and log out of `/browser`.

---

## 4. Secret Rotation Guide

1. **JWT Secrets (`JWT_SECRET`, `JWT_REFRESH_SECRET`):** Generate 64-byte hex secrets (`node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`). **Mandatory before first staging/prod launch:** replace local dev placeholder secrets (`progress.md` Phase 2 advisory). Rotating in deployment env cleanly invalidates active `15m` access and `7d` refresh tokens (`401 -> /login`).
2. **Tokens.bd API Key (`TOKENS_API_KEY`):** Issue a new scoped key in the Tokens.bd dashboard (`https://tokens.bd/dashboard/api-keys`) pinned to approved models and a monthly spend cap (`RULE-025`). Update server env, confirm `GET /api/ai/status` reports `reachable: true`, then revoke the superseded key.
3. **Firebase Service Account (`FIREBASE_PRIVATE_KEY`):** Create a new key with least-privilege `Storage Admin` role in Firebase Console, format newlines as `\n` (`SOP-003`), verify upload via `npm run verify:storage`, and delete the old key.
4. **MongoDB Atlas Credentials (`MONGODB_URI`):** Create a secondary Atlas DB user with `readWrite` on the target DB only, update `MONGODB_URI`, verify `/api/healthz/ready`, then drop the previous DB user.

---

## 5. Tokens.bd Cost Caps, Spend Alerts & Rate-Limit Posture

- **Server-Side Key Isolation (`RULE-025`):** `TOKENS_API_KEY` is read exclusively by `TokensBdGatewayService` via `ConfigService`; never exposed to `frontend/` or client bundles.
- **Model & Token Caps:** Only the 8 curated models in `CURATED_TOKENS_MODELS` are allowed (`TOKENS_MAX_OUTPUT_TOKENS=4096`). `AiController` restricts `/api/ai/generate-quiz` and `/api/ai/generate-course` to owning `EMPLOYER`/`ADMIN`, and `/api/ai/skill-gap-brief` to `APPLICANT`/`ADMIN` (`RULE-026`).
- **Endpoint Throttling (`@nestjs/throttler` + `AppThrottlerGuard`):**
  - Default API routes: `120 req / 60s` per user/IP.
  - Auth routes (`/api/auth/login`, `register-*`, `forgot-password`, `reset-password`): `10 req / 60s` per IP.
  - AI Gateway routes (`/api/ai/*`): `10 req / 60s` per user/IP (`Retry-After` preserved on `429`).
- **Billing & Spend Alerts:** Set a hard `monthlySpendCapUsd` on the Tokens.bd key and configure low-balance alerts in `https://tokens.bd/dashboard/billing`. Monitor `walletBalanceUsd` and `monthlySpendCapUsd` via employer/admin `GET /api/ai/status` (`60s` cached) and correlate upstream issues via `x-tokens-request-id` in structured logs.

---

## 6. Verified Rollback Procedure

1. Identify the last known-good commit (`git log -n 10 --oneline`).
2. Create a clean revert commit (`git revert <bad_sha>`) — never force-push `main`.
3. Verify locally before pushing:
   ```bash
   npm --workspace=shared run build && npm --workspace=backend exec -- tsc --noEmit && npm --workspace=frontend exec -- tsc --noEmit && npm --workspace=backend test && npm run build
   ```
4. Push the revert commit to trigger CI (`secret-scan` + `verify-and-build`) and Git-integrated redeploy on Render/Railway & Vercel/Netlify (or trigger platform rollback to the previous immutable release build).
5. If a schema or index change caused regressions, verify collection indexes in MongoDB Atlas (`db.collection.getIndexes()`) or restore from the latest Atlas snapshot before rolling forward.

---

## 7. Revisit Triggers (Lite, Deferred Layers & Cycle 2 Backlog)

| Layer / Item | Status | Revisit Trigger |
|---|---|---|
| **5. Hosting & Deployment** | Lite (CI + runbooks ready; staging pending approval) | Promote to active automated staging/prod deploys upon Cycle 1 Gate 2 user sign-off. |
| **6. Cloud & Compute** | Lite (Single-instance Node + Puppeteer) | Containerize + increase memory cap or swap to `pdfmake` if concurrent PDF renders exceed 512MB RAM (`SOP-002`). |
| **10. Caching & CDN** | Lite (In-memory `GET /api/ai/status` 60s TTL cache) | Introduce Redis (`redis-best-practices`) if deployed across >1 backend replica or `>500 req/min`. |
| **11. Load Balancing & Scaling** | Deferred | Promote at `>100` concurrent quiz-takers or horizontal scaling (`T2`); migrate `@nestjs/throttler` storage to Redis. |
| **12. Error Tracking & Logs** | Lite (Structured NestJS JSON logger in `HttpExceptionFilter` + `x-tokens-request-id`) | Integrate Sentry + read-only Sentry MCP prior to public multi-tenant launch. |
| **Cycle 2 Security & Feature Backlog** | Deferred | Major dependency upgrades (`@nestjs/core` 10→12, `puppeteer` 22→25, `firebase-admin` 12→14, `bcrypt` 5→6, `react-router-dom` 6→7, `@nestjs/cli` 10→12); internal controller DTO migration (`architecture/security.md`); Employer Top-N Bulk CV ZIP Export & Offer Letter PDF (`task_plan.md`). |
