# Workspace layout and pagination refinements implementation plan

[Approved business spec](spec.business.en.md) · [Business approval](approval-business.json) · [Technical spec](spec.technical.en.md)

**Status** — Standard / Plan. The steps below define the ordered slices for Build and Verify.

**Goal** — Fit the shared EYMManagement workspace shell to the viewport height on desktop and tablet screens without outer page scrolling, introduce a shared breadcrumb above the Children panel with an in-panel `Thiếu nhi` title and no subtitle, and standardize the Children pagination bar with compact `32px` equal-height controls, a square page-jump input, and cumulative per-page record counts.

**Architecture** — Keep viewport-fitting shell policy in `WorkspaceLayout`, reusable navigation semantics in a new `Breadcrumb` component, compact select sizing in an explicit `SelectField` prop, and feature data/URL state inside `ChildrenWorkspace` and `DashboardWorkspace`. Use Radix `Popover.Portal` for inline utility menus (`Hiển thị cột`, `Khôi phục tiện ích`) so a viewport-locked shell never clips overlays.

**Stack** — React, TypeScript, Tailwind CSS v4, Radix UI, TanStack Table and Query, Lucide icons, Vitest, and Playwright.

## Starting point

- Working tree is on `frontend-foundation`, with the prior `custom-dropdown-list`, `frontend-interaction-refinements`, and fast pagination follow-up changes in place.
- Confirm business approval with `Verify-Workflow.ps1 CheckBusiness workspace-layout-and-pagination` and `CheckMode` using PowerShell 7 before editing.
- No active test lock covers `src/EYMManagement.Web` paths. Recheck before modifying tests.
- Run frontend commands from `src/EYMManagement.Web` using Node `22.22.2` and pnpm `10.32.1`.
- For each slice, add or update the smallest focused test first, verify the expected failure, implement the minimal change, and rerun the focused test command before moving to the next slice.

## 1. Add shared Breadcrumb and compact SelectField (`size="sm"`)

**Scope** — AC-01, AC-02 (shared controls), TC-01, TC-02. Create `src/components/navigation/Breadcrumb.tsx` and `tests/component/breadcrumb.test.tsx`. Modify `src/components/ui/select-field.tsx`, `tests/component/select-field.test.tsx`, `src/pages/DesignSystemPage.tsx`, and `tests/e2e/showcase.spec.ts`.

- [ ] Write component tests in `tests/component/breadcrumb.test.tsx` verifying `<nav aria-label="Đường dẫn">`, `<ol>` structure, clickable `<Link>` ancestors, plain non-interactive group segments, decorative chevron separators (`aria-hidden`), and `aria-current="page"` on the current item. Extend `tests/component/select-field.test.tsx` to cover `size="sm"` rendering and selection behavior. Run `pnpm exec vitest run tests/component/breadcrumb.test.tsx tests/component/select-field.test.tsx` and confirm the expected failures.
- [ ] Implement `Breadcrumb` in `src/components/navigation/Breadcrumb.tsx` accepting `items: readonly { label: string; to?: string }[]`. Render `Link` for items with `to` (except the last item), plain text for non-link group items, `ChevronRight` (`aria-hidden`) between items, and `aria-current="page"` on the final item using EYM muted/foreground tokens and compact `text-xs sm:text-sm` typography.
- [ ] Add `size?: "default" | "sm"` to `SelectField` in `src/components/ui/select-field.tsx`. Keep `"default"` at the existing `.field` height (`min-h-11` / 44px) and style `"sm"` with an explicit `h-8 min-h-8 gap-1 px-2 text-xs` trigger (`32px` visual height) and compact chevron icon (`size-3.5`) while preserving keyboard navigation, searchability, ARIA attributes, and popover motion.
- [ ] Add working `Breadcrumb` and compact `SelectField` examples to `src/pages/DesignSystemPage.tsx`, and extend `tests/e2e/showcase.spec.ts` to check them. Rerun the focused Vitest suites and `pnpm exec playwright test tests/e2e/showcase.spec.ts`.

## 2. Update Children header hierarchy and compact cumulative pagination

**Scope** — AC-01, AC-02, AC-03, TC-01, TC-02, TC-03. Modify `src/features/children/ChildrenWorkspace.tsx`, `tests/component/children-workspace.test.tsx`, and `tests/e2e/children.spec.ts`.

- [ ] Update `tests/component/children-workspace.test.tsx` and `tests/e2e/children.spec.ts` to assert:
  - Breadcrumb (`Tổng quan` › `Quản lý` › `Thiếu nhi`) sits above the panel, `Tổng quan` links to `/`, `<h1>Thiếu nhi</h1>` is inside `<section className="panel">`, and `Danh sách và thông tin thiếu nhi.` is absent.
  - All four framed pagination controls (`Số dòng` dropdown, `Trang trước`, page-jump input, `Trang sau`) measure the exact same `32px` visual height (`Math.abs(h - 32) <= 1`), and `Trang trước`, page-jump input, and `Trang sau` are `32px × 32px` squares (for 1–2 digit page totals), aligned on one row with zero overflow at `375`, `768`, `1024`, and `1440` CSS pixels, and shorter than the primary toolbar above.
  - Record count updates cumulatively per page (`25/100 Bản ghi` on page 1, `50/100 Bản ghi` on page 2, `100/100 Bản ghi` on page 4; `10/25`, `20/25`, `25/25` on filtered 25-row pages; `0/0 Bản ghi` on empty search), while Enter-to-jump and out-of-range restoration continue working.
  - Run `pnpm exec vitest run tests/component/children-workspace.test.tsx` and `pnpm exec playwright test tests/e2e/children.spec.ts -g "paginates"` to verify the expected failures.
- [ ] Update `src/features/children/ChildrenWorkspace.tsx`:
  - Render `<Breadcrumb items={[{ label: "Tổng quan", to: "/" }, { label: "Quản lý" }, { label: "Thiếu nhi" }]} />` above `<section className="panel">`.
  - Move `<h1 ref={title} tabIndex={-1} className="px-4 pt-3 text-xl font-bold sm:text-2xl">Thiếu nhi</h1>` inside the top of `<section className="panel">`, above the toolbar row, and remove the subtitle.
  - Refactor the pagination bar to use compact secondary styling (`py-1.5 text-xs`), `SelectField` with `size="sm"` (removing brittle `[&_button]` overrides), compact `32px × 32px` square prev/next icon buttons (visual box `size-8`, aligned cleanly without inflating row height), and a square `h-8` page-jump `<input>` (`w-8` for 1–2 digit totals, expanding cleanly only when `String(pages).length >= 3`).
  - Compute cumulative count as `const shownCount = list.data.totalCount === 0 ? 0 : Math.min(query.page * query.pageSize, list.data.totalCount);` and render `${shownCount}/${list.data.totalCount} Bản ghi`.
- [ ] Rerun `pnpm exec vitest run tests/component/children-workspace.test.tsx` and `pnpm exec playwright test tests/e2e/children.spec.ts`.

## 3. Fit WorkspaceLayout and Children table to non-mobile viewport height

**Scope** — AC-04, AC-06, AC-07, TC-04, TC-06. Modify `src/layouts/WorkspaceLayout.tsx`, `src/components/tables/DataTable.tsx`, `src/features/children/ChildrenWorkspace.tsx`, `src/pages/DesignSystemPage.tsx`, `tests/component/data-table.test.tsx`, and `tests/e2e/children.spec.ts`.

- [ ] Extend `tests/e2e/children.spec.ts` with viewport-fitting checks at `768×1024`, `1024×760`, and `1440×900` asserting `document.documentElement.scrollHeight <= window.innerHeight`, `document.documentElement.scrollWidth <= window.innerWidth`, internal table scroll with sticky header, unclipped `Hiển thị cột` / `Ngành` / `Số dòng` / `Bộ lọc nâng cao` overlays, and mobile outer scrolling at `375×730`. Run `pnpm exec playwright test tests/e2e/children.spec.ts` to confirm the new viewport assertions fail before layout changes.
- [ ] Update `src/layouts/WorkspaceLayout.tsx` so at `md:` (`>= 768px`) the outer shell uses `md:flex md:h-dvh md:flex-col md:overflow-hidden` with `WorkspaceHeader` as a `shrink-0` sticky sibling and `<main>` using `mx-auto w-full min-w-0 max-w-[1600px] px-4 py-3 md:flex md:min-h-0 md:flex-1 md:flex-col md:overflow-hidden lg:px-6 lg:py-4`. Preserve natural outer vertical scroll below `768px`.
- [ ] Update `src/components/tables/DataTable.tsx`:
  - Add an optional `fillHeight?: boolean` prop so its scroll container switches from fixed `max-h-[29rem]` on desktop/tablet to `max-h-[29rem] md:max-h-none md:min-h-0 md:flex-1` while keeping sticky `<thead>` and horizontal scrolling.
  - Render the `Hiển thị cột` menu through Radix `Popover.Portal` (with `eym-popup` motion and `collisionPadding={8}`) so `md:overflow-hidden` on `<main>` can never clip it.
- [ ] Update `src/features/children/ChildrenWorkspace.tsx` to use `flex flex-col gap-3 md:h-full md:min-h-0`, make `<section className="panel md:flex md:min-h-0 md:flex-1 md:flex-col">`, pass `fillHeight` to `DataTable`, and contain `AsyncState` inside a `md:flex md:min-h-0 md:flex-1 md:items-center md:justify-center md:overflow-auto` wrapper. Wrap `DesignSystemPage` root with `md:h-full md:overflow-y-auto md:pr-1`.
- [ ] Rerun `pnpm exec vitest run tests/component/data-table.test.tsx tests/component/children-workspace.test.tsx` and `pnpm exec playwright test tests/e2e/children.spec.ts tests/e2e/showcase.spec.ts`.

## 4. Fit Dashboard widgets to non-mobile viewport height and verify overlays

**Scope** — AC-05, AC-06, AC-07, TC-05, TC-06. Modify `src/components/widgets/WidgetFrame.tsx`, `src/components/widgets/WidgetGrid.tsx`, `src/features/dashboard/DashboardWorkspace.tsx`, `src/features/dashboard/DashboardWidgets.tsx`, `tests/e2e/dashboard.spec.ts`, and `tests/e2e/navigation.spec.ts`.

- [ ] Extend `tests/e2e/dashboard.spec.ts` to assert zero outer vertical or horizontal page scroll at `768×1024`, `1024×760`, and `1440×900`, visibility of all 4 KPI cards and 4 main widgets, unclipped `Khôi phục tiện ích` menu when widgets are hidden, and outer vertical scrolling at `375×730`. Run `pnpm exec playwright test tests/e2e/dashboard.spec.ts` to verify expected failures.
- [ ] Update `src/components/widgets/WidgetFrame.tsx` to `panel flex h-full min-h-0 flex-col p-3 lg:p-4` with a `shrink-0` header and `mt-1 min-h-0 flex-1 md:overflow-y-auto` body.
- [ ] Update `src/components/widgets/WidgetGrid.tsx` so `compact` renders 4 KPI cards in one row on non-mobile (`grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 shrink-0`) and the main grid (`fillHeight`) renders `grid-cols-1 gap-3 md:min-h-0 md:flex-1 md:grid-cols-2 md:auto-rows-fr` so visible widgets fill the remaining viewport height cleanly.
- [ ] Update `src/features/dashboard/DashboardWorkspace.tsx` (`flex flex-col gap-3 md:h-full md:min-h-0`, compact heading row, `Popover.Portal` for `Khôi phục tiện ích`, `fillHeight` on the main `WidgetGrid`) and tighten vertical spacing in `src/features/dashboard/DashboardWidgets.tsx` (compact `BarChart` height and list padding) so every widget stays readable at `760px`–`900px` heights.
- [ ] Rerun `pnpm exec vitest run tests/component/dashboard.test.tsx` and `pnpm exec playwright test tests/e2e/dashboard.spec.ts tests/e2e/navigation.spec.ts`.

## Verify and hand back

- Review all 7 acceptance criteria (`AC-01` through `AC-07`) against the diff and authorized scope.
- Run `pnpm verify` from `src/EYMManagement.Web` (TypeScript, ESLint, production build, Vitest, Chromium E2E, production showcase isolation, and generated client check) and format touched files with Prettier.
- Produce `docs/features/workspace-layout-and-pagination/verification.md` with per-criterion evidence, exact SHA-256 snapshot of all authorized paths, `PreviewSnapshot` digest marker inside `test-output.log`, and run `Verify-Workflow.ps1 CheckClosure workspace-layout-and-pagination`.
- Rebuild and refresh the local production preview on `http://127.0.0.1:4173` if requested or while the existing local preview is running.

## Risk and rollback

- **Overlay clipping inside `md:overflow-hidden`**: Mitigated by keeping `WorkspaceHeader` as a sibling outside `<main>` and rendering `Hiển thị cột` and `Khôi phục tiện ích` via Radix `Popover.Portal`.
- **Short desktop heights (`760px`) on Dashboard**: Mitigated by compact KPI/header spacing, 2×2 `auto-rows-fr` grid, and `md:overflow-y-auto` inside `WidgetFrame` bodies so no content is ever cut off.
- **Mobile horizontal overflow in pagination at `375px`**: Mitigated by keeping `32px` compact controls and verifying exact bounding boxes and `scrollWidth <= width` in Playwright at `375px`.
- **Rollback**: Each slice is localized to frontend presentation components and their tests; reverting `WorkspaceLayout`, `DataTable`, `WidgetGrid`/`WidgetFrame`, and `ChildrenWorkspace` restores prior behavior with zero backend or URL compatibility impact.

## Authorized source and test paths

```json workflow-scope
[
  "src/EYMManagement.Web/src/components/navigation/Breadcrumb.tsx",
  "src/EYMManagement.Web/src/components/ui/checkbox.tsx",
  "src/EYMManagement.Web/src/components/ui/select-field.tsx",
  "src/EYMManagement.Web/src/components/tables/DataTable.tsx",
  "src/EYMManagement.Web/src/components/widgets/WidgetFrame.tsx",
  "src/EYMManagement.Web/src/components/widgets/WidgetGrid.tsx",
  "src/EYMManagement.Web/src/layouts/WorkspaceLayout.tsx",
  "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx",
  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx",
  "src/EYMManagement.Web/tests/component/breadcrumb.test.tsx",
  "src/EYMManagement.Web/tests/component/select-field.test.tsx",
  "src/EYMManagement.Web/tests/component/children-workspace.test.tsx",
  "src/EYMManagement.Web/tests/component/data-table.test.tsx",
  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
  "src/EYMManagement.Web/tests/e2e/children.spec.ts",
  "src/EYMManagement.Web/tests/e2e/dashboard.spec.ts",
  "src/EYMManagement.Web/tests/e2e/navigation.spec.ts",
  "src/EYMManagement.Web/tests/e2e/showcase.spec.ts"
]
```
