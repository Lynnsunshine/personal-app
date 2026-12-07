# Fitness Calendar Implementation Plan

> **For agentic workers:** Follow this plan one task at a time. Each step is tested before implementation proceeds, and this feature is committed separately.

**Goal:** Make the Fitness page a monthly calendar that shows workout plan names on their recurring weekdays and completed session names on actual training dates.

**Architecture:** Reuse `WorkoutPlan.weeklyDays` and `WorkoutSession.date`; no database migration is needed. Add a local-date calendar grid helper, keep plan details inside a create/edit dialog, and render the calendar as the primary Fitness view. Update the Home fitness summary to select a plan scheduled for the local weekday.

**Tech Stack:** React, TypeScript, Dexie, Vitest, React Testing Library.

**Spec:** [PRD.md](../../../PRD.md), section 4.4, as clarified in the approved design for issue 1.

## Global Constraints

- The app remains local-only and stores all data in IndexedDB.
- Weekdays use JavaScript's local weekday values: Sunday `0` through Saturday `6`.
- The calendar week starts Monday and has a stable six-row month grid.
- Calendar entries display plan/session names only; exercise targets and actual sets remain inside edit/record dialogs.
- Existing unscheduled plans remain visible in an “未安排” section.
- Deleting a plan continues to preserve training history and detach related Today Plan links.

## Review Focus

- Month boundaries and leap years: every grid has 42 consecutive local dates and contains the requested month.
- Monday-first layout and Sunday mapping: each weekday selection renders on the correct local date.
- Existing plans without `weeklyDays`: they remain visible under “未安排” and are not silently lost.
- Multiple plans on one day and actual sessions on another day: names remain distinguishable without repeating exercise detail.
- Homepage summary with multiple workout plans: only a plan scheduled for the local weekday is presented as today's workout.

---

### Task 1: Add month calendar date helpers and UI behavior

**Files:**
- Create: `src/features/fitness/calendar.ts`, `src/features/fitness/calendar.test.ts`
- Modify: `src/features/fitness/FitnessPage.tsx`, `src/features/fitness/fitness.test.tsx`, `src/features/home/homeSummary.ts`, `src/features/home/home.test.tsx`, `src/styles.css`, `PRD.md`

**Interfaces:**
- `getWorkoutCalendarWeeks(month: Date): Date[][]` returns six Monday-first weeks of local dates.
- Existing `WorkoutPlan.weeklyDays` holds recurring scheduled weekdays; plans with no weekdays are unscheduled.
- Workout sessions remain keyed to `WorkoutSession.date` and display their `planNameSnapshot` on that date.

- [x] **Step 1: Write helper and UI tests.** Cover 42 local calendar dates across month boundaries and a leap-year February; cover plan weekday selection, plan-name-only calendar events, actual session dates, unscheduled plans, month navigation, and starting a session from a calendar event. Add a Home summary test that selects the matching weekday plan instead of the first plan.
- [x] **Step 2: Run focused tests and confirm failure.** The tests initially failed for the missing calendar helper and calendar UI.
- [x] **Step 3: Implement the local calendar helper.** Start weeks on Monday and return exactly 42 consecutive local dates.
- [x] **Step 4: Implement the Fitness calendar.** Make the month grid primary; put create/edit details in a dialog; allow weekday selection; render only plan names and actual session names; retain unscheduled plans; link a scheduled entry to the existing session form.
- [x] **Step 5: Update Home's fitness summary.** Prefer an explicitly linked workout plan; otherwise choose a plan whose `weeklyDays` contains the local weekday; do not fall back to an unrelated first plan.
- [x] **Step 6: Run focused tests, the complete Vitest suite, and `pnpm run build`.** Focused suite passed 10 tests; full suite passed 43 tests; production build succeeded.
- [ ] **Step 7: Review the staged diff and create one feature commit.**
