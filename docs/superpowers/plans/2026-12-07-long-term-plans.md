# Long-term Plans Implementation Plan

> **For agentic workers:** Follow this plan one task at a time. Tests prove each behavior before implementation proceeds; commit this issue separately.

**Goal:** Add inclusive start and end dates to plans so a long-term plan appears each day in its range and remains one shared record.

**Architecture:** Keep `Plan.date` as the legacy start date and add optional `startDate` and `endDate` fields. `plans.listByDate` filters inclusively, treating old records with no range as single-day plans. Reuse the current Today Plan and Home views, completion action, and IndexedDB table.

**Tech Stack:** React, TypeScript, Dexie, Vitest, React Testing Library.

**Spec:** [Long-term Plans Design](../specs/2026-12-07-long-term-plans.md), [PRD.md](../../../PRD.md), sections 3, 4.1, 5, and 9.

## Global Constraints

- The app remains local-only and stores all data in IndexedDB.
- No login, network, cloud database, deployment, or phone support is added.
- Home and Today Plan continue to share the same plan records and completion state.
- Existing single-day plans and JSON backups remain readable without a database migration.

## Review Focus

- Start and end date are inclusive across month and year boundaries.
- End date before start date is rejected without saving.
- Editing a plan from an interior date preserves its original range and completion state.
- Old records without `startDate` or `endDate` remain visible only on `date`.
- Home shows a multi-day plan on today when today falls inside its range.

---

### Task 1: Plan date ranges

**Files:**
- Modify: `src/domain/models.ts`, `src/data/repositories.ts`, `src/data/backup.ts`, `src/features/plans/PlanForm.tsx`, `src/features/plans/PlanList.tsx`, `src/features/home/HomePage.tsx`, `src/styles.css`, `src/features/plans/plans.test.tsx`, `src/features/home/home.test.tsx`, `src/data/backup.test.ts`, `PRD.md`
- Create: `docs/superpowers/specs/2026-12-07-long-term-plans.md`, this plan

**Interfaces:**
- `Plan.startDate?: string` and `Plan.endDate?: string` use local ISO `YYYY-MM-DD` dates.
- `repositories.plans.listByDate(date)` includes a plan when `(startDate ?? date) <= date <= (endDate ?? startDate ?? date)`.
- New plans save `date` and `startDate` as the start date plus an inclusive `endDate`.

- [x] **Step 1: Write failing date-range tests.** Cover creation, cross-month lookup in Today Plan, shared completion across days, editing from an interior date, invalid reverse ranges, Home visibility, and backup export/restore.
- [x] **Step 2: Run the focused test and confirm expected failure.** `pnpm exec vitest --run src/features/plans/plans.test.tsx` initially failed because date range inputs did not exist.
- [x] **Step 3: Add optional date-range fields and inclusive repository lookup.** Preserve old single-date records as single-day plans.
- [x] **Step 4: Add date range controls, validation, edit preservation, and range labels.** Keep time-of-day optional and independent.
- [x] **Step 5: Add a Home regression test, date-range backup validation, and update the PRD acceptance criteria.**
- [x] **Step 6: Run focused and complete tests plus production build.** Focused tests passed 17 tests; full suite passed 47 tests; production build succeeded.
- [x] **Step 7: Review changes and make one issue-specific commit.**
