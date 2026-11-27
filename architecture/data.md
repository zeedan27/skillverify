# SOP: Database Lifecycle, Quiz State Machine & Progress Coupling (`@architecture/data.md`)

> Layer 1 Architecture SOP. Update this document before modifying `database.helper.ts`, `quiz/`, `progress/`, or `admin/`.

---

## 1. MongoDB Connection & Fallback (`database.helper.ts`)
- If `MONGODB_URI` is configured for a remote/Atlas host (`!includes('127.0.0.1') && !includes('localhost')`), connect directly without fallback.
- In production (`NODE_ENV === 'production'`), **fail fast** if MongoDB cannot connect.
- Only when `NODE_ENV !== 'production'` and `ENABLE_MEMORY_DB_FALLBACK !== 'false'`, dynamically import `mongodb-memory-server` (`await import('mongodb-memory-server')`) if local MongoDB is offline, and auto-seed demo data once.

## 2. `QuizAttempt` State Machine (`SOP-004`, `RULE-002`, `RULE-003`, `RULE-010`, `RULE-011`)

```text
NOT_STARTED
  ├─(Attempt 1 >= passingScore)──────────────────────────► PASSED        (Apply + Badge + Leaderboard)
  └─(Attempt 1 <  passingScore)──────────────────────────► GROOMING_REQUIRED
                                                                 │
                                        (All modules + checkpoints completed)
                                                                 ▼
                                                           GROOMING_COMPLETE
                                                                 │
  ┌─(Attempt 2 >= passingScore)──────────────────────────────────┴──(Attempt 2 < passingScore)─┐
  ▼                                                                                              ▼
FINAL_PASSED                                                                             FINAL_FAILED ──► LOCKED
```

### Enforced State Invariants
1. **Immutable Cycle Timer (`RULE-011`):**
   - `startQuizAttempt(user, jobId)` sets `startedAt` ONLY if `startedAt` is unset for the active cycle (`attempts.length === 0 && !startedAt`, or `attempts.length === 1 && state === GROOMING_COMPLETE && !startedAt`). Repeated `/quiz/start/:jobId` calls return the existing `startedAt` without resetting the clock.
   - `getQuizByJobId` for an applicant also initializes `startedAt` if `servedQuestionIds` are generated and `startedAt` is absent, preventing clients from bypassing `/start` to evade `RULE-011`.
   - `submitQuiz` verifies `elapsedSeconds <= quiz.timeLimit * 60 + 15`. If `attempts.length === 1`, `startedAt` is cleared upon entering `GROOMING_REQUIRED` so Attempt 2 receives a fresh clock after grooming completes.
2. **Grooming Completion Transition (`RULE-003`):**
   - When `ProgressService.markModuleComplete` sets `progress.completed = true`, it updates the matching `QuizAttempt` (where `state === GROOMING_REQUIRED`) to `state = QuizAttemptState.GROOMING_COMPLETE`.
   - On Attempt 2 `FINAL_FAILED`, `QuizAttempt.state` transitions immediately to `QuizAttemptState.LOCKED` (recording `finalFailed: true` or keeping `attempts[1]` score) so `RULE-010` UI/backend lock checks behave uniformly.
3. **Admin Reset Hygiene (`RULE-014`):**
   - `AdminService.overrideQuizState(..., NOT_STARTED)` archives `previousAttempts` into `AuditLog.metadata`, clears `attempts = []`, `startedAt = undefined`, `servedQuestionIds = []`, `optionOrders = []`, `integrityFlags = 0`, and `integrityEvents = []`.
   - `deleteJob` / `deleteCourse` / `deleteQuiz` cascades cleanly or detaches references (`CourseProgress`, `QuizAttempt`, `Job.quizId`, `Job.courseId`).
