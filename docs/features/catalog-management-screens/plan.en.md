# Catechists, Academic Years, and Classrooms implementation plan

[Approved business spec](spec.business.en.md) · [Business approval](approval-business.json) · [Technical spec](spec.technical.en.md)

**Status** — Standard / Plan. The slices below define the ordered sequence for Build and Verify.

**Goal** — Deliver the **Giáo lý viên** (`/catechists`), **Năm học** (`/academic-years`), and **Lớp học** (`/classrooms`) frontend workspaces with full visual and interaction parity with **Thiếu nhi**, live cross-catalog integrity between Academic Years and Classrooms, and live Dashboard KPI projection for `Giáo lý viên` and `Lớp học`.

**Architecture** — Extract shared list pagination (`TablePagination`), birth-date range filtering (`BirthDateFilters`), Vietnamese normalization (`vietnamese.ts`), and URL list-state syncing (`useListUrlState`) into root layers, make Excel buttons optional on `TableActions`, and place each catalog in its own feature folder (`src/features/academic-years/`, `src/features/classrooms/`, `src/features/catechists/`) connected through `DemoDataContext` and `src/routes/index.tsx`.

**Stack** — React, TypeScript, Tailwind CSS v4, Radix UI, React Hook Form, Zod, TanStack Table & Query, Lucide icons, Vitest, and Playwright.

## Starting point

- Working tree is on `frontend-foundation`, following verified closure of `workspace-layout-and-pagination`.
- Business approval is recorded in `approval-business.json` (`085848BED43A9CA8833681C1DBF9DD4E9C4DF2DDC3E17303735F3A1117C3484C`).
- No active test lock covers `src/EYMManagement.Web`. Generated OpenAPI files remain untouched (`pnpm api:check` stays green).
- Run frontend commands from `src/EYMManagement.Web` using Node `22.22.2` and pnpm `10.32.1`.
- For each slice, add focused tests first, confirm expected failures, implement the minimal code, and rerun focused Vitest and Playwright commands before advancing.

## 1. Extract shared table pagination, filters, normalization, and optional Excel actions

**Scope** — AC-01, AC-06 (shared primitives), TC-01. Create `src/lib/vietnamese.ts`, `src/components/tables/TablePagination.tsx`, `src/components/tables/BirthDateFilters.tsx`, `src/hooks/useListUrlState.ts`, and `tests/component/table-pagination.test.tsx`. Modify `src/components/tables/DataTable.tsx`, `src/components/ui/select-field.tsx`, `src/features/children/ChildrenWorkspace.tsx`, `src/features/children/childrenDemoService.ts`, `src/features/children/useChildrenController.ts`, `src/pages/DesignSystemPage.tsx`, and `tests/e2e/showcase.spec.ts`.

- [ ] Add `tests/component/table-pagination.test.tsx` verifying single-row order (`Số dòng`, dropdown, `Trang trước`, `Trang [input]/[pages]`, `Trang sau`, `<shown>/<total> Bản ghi`), cumulative counts, Enter-to-jump, out-of-range reset, and disabled boundaries. Run `pnpm exec vitest run tests/component/table-pagination.test.tsx` and confirm expected failure.
- [ ] Create `src/lib/vietnamese.ts` exporting `normalizeVietnamese(value: string)` and `viCollator = new Intl.Collator("vi", { numeric: true })`.
- [ ] Create `src/components/tables/TablePagination.tsx` extracting the exact `32px` equal-height compact pagination bar (with `32×32` square page-jump input expanding for 3+ digits and cumulative record counts).
- [ ] Create `src/components/tables/BirthDateFilters.tsx` (generalized from `ChildDateFilters`) and `src/hooks/useListUrlState.ts` encapsulating URL query parsing/serialization, popstate-safe 300ms search debounce, page clamping, and row selection reset.
- [ ] Update `TableActions` in `src/components/tables/DataTable.tsx` so `onImport` and `onExport` are optional (rendering `Nhập Excel` / `Xuất Excel` only when provided).
- [ ] Adopt `TablePagination`, `BirthDateFilters`, `normalizeVietnamese`, and `useListUrlState` in `ChildrenWorkspace`, `childrenDemoService`, `useChildrenController`, and `SelectField`. Add a `TablePagination` example to `DesignSystemPage.tsx` and extend `tests/e2e/showcase.spec.ts`.
- [ ] Run `pnpm exec vitest run tests/component/table-pagination.test.tsx tests/component/children-workspace.test.tsx tests/component/data-table.test.tsx tests/component/select-field.test.tsx` and `pnpm exec playwright test tests/e2e/children.spec.ts tests/e2e/showcase.spec.ts`.

## 2. Build Academic Years workspace (`/academic-years`)

**Scope** — AC-01, AC-03, AC-04, AC-06, TC-02, TC-04, TC-06. Create `src/data/mocks/seedAcademicYears.ts`, `src/features/academic-years/{academicYearsTypes.ts,academicYearsSchema.ts,academicYearsListQuery.ts,academicYearsQueryKeys.ts,academicYearsDemoService.ts,useAcademicYearsController.ts,AcademicYearEditorDialog.tsx,AcademicYearsWorkspace.tsx,index.ts}`, `src/pages/AcademicYearsPage.tsx`, `tests/unit/academic-years-demo-service.test.ts`, `tests/component/academic-years-workspace.test.tsx`, and `tests/e2e/academic-years.spec.ts`. Modify `src/context/DemoDataContext.tsx`, `src/routes/index.tsx`, and `tests/fixtures/render.tsx`.

- [ ] Write unit tests in `tests/unit/academic-years-demo-service.test.ts` covering:
  - Case-insensitive trimmed duplicate name rejection (`2026–2027` vs ` 2026–2027 `).
  - Reversed date rejection (`endDate < startDate`) and valid 1-day or next-day adjacent ranges.
  - Overlap rejection across partial overlap, shared start/end boundary, identical range, and full containment in either direction (while allowing self-update without self-conflict).
  - Deletion refusal when linked classroom count > 0 and successful deletion when classroom count === 0.
  - Accent-insensitive search, sorting (`name`, `startDate`, `endDate`, default `start-date-desc`), and paging.
- [ ] Run `pnpm exec vitest run tests/unit/academic-years-demo-service.test.ts` to confirm expected failure.
- [ ] Create deterministic `seedAcademicYears.ts` (5 non-overlapping years including 2024–2025, 2025–2026, 2026–2027, 2027–2028, and an empty year `2028–2029` with zero classrooms).
- [ ] Implement `src/features/academic-years/` with `DateField` for `Ngày bắt đầu` and `Ngày kết thúc`, inline duplicate-name and overlap validation, `Breadcrumb` (`Tổng quan › Danh mục › Năm học`), in-panel `<h1>Năm học</h1>` without subtitle, `TableActions` without Excel buttons, `TablePagination`, `DataTable` (`fillHeight`, `rowClickSelection`, sortable headers, `Số lớp học` column), and protected-delete error feedback in `ConfirmationDialog`.
- [ ] Wire `academicYears` into `DemoDataContext` (accepting a `getClassroomCount(yearId)` dependency), register `/academic-years` under the `Danh mục` navigation group in `src/routes/index.tsx`, and add `tests/component/academic-years-workspace.test.tsx` + `tests/e2e/academic-years.spec.ts` (including viewport-fit checks at `768`, `1024`, `1440` and mobile outer scroll at `375`).
- [ ] Run `pnpm exec vitest run tests/unit/academic-years-demo-service.test.ts tests/component/academic-years-workspace.test.tsx` and `pnpm exec playwright test tests/e2e/academic-years.spec.ts`.

## 3. Build Classrooms workspace (`/classrooms`) and connect Academic Years integrity

**Scope** — AC-01, AC-04, AC-05, AC-06, AC-07, TC-02, TC-05, TC-06. Create `src/data/mocks/seedClassrooms.ts`, `src/features/classrooms/{classroomsTypes.ts,classroomsSchema.ts,classroomsListQuery.ts,classroomsQueryKeys.ts,classroomsDemoService.ts,useClassroomsController.ts,ClassroomEditorDialog.tsx,ClassroomImportDialog.tsx,ClassroomsWorkspace.tsx,index.ts}`, `src/pages/ClassroomsPage.tsx`, `tests/unit/classrooms-demo-service.test.ts`, `tests/component/classrooms-workspace.test.tsx`, and `tests/e2e/classrooms.spec.ts`. Modify `src/context/DemoDataContext.tsx`, `src/routes/index.tsx`, and `tests/fixtures/render.tsx`.

- [ ] Write unit tests in `tests/unit/classrooms-demo-service.test.ts` covering:
  - Per-year normalized (`trim` + case-insensitive) unique `classCode` rejection within the same year (`AN-01` vs ` an-01 `) and allowing the same code in another year.
  - Allowing shared classroom names within the same year.
  - Immutable `academicYearId` and `classCode` on update (rejecting mutation attempts while updating `name` and `division`).
  - Dynamic academic year name resolution, filtering by `academicYearId` and `division`, accent-insensitive search on `classCode` + `name`, header sorting (`code-asc` default), paging, and simulated import.
- [ ] Run `pnpm exec vitest run tests/unit/classrooms-demo-service.test.ts` to confirm expected failure.
- [ ] Create `seedClassrooms.ts` (32 deterministic classrooms across seeded academic years `2024–2025` through `2027–2028` and all 4 divisions, leaving `2028–2029` empty so both protected and allowed year deletion work out of the box).
- [ ] Implement `src/features/classrooms/` with `Breadcrumb` (`Tổng quan › Danh mục › Lớp học`), in-panel `<h1>Lớp học</h1>`, `TableActions` with simulated `Nhập Excel` and `Xuất Excel`, `TableFilters` with search + searchable `Năm học` filter + searchable `Ngành` filter, `TablePagination`, `DataTable` (`fillHeight`, `rowClickSelection`, sortable `Mã lớp`, `Tên lớp`, `Năm học`, `Ngành`), `ClassroomEditorDialog` (disabling `Năm học` and `Mã lớp` when editing), and `ClassroomImportDialog`.
- [ ] Connect `classrooms` and `academicYears` inside `DemoDataContext` so `AcademicYears` reads live classroom counts for `Số lớp học` and deletion guards, and cross-invalidate `academicYears` + `classrooms` + Dashboard summary query keys on mutations. Register `/classrooms` under `Danh mục` in `src/routes/index.tsx`.
- [ ] Add `tests/component/classrooms-workspace.test.tsx` and `tests/e2e/classrooms.spec.ts` covering CRUD, year/division filters, immutable edit fields, year rename propagation, year-deletion unblocking after deleting classrooms, Excel simulation, and viewport-fit geometry at `375`, `768`, `1024`, `1440`.
- [ ] Run `pnpm exec vitest run tests/unit/classrooms-demo-service.test.ts tests/component/classrooms-workspace.test.tsx` and `pnpm exec playwright test tests/e2e/classrooms.spec.ts tests/e2e/academic-years.spec.ts`.

## 4. Build Catechists workspace (`/catechists`)

**Scope** — AC-01, AC-02, AC-06, AC-07, TC-02, TC-03, TC-06. Create `src/data/mocks/seedCatechists.ts`, `src/features/catechists/{catechistsTypes.ts,catechistsSchema.ts,catechistsListQuery.ts,catechistsQueryKeys.ts,catechistsDemoService.ts,useCatechistsController.ts,CatechistEditorDialog.tsx,CatechistImportDialog.tsx,CatechistsWorkspace.tsx,index.ts}`, `src/pages/CatechistsPage.tsx`, `tests/unit/catechists-demo-service.test.ts`, `tests/component/catechists-workspace.test.tsx`, and `tests/e2e/catechists.spec.ts`. Modify `src/context/DemoDataContext.tsx`, `src/routes/index.tsx`, and `tests/fixtures/render.tsx`.

- [ ] Write unit tests in `tests/unit/catechists-demo-service.test.ts` covering:
  - Optional `saintName` (blank treated as absent, sorts last in both directions), required `surnameAndMiddleName` (surname alone accepted), required `givenName`, required `dateOfBirth <= today` (future dates rejected, duplicate names/birth dates allowed).
  - Accent-insensitive search across `saintName`, `surnameAndMiddleName`, and `givenName`; `bornFrom`/`bornTo` range filtering; sorting (`given-name-asc` default, `saint-name`, `surname`, `birth-date`); paging; CRUD and simulated import.
- [ ] Run `pnpm exec vitest run tests/unit/catechists-demo-service.test.ts` to confirm expected failure.
- [ ] Create `seedCatechists.ts` (32 deterministic fictional catechists with a mix of saint names and blank saint names, spanning multiple pages at default page size 25).
- [ ] Implement `src/features/catechists/` with `Breadcrumb` (`Tổng quan › Quản lý › Giáo lý viên`), in-panel `<h1>Giáo lý viên</h1>`, `TableActions` with simulated `Nhập Excel` and `Xuất Excel`, `TableFilters` with search + `Bộ lọc nâng cao` (`BirthDateFilters`), `TablePagination`, `DataTable` (`fillHeight`, `rowClickSelection`, sortable `Tên thánh`, `Họ và tên đệm`, `Tên`, `Ngày sinh`), `CatechistEditorDialog` (no parent phone field, `DateField` rejecting future dates), and `CatechistImportDialog`.
- [ ] Wire `catechists` into `DemoDataContext`, register `/catechists` under `Quản lý` in `src/routes/index.tsx`, and add `tests/component/catechists-workspace.test.tsx` + `tests/e2e/catechists.spec.ts` (covering full workflow, future-date rejection, URL restore, Excel simulation, and viewport-fit geometry at `375`, `768`, `1024`, `1440`).
- [ ] Run `pnpm exec vitest run tests/unit/catechists-demo-service.test.ts tests/component/catechists-workspace.test.tsx` and `pnpm exec playwright test tests/e2e/catechists.spec.ts`.

## 5. Connect Dashboard KPI projection and verify multi-group navigation

**Scope** — AC-01, AC-07, TC-02, TC-06. Modify `src/features/dashboard/DashboardWorkspace.tsx`, `tests/component/dashboard.test.tsx`, `tests/e2e/dashboard.spec.ts`, and `tests/e2e/navigation.spec.ts`.

- [ ] Update `DashboardWorkspace.tsx` so the `Giáo lý viên` KPI card queries `useDemoCatechists().snapshot()` via `catechistSummaryKey` and the `Lớp học` KPI card queries `useDemoClassrooms().snapshot()` via `classroomSummaryKey` (keeping `Bài học tuần này` on `dashboardTotals.weeklyLessons`).
- [ ] Extend `tests/component/dashboard.test.tsx` and `tests/e2e/dashboard.spec.ts` to verify live KPI updates after creating/deleting catechists and classrooms across route navigation and reset on reload.
- [ ] Extend `tests/e2e/navigation.spec.ts` to verify both desktop groups (`Danh mục` and `Quản lý`) with hover switching and mobile drawer links to `/catechists`, `/academic-years`, and `/classrooms`.
- [ ] Run `pnpm exec vitest run tests/component/dashboard.test.tsx` and `pnpm exec playwright test tests/e2e/dashboard.spec.ts tests/e2e/navigation.spec.ts`.

## 6. Format, full `pnpm verify`, closure evidence, and preview refresh

- [ ] Run Prettier on all created/modified files under `src/EYMManagement.Web`.
- [ ] Review all 7 acceptance criteria (`AC-01`–`AC-07`) against the diff and `workflow-scope`.
- [ ] Record the pre-run snapshot digest via `Verify-Workflow.ps1 PreviewSnapshot`, run `pnpm verify` (TypeScript, ESLint, Vite production build, all Vitest suites, all Playwright dev & production Chromium suites, and `pnpm api:check`), save output to `docs/features/catalog-management-screens/test-output.log`, write `verification.md`, update `workflow.json` to `phase: "verify", status: "pass"`, and run `Verify-Workflow.ps1 CheckClosure catalog-management-screens`.
- [ ] Restart the local production preview on `http://127.0.0.1:4173` and optionally refresh Graphify when requested.

## Risk and rollback

- **Academic Year overlap logic**: Inclusive date comparison (`a.startDate <= b.endDate && b.startDate <= a.endDate` excluding `a.id === editingId`) eliminates edge-case bugs with shared endpoints and containment; unit tests verify all 6 interval topologies.
- **Cross-feature cache staleness**: Mutations in `academicYears`, `classrooms`, and `catechists` invalidate both their own list/summary keys and dependent summary/list keys so `Số lớp học`, year labels on `/classrooms`, and Dashboard KPIs never show stale data.
- **Mobile pagination & toolbar fit**: All three new screens reuse the single verified `TablePagination` component, guaranteeing identical `32px` heights, `32×32` square inputs, and zero overflow at `375px`.
- **Rollback**: Each new feature lives in an isolated directory under `src/features/` and `src/pages/`; reverting route entries and `DemoDataContext` additions restores the prior single-catalog frontend cleanly without affecting backend or OpenAPI contracts.

## Authorized source and test paths

```json workflow-scope
[
  "src/EYMManagement.Web/src/lib/vietnamese.ts",
  "src/EYMManagement.Web/src/hooks/useListUrlState.ts",
  "src/EYMManagement.Web/src/components/tables/TablePagination.tsx",
  "src/EYMManagement.Web/src/components/tables/BirthDateFilters.tsx",
  "src/EYMManagement.Web/src/components/tables/DataTable.tsx",
  "src/EYMManagement.Web/src/components/ui/select-field.tsx",
  "src/EYMManagement.Web/src/context/DemoDataContext.tsx",
  "src/EYMManagement.Web/src/routes/index.tsx",
  "src/EYMManagement.Web/src/data/mocks/seedAcademicYears.ts",
  "src/EYMManagement.Web/src/data/mocks/seedClassrooms.ts",
  "src/EYMManagement.Web/src/data/mocks/seedCatechists.ts",
  "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
  "src/EYMManagement.Web/src/features/children/childrenDemoService.ts",
  "src/EYMManagement.Web/src/features/children/useChildrenController.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsTypes.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsSchema.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsListQuery.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsQueryKeys.ts",
  "src/EYMManagement.Web/src/features/academic-years/academicYearsDemoService.ts",
  "src/EYMManagement.Web/src/features/academic-years/useAcademicYearsController.ts",
  "src/EYMManagement.Web/src/features/academic-years/AcademicYearEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/academic-years/index.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsTypes.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsSchema.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsListQuery.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsQueryKeys.ts",
  "src/EYMManagement.Web/src/features/classrooms/classroomsDemoService.ts",
  "src/EYMManagement.Web/src/features/classrooms/useClassroomsController.ts",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomImportDialog.tsx",
  "src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/classrooms/index.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsTypes.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsSchema.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsListQuery.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsQueryKeys.ts",
  "src/EYMManagement.Web/src/features/catechists/catechistsDemoService.ts",
  "src/EYMManagement.Web/src/features/catechists/useCatechistsController.ts",
  "src/EYMManagement.Web/src/features/catechists/CatechistEditorDialog.tsx",
  "src/EYMManagement.Web/src/features/catechists/CatechistImportDialog.tsx",
  "src/EYMManagement.Web/src/features/catechists/CatechistsWorkspace.tsx",
  "src/EYMManagement.Web/src/features/catechists/index.ts",
  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
  "src/EYMManagement.Web/src/pages/AcademicYearsPage.tsx",
  "src/EYMManagement.Web/src/pages/ClassroomsPage.tsx",
  "src/EYMManagement.Web/src/pages/CatechistsPage.tsx",
  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx",
  "src/EYMManagement.Web/tests/fixtures/render.tsx",
  "src/EYMManagement.Web/tests/component/table-pagination.test.tsx",
  "src/EYMManagement.Web/tests/unit/academic-years-demo-service.test.ts",
  "src/EYMManagement.Web/tests/component/academic-years-workspace.test.tsx",
  "src/EYMManagement.Web/tests/e2e/academic-years.spec.ts",
  "src/EYMManagement.Web/tests/unit/classrooms-demo-service.test.ts",
  "src/EYMManagement.Web/tests/component/classrooms-workspace.test.tsx",
  "src/EYMManagement.Web/tests/e2e/classrooms.spec.ts",
  "src/EYMManagement.Web/tests/unit/catechists-demo-service.test.ts",
  "src/EYMManagement.Web/tests/component/catechists-workspace.test.tsx",
  "src/EYMManagement.Web/tests/e2e/catechists.spec.ts",
  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
  "src/EYMManagement.Web/tests/e2e/dashboard.spec.ts",
  "src/EYMManagement.Web/tests/e2e/navigation.spec.ts",
  "src/EYMManagement.Web/tests/e2e/showcase.spec.ts"
]
```
