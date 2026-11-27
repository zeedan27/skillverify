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
| **Caching Headers (`caching-and-scaling.md`)** | CDN / browser cache posture | Vite hashed assets (`dist/assets/*`): `Cache-Control: public, max-age=31536000, immutable`; `index.html`: `no-cache`; authenticated API routes (`/api/auth/*`, `/api/ai/*`, `/api/users/*`, `/api/quiz/*`): `Cache-Control: private, no-store` (enforced at reverse proxy/CDN in Cycle 1; app middleware tracked for Cycle 2) | Never emit `public` or `s-maxage` on routes inspecting `Authorization` headers |
| **Database Pooling & Backups** | MongoDB Atlas (T1 Production) | Mongoose default pool (`maxPoolSize <= 10` per replica) well below Atlas tier connection limits; automated daily Atlas snapshots / PITR enabled before production traffic | Verify snapshot restore quarterly; never use `ENABLE_MEMORY_DB_FALLBACK=true` in staging/prod |

---

## 3. Staging & Production Deployment Runbook (Deploy Rule Compliant)

> **Deploy Rule (`AGENTS.md` / `skills-and-safety.md`):** Deploy ONLY committed code through Git (CI + platform Git integration) or approved platform CLIs. Never upload local folders directly.

### 3.1 Pre-Deploy Checklist
1. Confirm `git status` is clean and `.gitignore` excludes `.env`, `.env.*` (except `.env.example`), `.data/`, `.tmp/`, `dist/`, `node_modules/`.
2. Confirm GitHub Actions CI (`.github/workflows/ci.yml`) is green on `main`:
   - `secret-scan` (`gitleaks/gitleaks-action@v2`)
   - `verify-and-build` (`shared` build, `backend` & `frontend` `tsc --noEmit`, `npm --workspace=backend test`, `npm run build`)
3. Deploy to **staging / preview** first before promoting to production.

### 3.2 Backend Deployment (Render / Railway Git Integration)
- **Root Directory:** Repository root (`.`)
- **Build Command:** `npm --workspace=shared run build && npm --workspace=backend run build`
- **Start Command:** `npm --workspace=backend run start:prod`
- **Health Check Path:** `/api/healthz/ready`
- **Required Platform Env Vars:** `NODE_ENV=production`, `PORT=3001`, `CLIENT_URL=<staging_or_prod_frontend_origin>`, `MONGODB_URI`, `ENABLE_MEMORY_DB_FALLBACK=false`, rotated `JWT_SECRET`, rotated `JWT_REFRESH_SECRET`, `TOKENS_API_KEY`, `TOKENS_BASE_URL=https://tokens.bd/v1`, `TOKENS_DEFAULT_MODEL`, `TOKENS_MAX_OUTPUT_TOKENS=4096`, Firebase Admin vars (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET`), and rate-limit vars.

### 3.3 Frontend Deployment (Vercel / Netlify Git Integration)
- **Root Directory:** Repository root (`.`) or workspace-aware build
- **Build Command:** `npm --workspace=shared run build && npm --workspace=frontend run build`
- **Output Directory:** `frontend/dist`
- **SPA Rewrite:** Route `/*` -> `/index.html` (`200`) for React Router paths (`/jobs`, `/verify`, `/verify/:slug`, etc.)
- **Required Env Var:** `VITE_API_BASE_URL=<https://staging-or-prod-api.example.com/api>`

### 3.4 Post-Deploy Staging Smoke Test (`/browser`)
Before promoting staging to production, verify via `/browser` (isolated session, no personal credentials):
1. `GET <API>/api/healthz/live` returns `200` (`status: "ok"`) and `GET <API>/api/healthz/ready` returns `200` (`db: "connected"`, `storageMode: "firebase"`).
2. Landing (`/`), Jobs (`/jobs`), and Badge Verifier (`/verify`) render cleanly in light/dark modes with zero console errors and zero unexpected `>= 400` network responses.
3. Login as seeded/test Applicant & Employer succeeds, `GET /api/ai/status` reflects Tokens.bd readiness without exposing keys or applicant billing fields, and protected cross-employer endpoints return `403`.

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
