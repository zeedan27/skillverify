# SOP: Application Security, Validation & Privacy (`@architecture/security.md`)

> Layer 1 Architecture SOP. Update this document before modifying CORS, validation, rate limiting, storage, or public portfolio/messaging code.

---

## 1. Transport, CORS & Payload Hygiene
- `main.ts` MUST NOT combine `origin: '*'` with `credentials: true`. Configure `origin` from `CLIENT_URL` (supporting comma-separated dev/staging origins, defaulting to `http://localhost:5173` in development) with `credentials: true`.
- Configure `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` and enforce `class-validator` DTO classes on the public auth (`AuthController`) and paid AI gateway (`AiController`) boundaries in Cycle 1. Remaining internal controllers (`users`, `jobs`, `quiz`, `course`, `progress`, `messages`, `admin`) and slimming `ApplicantProfilePage` / `EmployerProfilePage` `PUT /api/users/profile` payloads are tracked for Cycle 2 DTO migration.

## 2. Rate Limiting (`@nestjs/throttler`)
- Register `ThrottlerModule` globally (`120 req / 60s` default).
- Tighten `@Throttle` limits on auth endpoints (`/api/auth/login`, `register-*`, `forgot-password`, `reset-password` → `10 req / 60s`) and AI endpoints (`/api/ai/*` → `10 req / 60s`).
- Never suppress `Retry-After` headers on `429` responses.

## 3. Injection & Regex Safety
- Escape all user-supplied search/skill strings in `JobsService.findAll` via `escapeRegex(str)` (`str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')`) before constructing MongoDB `$regex` filters, preventing `500` syntax crashes (`"C++"`) and ReDoS.

## 4. Public Portfolio & Messaging Privacy (`RULE-021`, `RULE-023`)
- `UsersController.updateProfile` for `Role.APPLICANT` explicitly permits `isPublic` (boolean) and normalized `publicSlug` (`/^[a-z0-9_-]{3,40}$/`), validating uniqueness across `users` (`409 Conflict` on collision) via a sparse unique index.
- `PublicService.getPublicPortfolio` uses an explicit projection/whitelist (`fullName`, `headline`, `skills`, `badges`, `verifiedScores`) and MUST NEVER select or return `email`, `phone`, `passwordHash`, or `resetPasswordTokenHash`.
- `MessagesService.getThread` verifies `(isEmployer || isApplicant || user.role === Role.ADMIN)` AND `verifyMessagingEligibility(jobId, applicantId, employerId)` before returning messages.

## 5. Storage & Local Mock Serving
- In `NODE_ENV !== 'production'` when Firebase Admin credentials are unconfigured, `StorageService` writes to `.data/uploads` and returns `/storage-mock/<dest>`, which `main.ts` serves strictly as static read-only files from `path.resolve(process.cwd(), '.data/uploads')` (rejecting `..` path traversal).
