# SkillVerify — Authoritative Data Schemas, Contracts & Rules (`@architecture/schemas.md`)
> **Status:** Locked at Cycle 1 — Delta 1A (`2026-11-24`) | **Tier:** T1 Production
> **Parity:** Mirrored in `gemini.md` v1.3.0 (`@skillverify/shared`)

---

## 1. Enumerations & Domain Constants

```typescript
export enum Role {
  APPLICANT = 'applicant',
  EMPLOYER  = 'employer',
  ADMIN     = 'admin',
}

export enum QuizAttemptState {
  NOT_STARTED        = 'not_started',
  ATTEMPTED          = 'attempted',
  PASSED             = 'passed',
  FAILED             = 'failed',
  GROOMING_REQUIRED  = 'grooming_required',
  GROOMING_COMPLETE  = 'grooming_complete',
  FINAL_ATTEMPTED    = 'final_attempted',
  FINAL_PASSED       = 'final_passed',
  FINAL_FAILED       = 'final_failed',
  LOCKED             = 'locked',
}

export enum CourseModuleType {
  VIDEO = 'video',
  TEXT  = 'text',
  FILE  = 'file',
}

export enum JobStatus {
  ACTIVE    = 'active',
  SUSPENDED = 'suspended',
  CLOSED    = 'closed',
}

export enum UserStatus {
  ACTIVE    = 'active',
  SUSPENDED = 'suspended',
  DELETED   = 'deleted',
}

export enum ApplicationStatus {
  NEW         = 'new',
  REVIEWED    = 'reviewed',
  SHORTLISTED = 'shortlisted',
  INTERVIEW   = 'interview',
  OFFERED     = 'offered',
  REJECTED    = 'rejected',
}

export enum NotificationType {
  QUIZ_RESULT         = 'quiz_result',
  GROOMING_UNLOCKED   = 'grooming_unlocked',
  STATUS_CHANGED      = 'status_changed',
  INTERVIEW_SCHEDULED = 'interview_scheduled',
  OFFER_SENT          = 'offer_sent',
  NEW_TOP_PERFORMER   = 'new_top_performer',
  INTEGRITY_ALERT     = 'integrity_alert',
  MESSAGE_RECEIVED    = 'message_received',
  BADGE_EARNED        = 'badge_earned',
}

export enum IntegrityEventType {
  TAB_SWITCH      = 'tab_switch',
  WINDOW_BLUR     = 'window_blur',
  FULLSCREEN_EXIT = 'fullscreen_exit',
  COPY_PASTE      = 'copy_paste',
  CONTEXT_MENU    = 'context_menu',
}

export enum BadgeTier {
  BRONZE = 'bronze',
  SILVER = 'silver',
  GOLD   = 'gold',
}

export type AiEngineProvider =
  | 'auto'
  | 'tokens-bd'
  | 'ollama-cloud'
  | 'ollama-local'
  | 'template';

export type AiGenerationSource =
  | 'tokens-bd'
  | 'gemma4-cloud'
  | 'llama3-local'
  | 'template';
```

---

## 2. Canonical TypeScript Contracts (`@skillverify/shared`)

### 2.1 Auth & User Profiles
- `TokenPayload`: `{ sub: string; email: string; role: Role; iat?: number; exp?: number }`
- `AuthTokens`: `{ accessToken: string; refreshToken: string }`
- `RegisterApplicantDto`: `{ email: string; password: string; fullName: string; phone: string }`
- `RegisterEmployerDto`: `{ email: string; password: string; companyName: string; companyWebsite?: string; contactPerson: string; phone: string }`
- `LoginDto`, `ForgotPasswordDto`, `ResetPasswordDto`, `ChangePasswordDto`
- `ApplicantProfile`, `UpdateApplicantProfileDto` (`fullName?`, `phone?`, `headline?`, `skills?`, `education?`, `experience?`, `profilePhotoUrl?`, `isPublic?`, `publicSlug?`)
- `EmployerProfile`, `UpdateEmployerProfileDto`, `AdminProfile`

### 2.2 Jobs, Quiz Engine, Courses & Progress
- `JobCircular`, `CreateJobDto`, `UpdateJobDto`
- `QuizQuestion`, `Quiz`, `CreateQuizDto`, `QuizSubmission`, `QuizResult`, `QuizAttempt`, `RecordIntegrityEventDto`
- `CourseModule`, `Course`, `CreateCourseDto`, `ModuleProgress`, `CourseProgress`, `MarkModuleCompleteDto`

### 2.3 CV, Leaderboard, Hiring Pipeline, Badges, Notifications & Admin
- `CVQuizScore`, `CVTemplateData` (includes `profilePhotoUrl?: string`), `GeneratedCV`, `CVResponse`
- `LeaderboardEntry`, `LeaderboardResponse`
- `CandidateReview`, `UpdateCandidateStatusDto`, `InterviewSchedule`, `ScheduleInterviewDto`, `OfferLetter`, `SendOfferDto`, `Message`, `SendMessageDto`
- `SkillBadge`, `VerifyBadgeResponse`, `AppNotification`, `AuditLog`, `AdminAction`, `AdminActionDto`

### 2.4 Cycle 1 Delta Contracts — Tokens.bd Gateway, AI Course & Skill-Gap Brief

```typescript
export interface TokensModelOption {
  id: string;
  name: string;
  provider: string;
  contextWindow: string;
  usdPer1M: { input: number; output: number };
  bdtPer1M: { input: number; output: number };
  recommendedFor: string;
  availableOnKey?: boolean;
}

export interface AiGatewayStatusResponse {
  tokensBd: {
    configured: boolean;
    reachable: boolean;
    defaultModel: string;
    planName?: string | null;
    planTier?: string | null;
    walletBalanceUsd?: number | null;
    monthlySpendCapUsd?: number | null;
    models: TokensModelOption[];
    warning?: string;
  };
  ollama: {
    host: string;
    cloudModel: string;
    localModel: string;
  };
}

export interface GenerateQuizAiDto {
  jobId: string;
  count?: number;
  difficultyMix?: {
    easy: number;
    medium: number;
    hard: number;
  };
  multiRatio?: number;
  provider?: AiEngineProvider;
  model?: string;
}

export interface GeneratedQuizResponse {
  questions: Omit<QuizQuestion, '_id'>[];
  source: AiGenerationSource;
  modelUsed?: string;
  requestId?: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  warnings?: string[];
}

export interface GenerateCourseAiDto {
  jobId: string;
  moduleCount?: number; // 3 to 6
  includeCheckpoints?: boolean;
  provider?: AiEngineProvider;
  model?: string;
}

export interface GeneratedCourseResponse {
  title: string;
  description: string;
  modules: Omit<CourseModule, '_id'>[];
  source: AiGenerationSource;
  modelUsed?: string;
  requestId?: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  warnings?: string[];
}

export interface GenerateSkillBriefDto {
  jobId: string;
  provider?: AiEngineProvider;
  model?: string;
}

export interface SkillGapBriefResponse {
  jobId: string;
  matchPercent: number;
  matchedSkills: string[];
  missingSkills: string[];
  summary: string;
  studySteps: {
    skill: string;
    priority: 'high' | 'medium' | 'low';
    focusTopics: string[];
    practiceTask: string;
  }[];
  source: AiGenerationSource;
  modelUsed?: string;
  requestId?: string;
}
```

### 2.5 Curated Tokens.bd Model Catalog (Approved Server Allowlist)

| Model ID | Name | Context | USD In / Out (1M) | BDT In / Out (1M) | Role |
|---|---|---|---|---|---|
| `deepseek-ai/deepseek-v4.1-flash-1017` | DeepSeek V4.1 Flash 1017 | 1M | `$0.30 / $1.20` | `৳37.5 / ৳150` | Default fast structured JSON |
| `z-ai/glm-5.3-flash` | GLM-5.3 Flash | 1M | `$0.17 / $0.55` | `৳20.63 / ৳68.75` | Ultra-low-cost high-reliability |
| `openai/gpt-6-luna` | GPT-6 Luna | 1.1M | `$0.15 / $0.60` | `৳13.75 / ৳68.75` | Budget OpenAI JSON schema |
| `claude-haiku-5-5` | Claude Haiku 5.5 | 1M | `$0.12 / $0.55` | `৳15 / ৳68.75` | Fast Anthropic tier |
| `minimax/minimax-m3` | MiniMax M3 | 1M | `$0.33 / $1.32` | `৳41.25 / ৳165` | High-uptime general reasoning |
| `z-ai/glm-5.3` | GLM-5.3 | 1M | `$1.25 / $4.00` | `৳156.25 / ৳500` | Balanced curriculum drafting |
| `anthropic/claude-sonnet-5.5` | Claude Sonnet 5.5 | 1M | `$2.20 / $11.00` | `৳275 / ৳1,375` | Frontier technical assessment |
| `moonshotai/kimi-k3.1-pro` | Kimi K3.1 Pro | 1M | `$3.00 / $12.00` | `৳312.5 / ৳1,375` | Deep architecture reasoning |

### 2.6 Health & Readiness Probe Contracts
- `GET /api/healthz/live` → `{ status: 'ok', uptimeSeconds: number, timestamp: string }` (HTTP `200`)
- `GET /api/healthz/ready` → `{ status: 'ready' | 'degraded', db: 'connected' | 'disconnected', storageMode: 'firebase' | 'local-mock', aiTokensBdConfigured: boolean, timestamp: string }` (`200` when DB connected, `503` otherwise)

---

## 3. MongoDB Collections, Indexes & Persistence Invariants

| Collection | Key Indexes | Persistence & Privacy Invariants |
|---|---|---|
| `users` | `{ email: 1 }` unique; `{ publicSlug: 1 }` unique + sparse (`/^[a-z0-9_-]{3,40}$/`) | Never return `passwordHash`, `resetPasswordTokenHash`, or `resetPasswordExpiresAt` in API responses or public routes (`RULE-023`). |
| `jobs` | `{ employerId: 1, createdAt: -1 }`; `{ status: 1, createdAt: -1 }` | `passingScore` clamped `50..100` (`RULE-009`). Only `ADMIN` can reactivate `SUSPENDED` jobs. |
| `quizzes` | `{ jobId: 1 }` unique | `questions.length` `10..40`, `deliverCount` `10..20`, `poolSize >= deliverCount` (`RULE-008`, `RULE-017`). |
| `quizattempts` | `{ applicantId: 1, jobId: 1 }` unique; `{ jobId: 1, state: 1 }` | Forward-only state machine: `NOT_STARTED → PASSED \| GROOMING_REQUIRED → GROOMING_COMPLETE → FINAL_PASSED \| LOCKED`. Max `2` attempts (`RULE-002`). `startedAt` immutable per attempt cycle (`RULE-011`). |
| `courses` | `{ jobId: 1 }` unique | Ordered `modules[]` (`VIDEO \| TEXT \| FILE`) with optional `checkpoint` (`RULE-019`). |
| `courseprogresses` | `{ applicantId: 1, courseId: 1 }` unique; `{ applicantId: 1, jobId: 1 }` | `completed === true` only when all course modules are completed and checkpointed (`RULE-003`, `RULE-019`), which transitions `QuizAttempt.state` `GROOMING_REQUIRED → GROOMING_COMPLETE`. |
| `skillbadges` | `{ applicantId: 1, jobId: 1 }` unique; `{ verifyCode: 1 }` unique | Server-generated 12-char uppercase hex `verifyCode` (`RULE-020`). |
| `candidatereviews`, `interviewschedules`, `offerletters` | `{ jobId: 1, applicantId: 1 }` unique | Only modifiable by owning employer for `PASSED` / `FINAL_PASSED` candidates (`RULE-013`, `RULE-022`). |
| `messages` | `{ jobId: 1, senderId: 1, recipientId: 1, createdAt: 1 }` | Sender/recipient must match owning employer and `PASSED`/`FINAL_PASSED` applicant (`RULE-021`). |
| `notifications` | `{ userId: 1, read: 1, createdAt: -1 }` | Strictly scoped by `userId === user.sub` (`RULE-016`). |
| `auditlogs` | `{ createdAt: -1 }`; `{ adminId: 1 }` | Required for every admin destructive/override action (`RULE-007`, `RULE-014`). |

---

## 4. RBAC & Application-Layer Tenant Isolation Matrix

| Endpoint Group | Public | Applicant | Employer (Owner) | Employer (Non-Owner) | Admin |
|---|---|---|---|---|---|
| `GET /api/jobs`, `/api/public/*`, `/api/healthz/*` | Allow (active/public only) | Allow | Allow | Allow | Allow |
| `POST /api/jobs`, `PUT /api/jobs/:id` | Deny (401) | Deny (403) | Allow | Deny (403) | Allow |
| `GET /api/quiz/job/:jobId` | Deny (401) | Subset only, no keys | Full quiz + keys | **Deny (403)** | Full quiz + keys |
| `POST /api/quiz/start/:jobId`, `submit`, `integrity-event` | Deny (401) | Own attempt only | Deny (403) | Deny (403) | Allow |
| `GET /api/leaderboard/:jobId` | Deny (401) | `selfEntry` only (`RULE-006`) | Full list (`RULE-005`) | **Deny (403)** | Full list |
| Pipeline status / interview / offer / candidate CV | Deny (401) | Own interview/offer read-only | Allow for `PASSED` (`RULE-013`/`022`) | **Deny (403)** | Allow |
| `GET/POST /api/messages/*` | Deny (401) | Participant + `PASSED` (`RULE-021`) | Owner + `PASSED` (`RULE-021`) | **Deny (403)** | Allow |
| `GET /api/ai/status` | Deny (401) | Allow (billing redacted) | Allow | Allow | Allow |
| `POST /api/ai/generate-quiz`, `generate-course` | Deny (401) | Deny (403) | Owner of `jobId` | **Deny (403)** | Allow |
| `POST /api/ai/skill-gap-brief` | Deny (401) | Own profile + public job (`RULE-026`) | Deny (403) | Deny (403) | Allow |
| `GET/PATCH /api/notifications/*` | Deny (401) | Own `userId` (`RULE-016`) | Own `userId` (`RULE-016`) | Own `userId` (`RULE-016`) | Own `userId` |
| `/api/admin/*` | Deny (401) | Deny (403) | Deny (403) | Deny (403) | Allow + `AuditLog` |

---

## 5. API Response, Validation & Rate-Limit Error Contracts

- **Standard Envelopes:** `ApiResponse<T>` (`{ success: true, data: T, message?: string, timestamp: string }`), `PaginatedResponse<T>`, and `ApiError` (`{ success: false, statusCode, message, errors?: Record<string, string[]>, timestamp }`).
- **Validation:** Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` powered by `class-validator` DTO classes; unknown fields return `400 Bad Request` with structured field errors.
- **Rate Limiting:** Global `@nestjs/throttler` guard returns HTTP `429 Too Many Requests` with standard `Retry-After` header:
  - Auth routes (`/api/auth/login`, `register-*`, `forgot-password`, `reset-password`): `10 req / 60s` per IP.
  - AI Gateway routes (`/api/ai/*`): `10 req / 60s` per user/IP.
  - Default API routes: `120 req / 60s` per IP.
- **Tokens.bd Upstream Errors:** Mapped safely without leaking `TOKENS_API_KEY` or stack traces; `x-tokens-request-id` logged server-side and optionally surfaced in diagnostic responses (`RULE-025`).

---

## 6. Non-Negotiable Business Rules (`RULE-001` – `RULE-026`)

```text
RULE-001: An applicant MUST NOT see the Apply button unless QuizAttempt.state === PASSED or FINAL_PASSED.
RULE-002: A QuizAttempt allows a maximum of 2 attempts per (applicantId, jobId) pair.
RULE-003: The FINAL_ATTEMPT is only unlocked when CourseProgress.completed === true.
RULE-004: CVs are NEVER manually uploaded; they are always generated from ApplicantProfile data.
RULE-005: Leaderboard scope is strictly per (companyId, jobId); cross-job or cross-company ranking is FORBIDDEN.
RULE-006: Applicants viewing the leaderboard see ONLY their own rank and score.
RULE-007: All admin destructive actions MUST produce an AuditLog entry.
RULE-008: Quiz question count MUST be between 10 and 20 (inclusive).
RULE-009: Passing score threshold MUST be between 50 and 100 (employer-configurable, default: 70).
RULE-010: The LOCKED state may only be reversed by an Admin via AdminAction.OVERRIDE_QUIZ_STATE.
RULE-011: Server enforces quiz time limit using server timestamp (startedAt) with a 15-second network grace window; startedAt is immutable per attempt cycle.
RULE-012: An applicant may only view question-level correct answers and explanations after passing or after final attempt, never after attempt 1 failure.
RULE-013: Employers can access a candidate's CV and hiring pipeline only for jobs they own where the candidate is PASSED or FINAL_PASSED.
RULE-014: An admin override that reopens an attempt archives previous attempts into AuditLog metadata and resets the attempt counter and cycle state cleanly.
RULE-015: For multi-select questions (isMultiple === true), full credit requires all correct options and no incorrect options selected.
RULE-016: Notifications are strictly private; only readable and markable by their owner (userId).
RULE-017: If deliverCount is set on a Quiz, served questions must be a random subset of the question pool; grading evaluates against servedQuestionIds only; deliverCount must be between 10 and 20; pool size must not exceed 40.
RULE-018: Exam integrity events (tab switch, window blur, fullscreen exit, copy/paste, context menu) never automatically fail an attempt; they are recorded as audit events advisory to employers and admins.
RULE-019: A grooming course module with a checkpoint micro-quiz is marked completed only when checkpointPassed === true (reinforces RULE-003).
RULE-020: Skill badges are generated server-side only upon PASSED or FINAL_PASSED status, with a unique 12-character cryptographic verifyCode, limited to one badge per (applicantId, jobId) pair.
RULE-021: Direct messaging is strictly restricted between an employer and applicants who have attained PASSED or FINAL_PASSED for that specific employer's job.
RULE-022: Interview scheduling and offer issuance may only be initiated by the owning employer for candidates currently in an active pipeline stage.
RULE-023: Public portfolio view (/verify/:slug) only reveals opt-in verified credentials (skills, badges, quiz scores) and MUST NEVER expose private applicant contact details (email, phone).
RULE-024: AI-generated quiz questions and grooming courses are always saved as unattached drafts; employers or admins must review, verify answer keys, and explicitly confirm attachment before going live.
RULE-025: TOKENS_API_KEY remains strictly server-side; client requests may only select server-approved providers and curated models under per-user rate limits and max_tokens caps.
RULE-026: Applicant AI skill-gap briefs derive strictly from public JobCircular metadata and ApplicantProfile—never accessing Quiz questions, options, or answer keys (reinforces RULE-012).
```
