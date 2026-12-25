# Frontend interaction refinements implementation plan

[Approved business spec](spec.business.en.md) · [Business approval](approval-business.json) · [Technical spec](spec.technical.en.md)

**Status** — Standard / Plan. The steps below define the sequence for Build and Verify.

**Goal** — Deliver consistent Vietnamese date entry, quicker calendar navigation, a compact Children list, and EYM-styled navigation and motion.

**Architecture** — Keep canonical dates and list state in their existing application owners. Reuse date presentation and calendar navigation across the editor, filters and dashboard. Reuse the present Radix overlays, TanStack table, route registry, and EYM tokens.

**Stack** — React, TypeScript, Radix, React Hook Form, Zod, date-fns, TanStack Table and Query, Vitest and Playwright.

## Starting point

- Use the working tree on `frontend-foundation` from commit `8120155`, including the existing custom-dropdown changes. Capture the starting frontend diff and paths before editing. Existing unrelated work and historical workflow evidence stay outside the change scope. The prior dropdown closure records its original verified snapshot. Re-run the relevant dropdown regressions on the new combined snapshot.
- Run `Verify-Workflow.ps1 CheckBusiness frontend-interaction-refinements` using PowerShell 7. Compare the current checkout and active test-lock scopes with the path list below. At planning time no inspected lock references `src/EYMManagement.Web`. Recheck before editing tests and use the owning QA gate if a lock applies. The plan keeps existing dependencies and integration boundaries, with no architectural or public interface decision requiring independent Tech Lead approval under Standard.
- Run commands below from `src/EYMManagement.Web` using Node 22.22.2 and pnpm 10.32.1. The previous build used the available session-local toolchain. If needed, run the Web runbook's `pnpm install --frozen-lockfile` and `pnpm exec playwright install chromium`. Run `pnpm verify` against the starting tree and record the result. The test servers use their own ports, separate from the local production preview on 4173.
- For each feature slice, add or update the smallest test that exposes the intended change, verify the expected failure, implement the change, and rerun the focused command. Keep the Children and Dashboard flows usable between slices. Add new shared controls to `/design-system` as part of the corresponding slice.

## 1. Date-only helpers and shared calendar controls

**Scope** — AC-01, AC-02, AC-03, AC-04. TC-01 and TC-02. Create `src/lib/date-only.ts`, `src/components/ui/calendar-month-navigation.tsx`, `src/components/ui/date-field.tsx`, `tests/unit/date-only.test.ts`, and `tests/component/date-field.test.tsx`. Extend `src/pages/DesignSystemPage.tsx` and `tests/e2e/showcase.spec.ts` with the shared picker example.

- [ ] Test `05/02/2026` → `2026-02-05` → `05/02/2026`, `29/02/2024`, a year with leading zeros, and rejection of `31/02/2026`, `29/02/2026`, `5/02/2026` and a partial date. Verify navigation rollover from December to January and direct movement to a distant month/year. Run `pnpm exec vitest run tests/unit/date-only.test.ts tests/component/date-field.test.tsx` and confirm the missing helper or picker fails the expected assertions.
- [ ] Define `parseDisplayDate(text: string): string | null` and `formatDisplayDate(isoDate: string): string`. Check the exact display shape, reorder date parts, and validate the ISO date before accepting it. Construct calendar dates from numeric parts with date-fns or an explicit full-year setter so years `00`–`99` cannot be shifted to the twentieth century. Preserve the supported range and avoid parsing `yyyy-MM-dd` as a UTC instant.
- [ ] Build `CalendarMonthNavigation` as a controlled shared month/year navigator. Its caller provides the current month and receives month changes. Use the existing `SelectField` for month, a labeled four-digit year field that commits on Enter or blur, and previous/next month buttons. Keep the displayed year and month synchronized when navigation crosses a year boundary. A change moves the displayed period only.
- [ ] Build a controlled `DateField` with `id`, `value` as display text, `onChange(text)`, `onCommit(text)`, `onBlur`, a text-field ref and error/disabled attributes. Keep the ISO value outside the component. Use Radix Popover with a labeled calendar button and a Monday-first day grid. A valid current date opens at its month, otherwise start at the current month. One day cell is in the grid's tab order. Arrow keys move by day/week across month boundaries and Enter or Space commits a day. Mark the selected day and label each cell with the full date. Call `onChange` and `onCommit` with the same formatted value on selection. Dismissing the picker leaves the field value intact. Let the inner menu consume Escape before the date popup and the editor. Restore focus after selection or Escape and let Tab move naturally.
- [ ] Add a working development example. Rerun both focused Vitest suites and `pnpm exec playwright test tests/e2e/showcase.spec.ts`. Verify direct year/month navigation, keyboard commit, selected/invalid appearance and unchanged value on popup dismissal.

## 2. Apply date fields to the Children editor and filters

**Scope** — AC-01, AC-02 and AC-03. TC-01 and TC-02. Modify `src/features/children/ChildEditorDialog.tsx`, `childrenSchema.ts` and `ChildrenWorkspace.tsx` in the same directory. Create sibling `ChildDateFilters.tsx`. Update `tests/component/children-workspace.test.tsx`, `tests/component/dashboard.test.tsx` and `tests/e2e/children.spec.ts`.

- [ ] Extend create/edit tests to type `21/05/2014`, save and assert the ISO payload. Prefill an existing record and test a valid date replaced by `31/02/2026`, a partial value and an explicit clear. Verify stale values cannot be submitted and the form focuses the invalid field. For filters, load a URL with ISO bounds, enter a reversed range and an invalid draft, correct the pair, and clear one bound. Assert that failed edits leave both URL and results on the last applied range. Run `pnpm exec vitest run tests/component/children-workspace.test.tsx tests/component/dashboard.test.tsx` and `pnpm exec playwright test tests/e2e/children.spec.ts` for the expected failures against the current controls.
- [ ] Give the editor an RHF schema derived from the existing child schema that transforms this field from validated display text to `yyyy-MM-dd`. Keep `ChildDraft` as the submit output type. Hydrate editor defaults with the formatter. Bind `DateField` to RHF as a controlled text input so any invalid draft participates in validation and dirty tracking. Keep the existing form focus, pending disablement and save error behavior. Render table birth dates with the same formatter.
- [ ] Let `ChildDateFilters` own both display drafts and their validation. Commit a complete, valid ordered pair in one `changeQuery` call to avoid a temporary reversed URL. Keep the current valid URL pair when either draft is invalid. Clearing one field keeps the last valid opposite bound. Update drafts on actual changes to committed bounds, and reconcile after browser Back or Forward. Keep drafts intact across unrelated paging, selection and sort updates. A popover interaction within a field does not count as leaving it, and popup Enter only commits its own selection. Use the existing feature URL serialization and date-only filtering.
- [ ] Verify the focused commands again. Include a Playwright context with `en-US` and `America/Los_Angeles` and one with Vietnamese locale and `Asia/Ho_Chi_Minh`. Assert identical display dates and unchanged ISO URL or payload where those contexts exercise the flow. Recheck the existing dropdown interactions when dates and Ngành are used in the same dialog or filter.

## 3. Give the dashboard calendar direct period navigation

**Scope** — AC-01 and AC-04. TC-01 and TC-02. Modify `src/features/dashboard/DashboardWidgets.tsx`, `src/data/mocks/dashboardFixtures.ts` and `tests/e2e/dashboard.spec.ts`.

- [ ] Add a browser case that jumps from December 2026 to January 2027 and expects `03/01/2027` in the agenda, then jumps to an empty period and expects the localized empty message. Verify activity date labels use complete dates. Run `pnpm exec playwright test tests/e2e/dashboard.spec.ts` and confirm it fails for the missing direct controls or truncated labels.
- [ ] Replace dashboard month arrows and heading controls with `CalendarMonthNavigation` while retaining the widget's own period state and agenda/lesson highlight logic. Keep the dashboard day grid read-only. Apply the formatter to lesson dates and replace partial activity fixture dates with explicit ISO dates in the existing December 2026 demo period. Render the ISO value in each `time` element's `dateTime`.
- [ ] Rerun dashboard acceptance and check month rollover, the empty state, and the existing hide/restore widget behavior.

## 4. Add header sorting and row selection, then consolidate the toolbar

**Scope** — AC-05, AC-06, AC-07 and AC-08. TC-03, TC-04 and TC-05. Modify `src/features/children/childrenTypes.ts`, `childrenListQuery.ts`, `childrenDemoService.ts`, `ChildrenWorkspace.tsx`, `src/components/tables/DataTable.tsx` and `TableFilters.tsx` in its directory. Add `src/components/ui/checkbox.tsx` and a showcase example. Update `tests/unit/children-list-query.test.ts`, `tests/unit/children-demo-service.test.ts`, `tests/component/data-table.test.tsx`, `tests/e2e/children.spec.ts` and `tests/e2e/showcase.spec.ts`.

- [ ] Add codec examples for the existing `name-asc` and `name-desc` values and the six new tokens `birth-date-asc`, `birth-date-desc`, `division-asc`, `division-desc`, `classroom-asc` and `classroom-desc`. Accept unknown tokens as the default sort. Add service fixtures whose sorting crosses a page boundary, have equal primary values, and contain blank classes. Verify chronological dates, Vietnamese text, ID tie-breaking and blanks last in either direction. Run `pnpm exec vitest run tests/unit/children-list-query.test.ts tests/unit/children-demo-service.test.ts` and verify the new sort cases fail before changing the service.
- [ ] Extend the existing sort union and codec, keeping compact name tokens as written above. Apply filtering, one active sort, deterministic ID tie-breaking and paging in that order. Extend `DataTable` with optional controlled sorting for supported headers. The `th` exposes `aria-sort` only when active and contains a keyboard-operable button whose activation calls the owning feature. Changing to another header starts ascending. Hiding the current sort column applies `name-asc`, and history or URL changes that activate a hidden column show that column again. Wire `changeQuery` to reset the page and retain other settings. Remove the Children sort dropdown. Re-run the focused unit command and verify header sorting and history in Chromium.
- [ ] Add component tests for one row toggle by body click, one by checkbox click, keyboard Space, a nested control that does not toggle the row, mixed selection and page-wide toggling. Keep native checkbox semantics with the DOM `indeterminate` state and a visible EYM mark for checked and mixed states. Adopt the checkbox in the selectable Children table and enable body selection as an opt-in `DataTable` behavior. Keep keyboard interaction on the per-row checkbox. Preserve stable ID selection, the controller's existing query reset and toolbar eligibility. Remove the Children `Thao tác` column and its pinning. Update the existing edit/delete tests to select the intended row and invoke the toolbar. Assert zero, one and multiple selection states, confirm/cancel targeting and independent Excel actions.
- [ ] Rework the top panel into one desktop toolbar with actions and selection count on the left, and search, Ngành and advanced filter on the right. At 1024 use icon-only secondary actions and name them for assistive technology, keeping 44-pixel targets. At 1440 use full labels. Place the existing record count and pagination together immediately below. Keep the column chooser adjacent to the table and retain sticky column headings and the inner scroll region. At 375 and 768 permit wrapping in the approved group order.
- [ ] In browser tests compare toolbar group bounding boxes at 1024 and 1440, with a selection count visible, and test no horizontal page scrolling at all four widths. Verify pagination is below the toolbar and above the table, including empty results and disabled bounds. Run `pnpm exec vitest run tests/component/data-table.test.tsx tests/unit/table-actions.test.ts` and `pnpm exec playwright test tests/e2e/children.spec.ts tests/e2e/showcase.spec.ts`. Keep old sticky-header, visible-column, URL and selection regressions relevant to the new layout.

## 5. Align the desktop navigation and add hover disclosure

**Scope** — AC-09. TC-06. Modify `src/components/navigation/WorkspaceHeader.tsx` and `tests/e2e/navigation.spec.ts`.

- [ ] Add Playwright cases for a pointer moving from Quản lý into its submenu panel without clicking, moving to the development Hệ thống group, then leaving. Verify keyboard click or Enter, Tab to a link, Escape focus return, outside click, route-change cleanup and the existing narrow menu with touch emulation. Assert brand and nav share the left cluster and notifications/account remain right-aligned. Run `pnpm exec playwright test tests/e2e/navigation.spec.ts` and verify the new hover assertions fail first.
- [ ] Use one desktop left cluster for brand and nav. Track which existing disclosure is open and whether it was opened by hover or explicit activation. Gate hover by desktop layout and hover-capable pointer. Keep a contiguous trigger-to-panel travel area and use a short, cancellable close delay for pointer exit. Close pointer-open state when both pointer and focus leave, and clear timers on transition, dismissal or unmount. Keep pointer hover from overriding a keyboard interaction within another group. Use disclosure buttons with panel association and existing links. Retain the click and tap behavior for narrow and touch layouts.
- [ ] Rerun navigation scenarios, including the existing four viewport cases and the production route isolation from the final suite.

## 6. Apply shared motion and verify closing behavior

**Scope** — AC-10 plus regression checks for AC-02, AC-04, AC-05, AC-07 and AC-09. TC-07. Modify `src/styles/tokens.css`, `src/styles/index.css`, the supplied overlay and control files already in scope, `src/components/ui/dialog.tsx`, `alert-dialog.tsx` in the same directory, `src/components/dialogs/FormDialog.tsx`, `ConfirmationDialog.tsx`, and affected dialog callers. Update `tests/component/dialogs.test.tsx` and `tests/e2e/showcase.spec.ts`.

- [ ] Add Playwright assertions for an entering overlay, a closing overlay immediately unavailable to keyboard and pointer, focus returning correctly, and equivalent behavior under `reducedMotion: "reduce"`. Cover select, advanced filters, menu, date field and date picker inside a form, plus a confirmation dialog. Use animation state and visibility assertions with no fixed sleeps. Run `pnpm exec playwright test tests/e2e/showcase.spec.ts tests/e2e/children.spec.ts tests/e2e/navigation.spec.ts` for the new failing motion checks before styling.
- [ ] Share EYM motion timing and easing at 150–200 ms. Use opacity and a small positional offset for anchored popups. Animate dialog surfaces without overwriting their existing centering transforms, and animate select indicators, checkbox marks, row backgrounds and sort arrows without reflow. Apply the existing reduced-motion rule to all new styles. Use Radix `data-state` and exit presence for Radix overlays, and explicit open/closed state for the advanced filter and navigation panels. Remove closed or exiting content from interaction immediately, using inert state where it must remain painted through exit.
- [ ] For dialogs, keep the owning instance mounted while its controlled Radix root closes, then finish cleanup after Radix removes the content. A closing instance retains its current record for the visual exit while submission, dismissal and focus ownership end. Restore focus once to the trigger or existing fallback. Update the existing form and confirmation callers together, including import and showcase. Test that a canceled discard returns focus to the editor, that a save or delete closes once, and that rapid reopen does not let a stale close callback act on the new instance.
- [ ] Run `pnpm exec vitest run tests/component/dialogs.test.tsx tests/component/select-field.test.tsx tests/component/date-field.test.tsx` and repeat the focused Chromium checks. Confirm focus within nested pickers, existing required-field errors, and that reopening/list sorting does not produce animation-related input loss or source errors.

## Verify and hand back

- Review all ten acceptance criteria against the implemented diff and the exact allowed scope. From the Web directory run `pnpm verify`, which runs TypeScript, ESLint, production build, Vitest, Chromium acceptance, production showcase isolation, and generated-client checks. Run Prettier on touched frontend files. Exercise the list and editor at 375, 768, 1024 and 1440 CSS pixels with keyboard and pointer, including touch on narrow layout. Record spoken screen-reader coverage separately from automated roles and state checks.
- Produce `verification.md` with the outcome and per-criterion evidence, an exact SHA-256 snapshot of the paths below, and test output tied to that snapshot. Use `Verify-Workflow.ps1 PreviewSnapshot` for the test marker and `Verify-Workflow.ps1 CheckClosure frontend-interaction-refinements` for closure. The Web suite is the appropriate scoped test command for this frontend-only change. Existing approval and lock histories remain attached to their original artifacts.
- After a verified build, refresh the local production preview at `http://127.0.0.1:4173/children` if a testing build is requested. Use the dashboard root to exercise the lesson calendar. The `/design-system` route is available in the development server only.

## Risk and rollback

- Invalid date drafts and time zone conversion are the highest data-entry risks. Keep boundaries ISO date-only, test with two browser time zones, and assert invalid drafts cannot reuse an earlier valid value on submit.
- Sorting and selection can target stale rows after query changes. Use the existing query reset and stable IDs, test exact confirmation text, and keep the menu and overlays independent of row focus and input.
- The implementation includes `useChildrenController.ts` in the scope after browser verification exposed timing gaps in the existing debounced search. Cancel stale timers on browser history navigation and retain input typed into the next location before React renders it. Rerun the combined URL regression.
- Prefer localized changes to shared controls and run their existing consumers. Revert a slice together with its related tests if rollback is needed. Roll back the date integrations before the shared date controls, and roll back the shared motion after its consumers. Existing name sort URLs and backend date contracts continue to work on rollback. URLs for the newly added sort columns fall back to name ascending on the old version.

## Authorized source and test paths

```json workflow-scope
[
  "src/EYMManagement.Web/src/lib/date-only.ts",
  "src/EYMManagement.Web/src/components/ui/calendar-month-navigation.tsx",
  "src/EYMManagement.Web/src/components/ui/date-field.tsx",
  "src/EYMManagement.Web/src/components/ui/checkbox.tsx",
  "src/EYMManagement.Web/src/components/ui/select-field.tsx",
  "src/EYMManagement.Web/src/components/ui/dialog.tsx",
  "src/EYMManagement.Web/src/components/ui/alert-dialog.tsx",
  "src/EYMManagement.Web/src/components/dialogs/FormDialog.tsx",
  "src/EYMManagement.Web/src/components/dialogs/ConfirmationDialog.tsx",
  "src/EYMManagement.Web/src/components/navigation/WorkspaceHeader.tsx",
  "src/EYMManagement.Web/src/components/tables/DataTable.tsx",
  "src/EYMManagement.Web/src/components/tables/TableFilters.tsx",
  "src/EYMManagement.Web/src/features/children/ChildDateFilters.tsx",
  "src/EYMManagement.Web/src/features/children/ChildEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/children/ChildImportDialog.tsx",
  "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
  "src/EYMManagement.Web/src/features/children/childrenSchema.ts",
  "src/EYMManagement.Web/src/features/children/childrenTypes.ts",
  "src/EYMManagement.Web/src/features/children/childrenListQuery.ts",
  "src/EYMManagement.Web/src/features/children/childrenDemoService.ts",
  "src/EYMManagement.Web/src/features/children/useChildrenController.ts",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx",
  "src/EYMManagement.Web/src/data/mocks/dashboardFixtures.ts",
  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx",
  "src/EYMManagement.Web/src/styles/index.css",
  "src/EYMManagement.Web/src/styles/tokens.css",
  "src/EYMManagement.Web/tests/unit/date-only.test.ts",
  "src/EYMManagement.Web/tests/unit/children-list-query.test.ts",
  "src/EYMManagement.Web/tests/unit/children-demo-service.test.ts",
  "src/EYMManagement.Web/tests/component/date-field.test.tsx",
  "src/EYMManagement.Web/tests/component/children-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
  "src/EYMManagement.Web/tests/component/data-table.test.tsx",
  "src/EYMManagement.Web/tests/component/dialogs.test.tsx",
  "src/EYMManagement.Web/tests/e2e/children.spec.ts",
  "src/EYMManagement.Web/tests/e2e/dashboard.spec.ts",
  "src/EYMManagement.Web/tests/e2e/navigation.spec.ts",
  "src/EYMManagement.Web/tests/e2e/showcase.spec.ts"
]
```
