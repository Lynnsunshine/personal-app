# 个人工作生活 App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a desktop browser app for personal daily planning, AI learning notes, research records, fitness planning, and manually managed local backups.

**Architecture:** Build a React single-page app with TypeScript and Vite, using React Router for the five confirmed pages and Dexie over IndexedDB for durable local data. Keep domain types and persistence separate from page components; pages read the same repositories so homepage summaries stay in sync. Bundle all runtime assets locally and bind the local server to a fixed loopback origin so the browser's IndexedDB origin remains stable across restarts.

**Tech Stack:** React, TypeScript, Vite, React Router, Dexie, dexie-react-hooks, Vitest, React Testing Library, fake-indexeddb, Playwright.

**Spec:** [`PRD.md`](../../../PRD.md)

## Global Constraints

- Only for personal use in a desktop browser on the current computer.
- No login, internet access, cloud database, online deployment, or mobile client.
- Data remains after page refresh, browser close, local app restart, and computer restart.
- The first version does not read or synchronize calendar entries; quick memos are entered by the user.
- The app and its required assets must work without an internet connection and must not depend on remote fonts, CDNs, APIs, or cloud services.
- The fixed navigation order is Home, Today's Plan, AI Learning, Research Work, and Fitness Plan.
- The homepage shows today's plan, manually added quick memos, and different summaries for the three modules.
- Today's Plan is the shared action list; module records do not become plan items automatically.
- Backups are manually exported UTF-8 JSON files and restored from a user-selected file.
- Invalid or unsupported backup files must leave current data unchanged; full restore requires explicit confirmation.

## Review Focus

- Empty, whitespace-only, long, and Chinese text fields must validate without truncating or corrupting user text. **Test in Tasks 3–6:** required-field validation and round-trip of Chinese text.
- Malformed or unsupported backup files must not partially replace current data. **Test in Task 8:** seed records, attempt each invalid import, and assert all seeded records remain unchanged.
- Local date and week boundaries must use the computer's local date rather than UTC date. **Test in Tasks 3 and 6:** run date helpers with fixed timestamps near midnight and week boundaries.
- Deleting a topic, project, or workout plan must not silently erase its learning notes, research entries, training history, or unrelated plans. **Test in Tasks 4–6:** verify dependent history remains readable and links are detached.
- Runtime must not contact external hosts. **Test in Task 9:** run the built app offline and assert its requests target only the fixed loopback origin.

---

## Planned File Structure

The workspace has no existing app source or package manifest, so Task 1 creates the app. Responsibilities are split as follows:

```text
index.html                         Vite document shell
package.json                       scripts and dependencies
vite.config.ts                     fixed local dev origin and test setup
src/main.tsx                       React entry point
src/App.tsx                        route table and providers
src/styles.css                     desktop layout and shared visual styles
src/domain/models.ts               persisted entity and form types
src/domain/dates.ts                local date and week helpers
src/data/database.ts               Dexie schema and version
src/data/repositories.ts           typed CRUD and relationship handling
src/data/backup.ts                 backup schema, validation, export, restore
src/components/AppShell.tsx        left navigation and shared page frame
src/components/ConfirmDialog.tsx   confirmation for destructive actions
src/features/plans/                Today's Plan page, form, list
src/features/memos/                quick memo form and list
src/features/learning/             topic and learning-note screens
src/features/research/             project and research-entry screens
src/features/fitness/              workout plan and training-log screens
src/features/home/                 dashboard and module-summary selectors
src/features/data-management/      backup and restore dialog
tests/e2e/                          browser-level acceptance flows
```

### Shared domain interfaces

Define these names in `src/domain/models.ts` and use them in repositories, UI, and backup data:

- `PlanCategory = 'general' | 'learning' | 'research' | 'fitness'`.
- `PlanLink` is `null` or one of `{ type: 'learning-topic' | 'research-project' | 'workout-plan'; id: string }`.
- `Plan`: `id`, `title`, `date` (`YYYY-MM-DD` in local time), optional `time` (`HH:mm`), `category`, optional `link`, optional `notes`, `completed`, `createdAt`, and `updatedAt`.
- `Memo`: `id`, `content`, `createdAt`, `updatedAt`, optional `displayTime` (`HH:mm`).
- `LearningTopic`: `id`, `name`, optional `goal`, `status: 'active' | 'archived'`, `createdAt`, `updatedAt`.
- `LearningNote`: `id`, `title`, optional `topicId`, `topicNameSnapshot`, `date`, `content`, `reviewStatus: 'needed' | 'done'`, `createdAt`, `updatedAt`.
- `ResearchProject`: `id`, `name`, optional `goal`, `status: 'active' | 'archived'`, optional `stage`, optional `nextMilestone`, `createdAt`, `updatedAt`.
- `ResearchEntry`: `id`, `title`, optional `projectId`, `projectNameSnapshot`, `date`, optional `process`, optional `result`, optional `nextStep`, `createdAt`, `updatedAt`.
- `WorkoutPlan`: `id`, `name`, optional `weeklyDays: number[]` (0 Sunday through 6 Saturday), `exercises: WorkoutPlanExercise[]`, `createdAt`, `updatedAt`.
- `WorkoutPlanExercise`: `id`, `name`, `targetSets`, `targetReps`, optional `targetWeight`.
- `WorkoutSession`: `id`, `date`, optional `planId`, `planNameSnapshot`, `exercises: WorkoutExerciseLog[]`, optional `durationMinutes`, optional `notes`, `createdAt`, `updatedAt`.
- `WorkoutExerciseLog`: `id`, `name`, `sets: WorkoutSet[]`.
- `WorkoutSet`: `reps`, optional `weight`.

For deletion, preserve learning notes, research entries, and workout sessions: detach their parent IDs and retain the parent name snapshot. Remove a deleted object's ID from any plan link. Ask for confirmation before removing the parent. This is an implementation rule to keep user history recoverable; it resolves behavior the PRD does not specify.

## Tasks

### Task 1: Scaffold the local app and page shell

**Files:**
- Create: `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, `src/App.tsx`, `src/styles.css`
- Create: `src/components/AppShell.tsx`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces `AppShell`, which renders navigation links for `/`, `/today`, `/learning`, `/research`, and `/fitness`, and shows the active route.
- Produces a route table with those five routes; `/` renders Home, and unknown routes render a not-found page with a link back Home.

- [x] **Step 1: Write route and navigation tests** in `src/App.test.tsx`. Assert all five names render in the stated order, clicking each changes the route and selected state, and an unknown route offers a Home link.
- [x] **Step 2: Run the tests and confirm they fail** with `pnpm exec vitest --run src/App.test.tsx` because the app shell and routes do not exist yet.
- [x] **Step 3: Create the Vite React TypeScript app files and dependencies.** Run `pnpm init --bare --init-type module`, `pnpm add react react-dom react-router-dom dexie dexie-react-hooks`, then `pnpm add -D vite typescript @vitejs/plugin-react vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event fake-indexeddb @playwright/test @types/react @types/react-dom`. Add scripts `dev`, `build`, `preview`, `test`, and `test:e2e`. Configure Vite to use `127.0.0.1:5173` with `strictPort: true`; do not add remote assets or runtime network calls.
- [x] **Step 4: Implement the five routes and desktop AppShell** with the approved fixed left navigation, page title area, active state, and a not-found route.
- [x] **Step 5: Run `pnpm exec vitest --run src/App.test.tsx` and `pnpm run build`.** Both must pass; verify the built bundle contains no external asset URLs.

### Task 2: Define domain types and persistent IndexedDB repositories

**Files:**
- Create: `src/domain/models.ts`, `src/domain/dates.ts`
- Create: `src/data/database.ts`, `src/data/repositories.ts`
- Test: `src/domain/dates.test.ts`, `src/data/repositories.test.ts`

**Interfaces:**
- `formatLocalDate(date: Date): string` returns local `YYYY-MM-DD`.
- `getLocalWeekRange(date: Date): { start: string; end: string }` returns Monday through Sunday as local `YYYY-MM-DD` strings.
- `createRepositories(db = appDb)` returns `plans`, `memos`, `learningTopics`, `learningNotes`, `researchProjects`, `researchEntries`, `workoutPlans`, and `workoutSessions` repositories with typed `list`, `get`, `save`, and `delete` methods; date-scoped entities also expose `listByDate` or `listBetween`.

- [x] **Step 1: Write date-helper tests** for local midnight, a Sunday-to-Monday boundary, and leap day. Assert the exact `YYYY-MM-DD` results.
- [x] **Step 2: Write repository tests** that save each entity type, read it back, update it, and delete it using a disposable in-memory Dexie database.
- [x] **Step 3: Run `pnpm exec vitest --run src/domain/dates.test.ts src/data/repositories.test.ts` and confirm the tests fail** before implementation.
- [x] **Step 4: Define the shared domain interfaces** from the list above and implement local date/week helpers.
- [x] **Step 5: Implement Dexie version 1 and typed repositories.** Use UUID string IDs, ISO timestamps, local date-only strings, and a transaction for multi-table relationship updates. Keep the database name stable as `personal-work-life-app`. Request persistent browser storage with `navigator.storage.persist()` when supported; the app must continue to work if the browser declines.
- [x] **Step 6: Run the two focused test files.** Assert all CRUD round-trips preserve Chinese text and optional values.

### Task 3: Implement Today's Plan and Quick Memos

**Files:**
- Create: `src/features/plans/TodayPage.tsx`, `PlanForm.tsx`, `PlanList.tsx`, `plans.test.tsx`
- Create: `src/features/memos/MemoList.tsx`, `MemoForm.tsx`, `memos.test.tsx`
- Modify: `src/App.tsx`, `src/domain/models.ts`, `src/data/repositories.ts`

**Interfaces:**
- `plans.listByDate(date: string): Promise<Plan[]>`, `plans.save(plan: Plan): Promise<void>`, `plans.setCompleted(id: string, completed: boolean): Promise<void>`, and `plans.delete(id: string): Promise<void>`.
- `memos.list(): Promise<Memo[]>`, `memos.save(memo: Memo): Promise<void>`, and `memos.delete(id: string): Promise<void>`.

- [x] **Step 1: Write Today's Plan tests** for create, edit, complete/uncomplete, delete, selected-date filtering (default today, previous/next date navigation), optional time/category/link/notes, and required title validation.
- [x] **Step 2: Write memo tests** for create/edit/delete, optional display time, and required content validation.
- [x] **Step 3: Run `pnpm exec vitest --run src/features/plans/plans.test.tsx src/features/memos/memos.test.tsx` and confirm both fail** before implementation.
- [x] **Step 4: Implement date-filtered plan repository operations and forms.** Empty/whitespace titles are rejected; valid text is trimmed at the edges but otherwise preserved.
- [x] **Step 5: Implement the memo list and form.** Memos remain separate from plans and have no completion state or calendar source.
- [x] **Step 6: Add focused tests for empty and long Chinese text.** Assert blank values are rejected and a long valid value round-trips without truncation.
- [x] **Step 7: Run both focused test files and verify CRUD, validation, and local-date behavior.**

### Task 4: Implement AI Learning topics and notes

**Files:**
- Create: `src/features/learning/LearningPage.tsx`, `TopicList.tsx`, `TopicForm.tsx`, `NoteList.tsx`, `NoteForm.tsx`, `learning.test.tsx`
- Modify: `src/data/repositories.ts`, `src/domain/models.ts`

**Interfaces:**
- `learningTopics.listActive(): Promise<LearningTopic[]>`, `learningTopics.save(topic: LearningTopic): Promise<void>`, and `learningTopics.delete(id: string): Promise<void>`.
- `learningNotes.listByTopic(topicId: string): Promise<LearningNote[]>`, `learningNotes.listNeedingReview(): Promise<LearningNote[]>`, `learningNotes.save(note: LearningNote): Promise<void>`, and `learningNotes.setReviewStatus(id: string, status: 'needed' | 'done'): Promise<void>`.

- [x] **Step 1: Write tests** for topic CRUD/archive, note CRUD, filtering by topic, review-state changes, and required topic/note titles.
- [x] **Step 2: Write a deletion test** that deletes a topic with notes and a linked plan; assert the notes survive with `topicNameSnapshot`, the link is removed, and no record references the deleted topic ID.
- [x] **Step 3: Run `pnpm exec vitest --run src/features/learning/learning.test.tsx` and confirm failure** before implementation.
- [x] **Step 4: Implement topic and note repositories with transactional detach-on-delete behavior.** The UI asks for confirmation and displays how many notes will be unlinked.
- [x] **Step 5: Implement the learning page** with topic selection, topic-specific notes, date, content, and a visible needed/done review control. No AI chat or online content is added.
- [x] **Step 6: Run the focused test file** and verify all learning records remain local and are independently editable.

### Task 5: Implement Research projects and research entries

**Files:**
- Create: `src/features/research/ResearchPage.tsx`, `ProjectList.tsx`, `ProjectForm.tsx`, `EntryList.tsx`, `EntryForm.tsx`, `research.test.tsx`
- Modify: `src/data/repositories.ts`, `src/domain/models.ts`

**Interfaces:**
- `researchProjects.listActive(): Promise<ResearchProject[]>`, `researchProjects.save(project: ResearchProject): Promise<void>`, and `researchProjects.delete(id: string): Promise<void>`.
- `researchEntries.listByProject(projectId: string): Promise<ResearchEntry[]>`, `researchEntries.listRecent(limit: number): Promise<ResearchEntry[]>`, and `researchEntries.save(entry: ResearchEntry): Promise<void>`.

- [x] **Step 1: Write tests** for project CRUD/archive, entries linked to projects, and entry fields for process, result, and next step.
- [x] **Step 2: Write a deletion test** that deletes a project with entries and linked plans; assert entries remain readable with `projectNameSnapshot`, plan links detach, and no dangling project IDs remain.
- [x] **Step 3: Run `pnpm exec vitest --run src/features/research/research.test.tsx` and confirm failure** before implementation.
- [x] **Step 4: Implement project and entry repositories** with transactional detach-on-delete behavior and local date ordering.
- [x] **Step 5: Implement the research page** around project selection and dated research records; provide an “加入今日计划” action for an entry's next step, which creates one linked Plan and does not duplicate the research entry.
- [x] **Step 6: Run the focused test file** and verify projects/entries do not render as a generic task list.

### Task 6: Implement Fitness plans and workout history

**Files:**
- Create: `src/features/fitness/FitnessPage.tsx`, `WorkoutPlanList.tsx`, `WorkoutPlanForm.tsx`, `WorkoutSessionForm.tsx`, `WorkoutHistory.tsx`, `fitness.test.tsx`
- Modify: `src/domain/dates.ts`, `src/data/repositories.ts`, `src/domain/models.ts`

**Interfaces:**
- `workoutPlans.list(): Promise<WorkoutPlan[]>`, `workoutPlans.save(plan: WorkoutPlan): Promise<void>`, and `workoutPlans.delete(id: string): Promise<void>`.
- `workoutSessions.listBetween(start: string, end: string): Promise<WorkoutSession[]>`, `workoutSessions.listRecent(limit: number): Promise<WorkoutSession[]>`, and `workoutSessions.save(session: WorkoutSession): Promise<void>`.
- `countSessionsThisWeek(sessions: WorkoutSession[], today: Date): number` counts sessions in the local Monday–Sunday range.

- [x] **Step 1: Write tests** for creating/editing/deleting plans with exercises, recording a session with actual sets/reps/optional weights, recent history, and local weekly session count.
- [x] **Step 2: Write a deletion test** that deletes a workout plan with sessions and linked plans; assert sessions remain with `planNameSnapshot` and plan links detach.
- [x] **Step 3: Run `pnpm exec vitest --run src/features/fitness/fitness.test.tsx` and confirm failure** before implementation.
- [x] **Step 4: Implement workout-plan and session repositories**, local-week calculations, and validation for positive sets/reps and nonnegative optional weights.
- [x] **Step 5: Implement the fitness page** with plan details, a “记录训练” action that starts from a plan but allows actual values to differ, and recent training history.
- [x] **Step 6: Run the focused test file** and verify the weekly count changes when sessions are added or removed.

### Task 7: Implement the homepage and live summaries

**Files:**
- Create: `src/features/home/HomePage.tsx`, `TodayPlanSummary.tsx`, `MemoSummary.tsx`, `ModuleSummaryCards.tsx`, `home.test.tsx`
- Modify: `src/App.tsx`, `src/features/plans/PlanList.tsx`, `src/features/memos/MemoList.tsx`

**Interfaces:**
- `getHomeSummary(repositories, today: string): Promise<HomeSummary>` returns `todayPlans`, `memos`, `learningSummary`, `researchSummary`, and `fitnessSummary`.
- `HomeSummary` uses module-specific data: active learning topic/recent note/review-needed count; active research project/next milestone/recent entry; local current-week training count/today's planned workout/recent session.

- [x] **Step 1: Write homepage tests** using seeded repositories. Assert today's plan completion, user memos, and each module's distinct summary field appear in the correct section.
- [x] **Step 2: Write empty-state tests** for a brand-new database and assert summaries show calls to add data rather than sample user records.
- [x] **Step 3: Run `pnpm exec vitest --run src/features/home/home.test.tsx` and confirm failure** before implementation.
- [x] **Step 4: Implement `getHomeSummary`** as a read-only projection of the repositories; do not persist a duplicate summary.
- [x] **Step 5: Implement the approved home layout** with the date, Add Plan action, Today's Plan, Quick Memos, and three distinct module summaries. Use `useLiveQuery` from `dexie-react-hooks` so any write immediately refreshes visible lists and summaries. Plan and memo controls reuse the existing forms/repositories.
- [x] **Step 6: Add navigation tests** proving summary cards open the correct route and plan/memo actions mutate the same records shown on their full pages.
- [x] **Step 7: Run `pnpm exec vitest --run src/features/home/home.test.tsx src/App.test.tsx`.**

### Task 8: Implement JSON backup and restore

**Files:**
- Create: `src/data/backup.ts`, `src/data/backup.test.ts`, `src/features/data-management/DataManagementDialog.tsx`, `DataManagementDialog.test.tsx`
- Modify: `src/data/database.ts`, `src/components/AppShell.tsx`, `src/styles.css`

**Interfaces:**
- `BackupFile` has `format: 'work-life-app-backup'`, `schemaVersion: 1`, `exportedAt: string`, and a `data` object containing all eight Dexie tables.
- `exportBackup(db, now = new Date()): Promise<BackupFile>` reads a consistent snapshot of every table.
- `validateBackup(input: unknown): BackupFile` either returns a fully validated v1 backup or throws a typed `BackupValidationError` without mutating the database.
- `restoreBackup(db, backup: BackupFile): Promise<void>` replaces all app tables in one Dexie transaction.

- [x] **Step 1: Write export tests** asserting format/version/timestamp and exact inclusion of every entity table, including Chinese content and relationships.
- [x] **Step 2: Write validation tests** for malformed JSON, missing tables/fields, unsupported versions, wrong field types, and unknown link targets.
- [x] **Step 3: Write restore tests** that replace seeded data atomically, and tests that invalid input or transaction failure leaves seeded data unchanged.
- [x] **Step 4: Run `pnpm exec vitest --run src/data/backup.test.ts` and confirm failure** before implementation.
- [x] **Step 5: Implement `exportBackup`, `validateBackup`, and `restoreBackup`.** Validate the full payload before opening the replacement transaction; use ISO timestamps and UTF-8 JSON.
- [x] **Step 6: Implement browser file download and file selection** in a data-management dialog accessible from a secondary “数据管理” control in the AppShell, without adding a sixth primary navigation page.
- [x] **Step 7: Require an explicit confirmation before replacement.** Cancel must not invoke `restoreBackup`; successful restore refreshes the current page data; invalid files show a clear error while preserving the database.
- [x] **Step 8: Run backup and dialog tests** and verify the exported file can be selected and restored in a fresh database.

### Task 9: End-to-end acceptance, offline behavior, and run instructions

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/app.spec.ts`, `README.md`
- Modify: `package.json`, `vite.config.ts`

**Interfaces:**
- `pnpm run dev` starts the app only on `127.0.0.1:5173`.
- `pnpm run build` produces the static local bundle in `dist/`.
- `pnpm run test:e2e` runs Playwright acceptance tests against the local app.

- [x] **Step 1: Write Playwright acceptance flows** for navigation, plan/memo creation, one record per module, home summary updates, and JSON export/import.
- [x] **Step 2: Add persistence flow** that seeds data, reloads the same fixed origin, and asserts all records remain. Document a manual close-browser/stop-server/restart-server/computer-restart check for the same browser profile.
- [x] **Step 3: Add offline flow** that opens the built app, blocks external requests, and asserts the app remains usable; assert every observed request uses the loopback origin.
- [x] **Step 4: Run `pnpm run test:e2e` and `pnpm run build`.** Both must pass with no external network requests.
- [x] **Step 5: Write `README.md`** with Windows setup, local-only start/stop commands, stable URL, backup location workflow, and the reminder that clearing browser site data removes the primary IndexedDB copy.
- [ ] **Step 6: Perform the PRD acceptance checklist manually** in the target desktop browser, including a real browser close/reopen and a valid plus invalid backup restore.

## Coverage Map

| PRD requirement | Plan task |
|---|---|
| Desktop framework and navigation | 1 |
| Persistent local data and date handling | 2, 9 |
| Today's Plan and Quick Memos | 3 |
| AI Learning | 4 |
| Research Work | 5 |
| Fitness Plan | 6 |
| Homepage summaries and module navigation | 7 |
| JSON export, validation, and restore | 8 |
| Offline use and runnable local instructions | 1, 9 |
| Acceptance checklist | 1–9 |
