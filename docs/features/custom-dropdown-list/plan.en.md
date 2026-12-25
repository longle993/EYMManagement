# Custom dropdown lists implementation plan

[Business spec](spec.business.en.md) · [Technical spec draft](spec.technical.en.md)

**Status** — Standard / Verify. The English business spec approval is recorded in [approval-business.json](approval-business.json). The frontend uses the installed Radix primitive and retains existing integration contracts. The Plan adds no architectural or public contract decision requiring independent Tech Lead approval. Execution results are recorded in [verification.md](verification.md).

**Goal** — Replace the four native select controls in the Children workspace and editor with a reusable EYM single-select. Enable option search in the two Ngành fields.

**Architecture** — A shared React control owns popup interactions. Children owns options, committed values, URL state and form validation. Use the installed Radix Popover for positioning and dismissal and share a listbox across both variants. Verify focus and Escape inside the editor before adopting the primitive in the live call sites.

**Stack** — React, TypeScript, Radix, React Hook Form, Zod, Vitest, Testing Library and Playwright. Use the existing EYM tokens and Lucide icons.

## Inputs and prerequisites

- Base the work on `frontend-foundation` at `8120155`. Recheck the branch and affected files on resume. The Graphify snapshot predates this frontend; use verified source paths for this draft.
- Record explicit approval of the exact English business candidate, then confirm the technical contract and any applicable Plan approval before Build. Verify affected test locks against the approved path list. Existing test lock records inspected for this draft did not reference `src/EYMManagement.Web`.
- Use Node 22.22.2 and pnpm 10.32.1 from the Web runbook. The planning shell reported Node 24.22.1 and no `pnpm` on PATH. Use a shell with the pinned toolchain, then run `pnpm install --frozen-lockfile`, `pnpm exec playwright install chromium` and the baseline `pnpm verify` from `src/EYMManagement.Web`. Record any baseline failures against the starting revision.

## Ordered tasks

### 1. Build the shared single-select and verify the dialog interaction

**Files** — `src/EYMManagement.Web/src/components/ui/select-field.tsx`, `src/EYMManagement.Web/tests/component/select-field.test.tsx`, `src/EYMManagement.Web/tests/e2e/children.spec.ts` for the browser-level dialog scenarios used in task 3.

**Criteria** — AC-01 through AC-04 and AC-07. TC-01, TC-02 and TC-05.

- [ ] Write component tests that open an accessible trigger, navigate and commit exactly one value, dismiss with Escape without changing it, and prevent disabled fields from opening. Add search cases for ` nghia `, mixed case, `đ`, no results, Enter with no matches and reopening. Verify the active option and selected option independently.
- [ ] Run the focused suite and confirm the tests fail for the missing control. `pnpm exec vitest run tests/component/select-field.test.tsx`.
- [ ] Implement `SelectField` as a controlled field with a trigger ref, input ID, options (`value`, `label`), committed `value`, `onValueChange`, placeholder, disabled state, explicit accessible labeling and error attributes, and an opt-in `searchable` prop. A `null` value denotes a placeholder. An explicitly provided option with `value: ""` can represent clearing a filter. Keep the display label distinct from the committed value.
- [ ] Render a non-modal popup with a single-select listbox. In searchable mode use a labeled combobox input inside the popup and keep DOM focus there while updating `aria-activedescendant`. In compact mode focus the listbox on open and use the same active-option management. Initialize to the committed option when visible, otherwise the first available option. Update the active option on search, clear it on an empty result and keep it scrolled into view. Fold case, combining marks and `đ` for search only, preserving the original options and order.
- [ ] Use Radix placement constraints with trigger width, available height, collision handling and scrollable options. Use EYM token classes for focus, surface, selection and disabled states. Keep popup buttons non-submitting. Distinguish selection or Escape, which return focus to the trigger, from Tab and outside dismissal, which preserve the user's intended destination. Exercise the popup in a `FormDialog` fixture during this slice. Verify it remains in the effective focus boundary, Escape dismisses the inner layer first, and the next Escape reaches the editor. Validate portal containment and focus behavior with Chromium in task 3 before treating the dialog integration as complete.
- [ ] Rerun the focused component suite and `pnpm typecheck`. Expect the tests and type checks to pass.

### 2. Integrate list filter, sort and page size

**Files** — `src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx`, `src/EYMManagement.Web/tests/e2e/children.spec.ts`.

**Criteria** — AC-01, AC-02, AC-05 and AC-07. TC-03 and TC-05.

- [ ] Update the existing page-size browser actions to open the trigger and choose an option by role and name. Add a browser scenario that starts with a non-default page and URL settings, exercises all three dropdowns, confirms the page resets to 1 while unrelated settings persist, and verifies the result order and selections after reload and browser history navigation. Include clearing Ngành and typing without committing a filter.
- [ ] Run `pnpm exec playwright test tests/e2e/children.spec.ts` and confirm the new selection actions fail against the native widgets.
- [ ] Bind Ngành to the current division and `changeQuery`, mapping the empty option to `null`. Bind Sắp xếp to the existing two sort values. Map the page-size choice back through the existing `pageSizes` values before updating the numeric parameter. Use searchable mode only for Ngành. Leave the URL codec and record search under the current controller.
- [ ] Run the list-focused Playwright cases again and expect passing navigation, filter, sort and pagination assertions.

### 3. Integrate the editor field and validate modal behavior

**Files** — `src/EYMManagement.Web/src/features/children/ChildEditorDialog.tsx`, `src/EYMManagement.Web/tests/component/children-workspace.test.tsx`, `src/EYMManagement.Web/tests/component/dashboard.test.tsx`, `src/EYMManagement.Web/tests/e2e/children.spec.ts`.

**Criteria** — AC-01 through AC-04, AC-06 and AC-07. TC-01, TC-04 and TC-05.

- [ ] Update create actions to click the Ngành trigger and pick the named option in both the Children and Dashboard tests. Add tests for required-error focus, a prefilled edit, one save with the chosen original division, disabled interaction during a pending save, and the existing discard prompt after an actual change. Test Enter, Escape and Tab with the popup open, including a pre-existing dirty edit, and assert the popup does not submit or request editor closure.
- [ ] Run `pnpm exec vitest run tests/component/children-workspace.test.tsx tests/component/dashboard.test.tsx` and the editor-focused Children browser cases. Confirm the new dropdown behavior fails before migration.
- [ ] Use React Hook Form `Controller` for Ngành and attach its ref to the actual trigger. Keep the existing `FormField` ID, error and description contract. Map `""` to the placeholder at the form boundary, and preserve the existing default values, Zod resolver, pending state and submit handler.
- [ ] In Playwright, open the field in the scrolling editor at 375, 768, 1024 and 1440 CSS pixels. Check viewport containment, popup scrolling, visible keyboard focus, dismissal and continued access to the editor footer. Exercise tap at a narrow width and try the open list near a viewport edge. If portal containment fails, fix popup ownership within the existing editor boundary and recheck both editor and list placement.
- [ ] Rerun both component tests and `pnpm exec playwright test tests/e2e/children.spec.ts`. Expect passing tests for the existing behavior and the new editor and responsive scenarios.

### 4. Add showcase and run verification

**Files** — `src/EYMManagement.Web/src/pages/DesignSystemPage.tsx`, `src/EYMManagement.Web/tests/e2e/showcase.spec.ts`.

**Criteria** — AC-08 and full regression verification. TC-06.

- [ ] Extend the showcase test to open both modes, select a value, drive a no-match state and inspect disabled, placeholder, selected and field-error examples. Run `pnpm exec playwright test tests/e2e/showcase.spec.ts` and confirm the new examples are absent before implementation.
- [ ] Add interactive examples using fictional options and local state. Retain the existing development-only route and production exclusion. Rerun the showcase test and expect a pass.
- [ ] Run `pnpm verify` from the Web root, then manually check visible focus, labels and spoken selected, active and no-result states on the list and in the editor. Record each AC result, command, exit code and snapshot digest in `verification.md`, then run `Verify-Workflow.ps1 CheckClosure custom-dropdown-list`. The Web suite covers this frontend change; the repository's default suite covers the backend.

## Risks and rollback

- **Dialog focus and clipping** — Prove actual browser behavior in the scrolling modal before merging. If viewport placement needs a wider change to shared dialog infrastructure, update and review the authorized path scope before editing it.
- **List and editor regressions** — Check URL round trips, clean versus dirty editor state and Dashboard count changes with user-facing assertions. Treat search text as transient.
- **Rollback** — Revert the frontend change and its associated tests together to restore native selects. No migration is required because existing list query keys and saved form values are retained.

## Proposed authorized source and test paths

```json workflow-scope
[
  "src/EYMManagement.Web/src/components/ui/select-field.tsx",
  "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
  "src/EYMManagement.Web/src/features/children/ChildEditorDialog.tsx",
  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx",
  "src/EYMManagement.Web/tests/component/select-field.test.tsx",
  "src/EYMManagement.Web/tests/component/children-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
  "src/EYMManagement.Web/tests/e2e/children.spec.ts",
  "src/EYMManagement.Web/tests/e2e/showcase.spec.ts"
]
```
