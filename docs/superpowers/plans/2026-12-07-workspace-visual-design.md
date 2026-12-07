# Workspace Visual Design Implementation Plan

> **For agentic workers:** Follow this plan one task at a time. Verify each visual contract in a real browser and commit this issue separately.

**Goal:** Give the existing work-life app a clear, comfortable, consistent visual hierarchy across all pages.

**Architecture:** Keep React markup and behavior intact unless a semantic accessibility fix is required. Replace the shared CSS presentation with warm light surfaces, a forest sidebar, a teal accent, readable typography, consistent controls, and responsive desktop layouts. Add a Playwright visual contract test for the shared shell and all routes.

**Tech Stack:** React, CSS, Playwright.

**Spec:** [Workspace Visual Design](../specs/2026-12-07-workspace-visual-design.md), [PRD.md](../../../PRD.md), sections 2, 3, and 9.

## Global Constraints

- The app remains local-only and stores all data in IndexedDB.
- No changes to product behavior, data, routes, or dependencies.
- No remote assets, fonts, or services are added.
- Preserve the desktop first layout and keep each route usable at narrower widths without horizontal page overflow.

## Review Focus

- Text and controls maintain readable sizes and contrast on warm surfaces and the dark sidebar.
- Hover, active, selected, and keyboard focus states remain visible.
- Calendar cells, forms, and module columns fit within the main content area.
- All five routes keep their existing content and controls after shared CSS changes.
- Desktop viewport does not gain horizontal page overflow.

---

### Task 1: Shared workspace visual system

**Files:**
- Modify: `src/styles.css`, `playwright.config.ts`, `tests/e2e/app.spec.ts`, `PRD.md`
- Create: `tests/e2e/visual.spec.ts`, `docs/superpowers/specs/2026-12-07-workspace-visual-design.md`, this plan

**Interfaces:**
- Shared theme tokens stay in `:root` CSS custom properties.
- The browser test can use an optional `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an already installed Chromium based browser when the managed Playwright browser is unavailable.

- [x] **Step 1: Add a failing browser test** for shell colors, readable page heading, selected navigation, keyboard focus, all five routes, and desktop horizontal overflow.
- [x] **Step 2: Run the visual test and confirm it fails on the current palette.** The current white sidebar failed the expected forest-green theme assertion.
- [x] **Step 3: Implement the shared CSS system** while preserving route markup and behavior.
- [x] **Step 4: Run the visual test and the full Playwright suite.** All 6 browser tests passed, including the updated calendar flow and persistent-profile checks.
- [x] **Step 5: Run the full Vitest suite and production build.** All 47 tests passed; the production build succeeded.
- [x] **Step 6: Review the diff and create one issue specific commit.**
