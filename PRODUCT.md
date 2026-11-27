# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

1. **Applicants (Technical Candidates):** Software engineers, students, and job seekers proving role-specific competency through timed proctored assessments, completing remedial grooming courses after a first-attempt miss, and sharing tamper-proof skill badges and auto-generated CVs.
2. **Employers (Hiring Teams & Technical Leads):** Companies posting job circulars, authoring or AI-drafting randomized assessment pools and checkpointed grooming courses, and advancing verified candidates through ranked leaderboards, direct messaging, interviews, and offers.
3. **Platform Administrators:** Governance operators auditing destructive actions, moderating users/jobs/quizzes/courses, and handling `RULE-010` assessment state overrides.

## Product Purpose

SkillVerify replaces unverified, self-reported resume claims with proctored role-specific skill verification, structured second-chance remediation, and cryptographically verifiable hiring credentials.

## Positioning

Unlike one-strike automated screening tests or unverified job boards, SkillVerify pairs server-enforced proctored assessments (`RULE-011`, `RULE-017`, `RULE-018`) with employer-authored remedial grooming courses (`RULE-003`, `RULE-019`) and generates every candidate CV (`RULE-004`) and 12-character hex `SkillBadge` (`RULE-020`) strictly from server-verified outcomes.

## Operating Context

Primary usage runs on desktop and laptop browsers for fullscreen proctored exams and employer curriculum authoring, with responsive mobile and tablet support for job discovery, skill-gap study briefs, notifications, and public credential verification (`/verify` and `/verify/:slug`). Built for Bangladesh and global hiring teams with explicit BDT (`৳`) and USD (`\$`) AI inference cost visibility via **Tokens.bd**.

## Capabilities and Constraints

- Governed by constitutional rules `RULE-001` through `RULE-026` (`@architecture/schemas.md` and `gemini.md` v1.3.0).
- Maximum `2` quiz attempts per `(applicantId, jobId)` pair (`RULE-002`); the second and final attempt unlocks only after `100%` grooming module and checkpoint completion (`RULE-003`, `RULE-019`).
- AI-generated assessment questions and grooming courses are always unattached drafts requiring human review before going live (`RULE-024`), powered server-side by **Tokens.bd** (`https://tokens.bd/v1`) with Ollama and deterministic template fallbacks (`RULE-025`).
- Public portfolios and badge verification never expose candidate email or phone (`RULE-023`); candidate AI skill-gap study briefs derive strictly from public circular metadata and applicant profile skills—never accessing quiz questions or answer keys (`RULE-026`, `RULE-012`).

## Brand Commitments

- Preserve the established **Soft Neo-Brutalist** visual identity (`DESIGN.md`): `#FFDC58` Cyber Yellow, `#FFFDF5` Canvas, `#B4F481` Success Mint, `#EF4444` Alert Red, thick solid black borders, zero-blur hard offset shadows, tactile mechanical press states, and blueprint graph-paper canvases.
- Plain, active-voice UX copy (`"Generate Study Plan"`, `"Verify Credential"`, `"Import Draft for Review"`), honest state-specific error guidance, and transparent rule citations (`RULE-xxx`) wherever governance constraints affect user actions.

## Evidence on Hand

- Seeded demo accounts, job circulars, question pools, and grooming modules (`backend/src/seed-data.ts`).
- Handlebars/Puppeteer executive CV template (`backend/src/modules/cv/templates/cv-template.hbs`).
- Live **Tokens.bd** 45-model catalog and BDT/USD pricing schedule (`@architecture/schemas.md` Section 2.5).
- No fabricated third-party customer logos, unverified hiring metrics, or fake testimonials may be introduced on new surfaces.

## Product Principles

1. **Proof Before Application:** Every hiring pipeline entry and credential derives from server-verified assessment performance.
2. **Remediation Over Rejection:** A missed first attempt unlocks structured learning rather than a permanent dead end.
3. **Human-Verified AI Assistance:** AI accelerates drafting and study planning while keeping answer keys, grading, and live publishing under human control.
4. **Privacy-Preserving Verification:** Public credentials prove skill authenticity cryptographically without leaking private contact details.

## Accessibility & Inclusion

- Target WCAG 2.1 AA across light and dark modes: `>= 4.5:1` text contrast on all Neo-Brutalist fills (no white text on yellow/mint/cream cards), visible `:focus-visible` focus rings, full keyboard navigation, explicit form labels, and `prefers-reduced-motion` support.
