# SOP: Tokens.bd AI Gateway & Safe Generation (`@architecture/ai-gateway.md`)

> Layer 1 Architecture SOP. Consult `tokens-bd-api` skill (`SKILL.md` + `references/`) and `context7` before modifying `backend/src/modules/ai/`.

---

## 1. Gateway Endpoints & Authentication
- **OpenAI-Compatible Base URL:** `https://tokens.bd/v1` (env: `TOKENS_BASE_URL`)
- **Auth Header:** `Authorization: Bearer $TOKENS_API_KEY` (server-side `ConfigService` only; **never** expose to frontend bundles or logs — `RULE-025`).
- **Endpoints Used:**
  - `POST https://tokens.bd/v1/chat/completions` — Quiz pool generation, grooming course drafting, and candidate skill-gap study briefs.
  - `GET https://tokens.bd/v1/models` — Verify which curated models are active on the configured `TOKENS_API_KEY`.
  - `GET https://tokens.bd/v1/tokens/usage` — Retrieve plan tier, usage windows, prepaid wallet balance (`balanceUsd`), and `monthlySpendCapUsd` (cached in-memory for 60s; `Cache-Control: no-store` upstream, unbilled).

## 2. Structured Output & Parsing Rules
- Pass `response_format: { type: 'json_object' }` and instruct the model explicitly in system/user messages to return strict JSON matching the target schema.
- Inspect `choice.finish_reason`: if `'length'`, treat as truncated output and retry/fallback cleanly instead of parsing partial JSON.
- Strip markdown code fences if an upstream provider returns wrapped JSON, parse with `JSON.parse`, and run deterministic sanitization (`sanitizeQuestions`, `sanitizeCourseModules`, `sanitizeSkillBrief`) to enforce option counts (`4`), index bounds (`0..3`), and `RULE-008`/`017`/`019` constraints.

## 3. Provider Routing & Fallback Chain
- Supported `provider` choices: `'auto' | 'tokens-bd' | 'ollama-cloud' | 'ollama-local' | 'template'`.
- When `provider === 'auto'`:
  1. **Tokens.bd** (if `TOKENS_API_KEY` is configured; default model `TOKENS_DEFAULT_MODEL` or `deepseek-ai/deepseek-v4.1-flash-1017`, validated against server allowlist).
  2. **Ollama Cloud** (`gemma4:31b-cloud` at `OLLAMA_HOST`).
  3. **Ollama Local** (chunked `llama3:latest` at `OLLAMA_HOST`).
  4. **Deterministic Template** (zero-failure local generator).
- When a user explicitly picks `tokens-bd` and no `TOKENS_API_KEY` is set, fail cleanly or emit an explicit warning before falling back if `auto` was not selected (when `provider === 'tokens-bd'`, return actionable `400/503` error or clear warning per UI flow; let `auto` fall back seamlessly).

## 4. Error Handling & Request Correlation
- Always capture the `x-tokens-request-id` response header on both `2xx` and error responses and log it server-side (redacting `TOKENS_API_KEY`).
- Branch on Tokens.bd `error.code`:
  - `401 invalid_api_key` / `missing_api_key`: Log configuration error; never retry; fallback in `auto` mode.
  - `402 insufficient_credits` / `no_funding` / `outstanding_debt`: Surface clear billing/top-up advisory (`https://tokens.bd/dashboard/billing`); do not retry; fallback in `auto` mode.
  - `403 model_not_allowed_on_key` / `tier_permission_denied` / `monthly_spend_cap_exceeded`: Surface model/cap advisory; do not retry.
  - `429 rate_limited` / `concurrency_limit` / `rate_limit_exceeded`: Respect `Retry-After` (max 1–2 short retries within request timeout), else fallback.
  - `429 window_exhausted` / `model_limit_reached`: Do not loop (`Retry-After` can be hours); immediately fallback or surface reset timestamp.
  - `5xx` (`upstream_error`, `upstream_timeout`, `no_upstream_available`): Retry at most once with jitter, then fallback.

## 5. Constitutional Guardrails (`RULE-024`, `RULE-025`, `RULE-026`)
- AI-generated quiz questions and grooming courses are always returned as **unattached drafts** requiring explicit employer/admin review before persistence (`RULE-024`).
- `GET /api/ai/status` is accessible to authenticated `APPLICANT`, `EMPLOYER`, and `ADMIN` sessions (so `AiEngineSelector` can list curated models and availability), with `planName`, `planTier`, `walletBalanceUsd`, and `monthlySpendCapUsd` redacted to `null` for `APPLICANT` requests.
- `POST /api/ai/skill-gap-brief` queries **only** `JobCircular` (`title`, `description`, `requiredSkills`, `location`) and `ApplicantProfile` (`skills`, `headline`, `experience`). It MUST NEVER read `Quiz` or `QuizAttempt` answer keys (`RULE-026`, `RULE-012`).
