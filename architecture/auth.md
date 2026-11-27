# SOP: Authentication, Password Reset & RBAC (`@architecture/auth.md`)

> Layer 1 Architecture SOP. Update this document before modifying `auth/`, `users/`, or guard code.

---

## 1. Goal & Invariants
Provide stateless JWT access (`15m`) + refresh (`7d`) authentication across `APPLICANT`, `EMPLOYER`, and `ADMIN` roles while enforcing strict server-side ownership checks and preventing credential or token leaks.

## 2. JWT & Refresh Flow (`SOP-005`)
- **Secret Loading:** Read `JWT_SECRET` and `JWT_REFRESH_SECRET` from `ConfigService`. In `NODE_ENV === 'production'`, application startup MUST throw if either secret is missing or matches known dev placeholders.
- **Axios Refresh:** `frontend/src/api/client.ts` MUST resolve the refresh URL against `api.defaults.baseURL` (respecting `VITE_API_BASE_URL`) rather than hardcoding `/api/auth/refresh`.
- **Account Status Check:** `JwtStrategy` and `AuthService.refreshToken` MUST reject `SUSPENDED` and `DELETED` users with `401 Unauthorized`.

## 3. Password Reset Flow (No Token Leak)
- `POST /api/auth/forgot-password` generates a cryptographically random 32-byte token (`crypto.randomBytes(32).toString('hex')`), stores only its SHA-256 digest in `User.resetPasswordTokenHash` with a 15-minute `resetPasswordExpiresAt`, and returns a generic message (`If an account exists...`).
- **Never** return `resetToken` in production responses. Only when `NODE_ENV === 'development' && process.env.ALLOW_DEV_RESET_TOKEN_PREVIEW === 'true'` may a dev preview field be returned for local testing.
- `POST /api/auth/reset-password` hashes the submitted token, finds a matching unexpired user record, updates `passwordHash` (`bcrypt` cost 10), and clears `resetPasswordTokenHash` + `resetPasswordExpiresAt` atomically (single-use).

## 4. RBAC & Resource Ownership Matrix
- `JwtAuthGuard` + `RolesGuard` gate route-level roles (`@Roles(...)`).
- Service methods MUST additionally enforce record ownership (`user.sub === resource.employerId.toString()` or `user.role === Role.ADMIN`) on:
  - `QuizService.getQuizByJobId`: non-owning employers receive `403 Forbidden`; applicants receive only `servedQuestions` without `correctIndex`, `correctIndices`, or `explanation`.
  - `LeaderboardService.getLeaderboard`: non-owning employers receive `403 Forbidden`; applicants receive `selfEntry` only (`RULE-006`).
  - `CVService.verifyCandidateAccess`: owning employer + `PASSED`/`FINAL_PASSED` (`RULE-013`).
  - `MessagesService.sendMessage` & `getThread`: owning employer and `PASSED`/`FINAL_PASSED` applicant only (`RULE-021`).

## 5. Error Boundaries
- Invalid credentials / suspended / deleted accounts → `401 Unauthorized`.
- Missing role or non-owner access → `403 Forbidden`.
- Expired/used reset token → `400 Bad Request`.
