---
trigger: glob
globs: "frontend/src/**/*.tsx"
description: Soft Neo-Brutalist design tokens, WCAG dark-mode contrast invariants, and 5-state UI standards for SkillVerify components.
---

# UI Component Standards (SkillVerify)
- Preserve the incumbent Soft Neo-Brutalist tokens (`DESIGN.md` v1.1.0): `#FFDC58` (`main` / `neo-yellow`), `#FFFDF5` (`canvas`), `#B4F481` (`success-mint` / `neo-mint`), `#EF4444` (`alert-red`), `border-2`/`border-3` solid black borders, `shadow-neo*` hard offset shadows, `Plus Jakarta Sans` + `font-mono`.
- **Dark-Mode Contrast Invariant:** Never pair `dark:text-white` with bright or pastel fills (`bg-main`, `bg-neo-yellow`, `bg-success-mint`, `bg-neo-mint`, `bg-yellow-50`, `bg-yellow-100`, `bg-yellow-200`, `bg-amber-100`, `bg-amber-300`, `bg-[#FFFDF5]`); keep `text-black` or dark ink. Never pair `dark:text-black` with `bg-alert-red`; keep `text-white`.
- Every interactive element must expose a visible `:focus-visible` ring, handle keyboard navigation, and provide explicit `<label>` or `aria-label` associations.
- Every view and async widget must handle 5 essential states: Loading, Empty, Success, Partial Error, and Fatal Error.
- Never expose `TOKENS_API_KEY` or other server secrets in client bundles (`RULE-025`), and never expose applicant email or phone on public verification surfaces (`RULE-023`).
