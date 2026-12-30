# Workspace visual refresh implementation plan

The [approved business spec](spec.business.en.md) defines AC-01 through AC-10. The [approval record](approval-business.json) identifies the exact candidate. Apply the changes in the existing React components and use the current Lucide, Radix UI, TanStack Table and Recharts dependencies.

## Component decisions

- Add `icon: LucideIcon` to the existing route item and group metadata. The router assigns the icons and `WorkspaceHeader` renders them with decorative semantics. Keep one menu tree and let the header switch presentation before labels and account controls collide. Update the hover media query together with the desktop layout breakpoint if they move.
- Extract the current Radix column chooser into a controlled `ColumnVisibilityControl({ columns, onVisibilityChange })`. Each entry provides its ID, label and effective visibility. Existing tables retain the in-table default strip. Classrooms supplies its existing controlled state and current optional column definitions, keeps the active sort visible, and resets to ascending Mã lớp when hiding the active optional sort. Render the chooser once, in the header, when the list has reliable populated data. CSS grid areas move it between the pager and heading positions. Keep the pager mounted independently of the grid and its async state.
- Use the existing small action button frame in Classrooms and apply the 36 px field frame only to the classroom toolbar. Use real, nonoverlapping 44 px targets with inset visual frames. In the shared pager, size the visible arrows and page input separately from their targets. Preserve label order and use tighter gaps and flexible count text to fit narrow viewports. Preserve controlled pagination, query parameters and popover anchors.
- Keep the four accent pairs in `tokens.css` and apply them to the existing metric tiles and labeled dashboard marks. Keep the existing widget IDs, hide and restore handlers, and viewport scroll owners. Replace dashboard-wide pending/error short circuits with feedback in the affected eligible widget. Use existing per-query dependencies and preserve the live classroom count suppression while authorization or academic-year scope is uncertain. Keep chart text equivalents and retain the current calendar interactions.
- Restyle the existing login card and recovery panels in `LoginPage`. Keep the submit handler, validation, focus, password clearing and admission behavior. Extend the loading branch of `AsyncState` with an optional `presentation: "region" | "blocking"`, defaulting to region. Use the blocking presentation for initial hydration and keep subsequent route admission waits in flow. Mount feedback from the existing pending states. Announce immediately and delay only the blocking animation by 200 ms. Prefer CSS for the delayed reveal. If a timer is needed, clear it on unmount and key the pending presentation to the active route. Disable motion in reduced-motion mode. Keep recovery errors and background-refresh feedback local.

Two independent design candidates converged on a single controlled chooser with stable pager ownership. The independent comparison favored the first candidate for state preservation and the second for physical hit areas and scoped loading. The combined design keeps the chooser interface independent of TanStack and keeps the login and dashboard state owners in place. Existing component contracts suffice for this presentation change.

## Build sequence

| Step | Change and owner | Criteria | Verify before proceeding |
|---|---|---|---|
| 0 | Capture the current classroom baseline and confirm QA coverage for the shared test roots. Use a controlled fixture with exactly the four actions and both filters in the approved desktop scenario, plus 25 one-line rows. | AC-02, AC-05, AC-09, AC-10 | Record the viewport, zoom, loaded font, fixture, permissions, panel-to-header height and fully visible row count. Check each affected lock before opening a protected test path. |
| 1 | Add menu icon metadata in `routes/index.tsx` and render it in `WorkspaceHeader`. | AC-01, AC-09, AC-10 | Run existing navigation and access-permissions tests. Check full and restricted menu groups and keyboard disclosure at all approved widths. |
| 2 | Update `DataTable` and `TablePagination`, add the reusable chooser, and compact the header in `ClassroomsWorkspace`. Extend existing field and filter styling only as needed. | AC-02–AC-05, AC-09, AC-10 | Run classroom, children, DataTable and pager regressions. Compare the 1440 × 900 measurements. Check 0 and 63 records, three-digit page totals, typed jump, back/forward, action availability and actual hit targets. |
| 3 | Apply accent tokens and update `DashboardWorkspace`, `DashboardWidgets`, `WidgetFrame` and `WidgetGrid`. | AC-06, AC-08–AC-10 | Run dashboard component and browser tests. Delay or fail one widget request, exercise hide/restore and permission changes, and confirm data and focus stay correct. |
| 4 | Style `LoginPage`. Update `AsyncState`, the hydration fallback and the existing admission display. Show the changed shared patterns on `DesignSystemPage`. | AC-07–AC-10 | Run login and access regressions. Check slow and fast hydration, error, cancellation, repeated Enter, background refresh, and reduced motion. |
| 5 | Verify the combined diff against the approved spec and capture final evidence. | AC-01–AC-10 | Run the relevant web suite and quality commands. Record screenshots and measurements at all four approved viewport sizes, command exit codes and the tested revision or file snapshot. Have an independent reviewer inspect the changed code, permissions, focus, overflow and diff scope. Run `CheckClosure` during Verify. |

## Test scope and lock handling

From the repository root use `pnpm --dir src/EYMManagement.Web typecheck`, `pnpm --dir src/EYMManagement.Web lint`, `pnpm --dir src/EYMManagement.Web build` and `pnpm --dir src/EYMManagement.Web test:acceptance`. Use the existing Vitest component cases and the Playwright navigation, classroom, children, dashboard and access suites for quick checks between slices. Run `pnpm --dir src/EYMManagement.Web test:production` for the development-only showcase regression. These commands exercise the affected web contracts. The default API suite covers a different scope. Any applicable locked test command remains part of verification.

The legacy Thiếu nhi browser assertion measures the entire button and input bounding boxes at 32 px. The approved target is a 32 px visible pager frame with a 44 px minimum interaction area. QA must approve an updated check that measures both and verifies separation. Existing locks for `frontend-operations-followup`, `catechist-qr-attendance` and `web-login-and-access` cover the shared web test root. At planning, `CheckTestLock` passed for the first and reported changed locked scope/content for the latter two. Preserve the records and submit the affected test paths and findings to the owning QA gate before edits. Adding coverage inside that root also changes its fingerprint. Record fresh QA evidence and replacement approvals when applicable, and retain prior behavior assertions for pagination.

The baseline checkout already has unrelated edits, including a deleted children component and modified generated clients. Attribute baseline failures before feature edits, use a clean or agreed candidate snapshot for comparison, and preserve those edits. Roll back by reverting the feature's presentation slices. There is no persistent data migration.

## Authorized path list

```json workflow-scope
[
  "src/EYMManagement.Web/src/routes/index.tsx",
  "src/EYMManagement.Web/src/components/navigation/WorkspaceHeader.tsx",
  "src/EYMManagement.Web/src/components/tables/ColumnVisibilityControl.tsx",
  "src/EYMManagement.Web/src/components/tables/DataTable.tsx",
  "src/EYMManagement.Web/src/components/tables/TableFilters.tsx",
  "src/EYMManagement.Web/src/components/tables/TablePagination.tsx",
  "src/EYMManagement.Web/src/components/ui/select-field.tsx",
  "src/EYMManagement.Web/src/components/feedback/AsyncState.tsx",
  "src/EYMManagement.Web/src/components/widgets/WidgetFrame.tsx",
  "src/EYMManagement.Web/src/components/widgets/WidgetGrid.tsx",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx",
  "src/EYMManagement.Web/src/features/access/LoginPage.tsx",
  "src/EYMManagement.Web/src/features/access/AccessBoundary.tsx",
  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx",
  "src/EYMManagement.Web/src/styles/index.css",
  "src/EYMManagement.Web/src/styles/tokens.css",
  "src/EYMManagement.Web/tests/e2e/children.spec.ts",
  "src/EYMManagement.Web/tests/e2e/workspace-visual-refresh.spec.ts"
]
```

The two test entries are proposed paths subject to the QA requirement above. Before any write outside this list, update the plan and reassess the applicable locks.
