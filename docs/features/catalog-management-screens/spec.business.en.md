# Business spec — Catechists, Academic Years, and Classrooms workspaces

## Outcome and scope

Administrators and catechists need dedicated management screens for **Giáo lý viên** (Catechists), **Năm học** (Academic Years), and **Lớp học** (Classrooms) that match the visual style, viewport-fitted layout, breadcrumb navigation, compact pagination, sorting, selection, and dialog workflows established on the **Thiếu nhi** screen.

This release adds three client-side workspaces backed by deterministic in-memory demo data (surviving route navigation and resetting on full page reload, just like **Thiếu nhi**) and connects the **Tổng quan** (Dashboard) KPI cards for `Giáo lý viên` and `Lớp học` to those shared demo stores. It includes no backend API changes, authentication or live permission enforcement, real `.xlsx` file parsing, separate `Ngành` CRUD screen, catechist-to-classroom staffing assignments, or child enrollment workflows. EYM's palette, Vietnamese typography, tokens, icons, and approved interaction patterns govern all three screens.

## Navigation, layout, and shared interaction parity

- Expose the three new screens in the horizontal desktop header and mobile drawer using the approved Vietnamese navigation taxonomy:
  - **Tổng quan** (`/`)
  - **Danh mục**: `Năm học` (`/academic-years`), `Lớp học` (`/classrooms`)
  - **Quản lý**: `Thiếu nhi` (`/children`), `Giáo lý viên` (`/catechists`)
- Render a semantic breadcrumb (`Đường dẫn`) above the panel on each screen:
  - `/catechists`: `Tổng quan` (link to `/`) › `Quản lý` › `Giáo lý viên`
  - `/academic-years`: `Tổng quan` (link to `/`) › `Danh mục` › `Năm học`
  - `/classrooms`: `Tổng quan` (link to `/`) › `Danh mục` › `Lớp học`
- Place the screen's `<h1>` title inside the top of `<section className="panel">` with no subtitle, matching `Thiếu nhi`.
- Apply the exact same viewport-fitted shell across all three screens: zero outer vertical or horizontal page scrolling on non-mobile viewports (`>= 768px`, tested at `768`, `1024`, and `1440` CSS pixels) with internal table scrolling beneath sticky headers; natural outer vertical scrolling permitted only on mobile (`< 768px`, tested at `375px`) with zero horizontal page overflow.
- Use the same single-row desktop toolbar (`1024px` and `1440px`, wrapping cleanly on narrower screens), compact `32px` equal-height pagination strip (`Số dòng → dropdown → ‹ → Trang [32×32 input]/[pages] → › → <cumulative>/<total> Bản ghi`), `10/25/50/100` page sizes (default `25`), header sorting, row-click + checkbox selection (with mixed select-all state), toolbar-only `Sửa`/`Xóa` enabled only when exactly one row is selected, `Hiển thị cột` popover, URL state restoration, loading/empty/error states, unsaved-change discard warnings, duplicate-submit guards, and Vietnamese toasts.
- Format every complete date strictly as `dd/MM/yyyy` (with `DateField` direct month/year navigation) regardless of browser locale or time zone.

## Giáo lý viên (`/catechists`)

- **Business fields**:
  - `Tên thánh` (optional, trimmed, max 60 characters; blank is treated as absent and displays `—` in the table).
  - `Họ và tên đệm` (required, trimmed, max 80 characters; a surname alone without a middle name is valid).
  - `Tên` (required, trimmed, max 40 characters).
  - `Ngày sinh` (required, valid calendar date in `dd/MM/yyyy`, must be today or earlier; future dates are rejected).
  - No parent phone field. Different catechists may share identical names and birth dates.
- **Columns & sorting**: Checkbox, `Tên thánh` (hideable), `Họ và tên đệm` (required visible), `Tên` (required visible), `Ngày sinh` (hideable). All four data columns are sortable by clicking their headers; default sort is `Tên` ascending (with `Họ và tên đệm` and stable ID as tie-breakers). Blank `Tên thánh` values always sort last in both directions.
- **Toolbar, filters & URL**:
  - Actions: `Thêm mới`, `Sửa`, `Xóa`, `Nhập Excel`, `Xuất Excel`, and selected count.
  - Filters: debounced accent-insensitive search (`Tìm kiếm giáo lý viên`) matching across `Tên thánh`, `Họ và tên đệm`, and `Tên`; `Bộ lọc nâng cao` with `Sinh từ ngày` and `Sinh đến ngày` (`DateField` range validation matching `Thiếu nhi`).
  - URL restores `q`, `bornFrom`, `bornTo`, `sort`, `page`, and `pageSize`.
- **Operations**:
  - Create and edit open a modal `FormDialog` with inline Vietnamese validation, saving to in-memory state with a Vietnamese success toast (`Thêm giáo lý viên thành công.` / `Cập nhật giáo lý viên thành công.`).
  - Delete opens a `ConfirmationDialog` naming the catechist; confirming removes the record and shows `Xóa giáo lý viên thành công.`.
  - Simulated `Nhập Excel` previews fictional catechist rows after file selection and adds them on confirmation; simulated `Xuất Excel` reports `Mô phỏng xuất Excel cho <N> giáo lý viên.` without file or API transfer.
- **Seed & Dashboard**: Start with at least 30 deterministic fictional catechists (spanning multiple pages at the default page size of 25). The Dashboard `Giáo lý viên` KPI card reflects the live count from this demo store.

## Năm học (`/academic-years`)

- **Business fields**:
  - `Tên năm học` (required, trimmed, max 100 characters; must be unique across all academic years after trimming surrounding spaces and ignoring letter case).
  - `Ngày bắt đầu` (required, valid calendar date in `dd/MM/yyyy`).
  - `Ngày kết thúc` (required, valid calendar date in `dd/MM/yyyy`; must be on or after `Ngày bắt đầu` — a one-day range is allowed).
  - **No date-range overlap**: creating or updating an academic year must not share any calendar date with another academic year, including partial overlap, a shared boundary date, identical ranges, or full containment in either direction. A year starting the day immediately after another year ends is valid.
- **Columns & sorting**: Checkbox, `Tên năm học` (required visible), `Ngày bắt đầu` (hideable), `Ngày kết thúc` (hideable), `Số lớp học` (hideable, live count of classrooms assigned to that academic year). Sortable headers: `Tên năm học`, `Ngày bắt đầu`, `Ngày kết thúc`; default sort is `Ngày bắt đầu` descending (newest year first).
- **Toolbar, filters & URL**:
  - Actions: `Thêm mới`, `Sửa`, `Xóa`, and selected count. Omit `Nhập Excel` and `Xuất Excel` because academic years have no Excel import/export workflow.
  - Filters: debounced accent-insensitive search (`Tìm kiếm năm học`) matching `Tên năm học`.
  - URL restores `q`, `sort`, `page`, and `pageSize`.
- **Operations**:
  - Create and edit validate required fields, case-insensitive trimmed uniqueness (`Tên năm học đã tồn tại.`), date order (`Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.`), and date-range non-overlap (`Khoảng thời gian trùng với năm học khác.`).
  - Renaming an academic year immediately updates the year name shown on linked rows in **Lớp học**.
  - **Deletion guard**: deleting an academic year that still has one or more classrooms is refused inside the confirmation dialog with a clear Vietnamese message (`Không thể xóa năm học đang có lớp học.`), leaving the year and all classrooms intact. Deleting an academic year with zero classrooms removes it and shows `Xóa năm học thành công.`.
- **Seed**: Start with deterministic non-overlapping academic years (including years with linked classrooms and at least one year with zero classrooms so both protected and allowed deletion can be exercised).

## Lớp học (`/classrooms`)

- **Business fields**:
  - `Năm học` (required, selected from existing academic years via searchable `SelectField`; **immutable after creation**).
  - `Mã lớp` (required, trimmed, max 30 characters; unique within its academic year after trimming and ignoring case — e.g. `AN-01` and ` an-01 ` conflict in the same year, while the same code is allowed in different years; **immutable after creation**).
  - `Tên lớp` (required, trimmed, max 100 characters; multiple classrooms in the same year may share a name; mutable).
  - `Ngành` (required, selected from the four EYM divisions `Ấu nhi`, `Thiếu nhi`, `Nghĩa sĩ`, `Hiệp sĩ` via searchable `SelectField`; mutable).
- **Columns & sorting**: Checkbox, `Mã lớp` (required visible), `Tên lớp` (required visible), `Năm học` (hideable, displaying the linked year's current name), `Ngành` (hideable, styled with the EYM accent badge). All four data columns are sortable; default sort is `Mã lớp` ascending (with academic year and stable ID as tie-breakers).
- **Toolbar, filters & URL**:
  - Actions: `Thêm mới`, `Sửa`, `Xóa`, `Nhập Excel`, `Xuất Excel`, and selected count.
  - Filters: debounced accent-insensitive search (`Tìm kiếm lớp học`) matching `Mã lớp` and `Tên lớp`; searchable `Năm học` filter (`Tất cả các năm học` + live academic years); searchable `Ngành` filter (`Tất cả các ngành` + EYM divisions).
  - URL restores `q`, `academicYearId`, `division`, `sort`, `page`, and `pageSize`.
- **Operations**:
  - Create validates required fields, existing academic year and division, and per-year normalized `Mã lớp` uniqueness (`Mã lớp đã tồn tại trong năm học này.`).
  - Edit displays `Năm học` and `Mã lớp` as read-only/disabled immutable fields and allows updating `Tên lớp` and `Ngành`, preserving the original year and code.
  - Delete opens a `ConfirmationDialog` naming the classroom (`Mã lớp` and `Tên lớp`); confirming permanently removes it, updates the academic year's `Số lớp học` count and Dashboard `Lớp học` KPI, and shows `Xóa lớp học thành công.`.
  - Simulated `Nhập Excel` previews fictional classrooms targeting an existing academic year and adds non-duplicate rows on confirmation; simulated `Xuất Excel` reports `Mô phỏng xuất Excel cho <N> lớp học.`.
- **Seed & Dashboard**: Start with at least 30 deterministic fictional classrooms distributed across the seeded academic years and all four divisions (spanning multiple pages at the default page size of 25). The Dashboard `Lớp học` KPI card reflects the live count from this demo store.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | The user opens the app on desktop (`1024px`, `1440px`) or mobile (`375px`) | They open navigation and visit `/catechists`, `/academic-years`, and `/classrooms` | `Danh mục` lists `Năm học` and `Lớp học`; `Quản lý` lists `Thiếu nhi` and `Giáo lý viên`. Each screen displays its breadcrumb above the panel, renders its `<h1>` title inside the panel without a subtitle, and has zero outer scroll on non-mobile (`>= 768px`) while keeping outer scroll on mobile (`375px`). |
| AC-02 | The user works on `/catechists` | They search (accent-insensitively), filter by birth-date range in `dd/MM/yyyy`, sort headers, paginate with cumulative counts, create/edit with valid and invalid/future dates, delete, and simulate Excel import/export | Blank `Tên thánh` is allowed and sorts last, future birth dates are rejected, valid create/edit/delete update in-memory state with Vietnamese toasts, URL restores all list parameters, and Excel import/export operate in memory without file or API transfer. |
| AC-03 | The user works on `/academic-years` | They create or edit years with valid dates, duplicate trimmed/case-insensitive names, reversed dates (`endDate < startDate`), or overlapping ranges (including shared endpoints and containment) | Valid non-overlapping years (including 1-day or next-day adjacent ranges) succeed; duplicate names, reversed dates, and any overlap are rejected with inline Vietnamese errors; Excel buttons are omitted from the toolbar. |
| AC-04 | An academic year has classrooms and another academic year has none | The user attempts to delete each year, or deletes all classrooms in a year and retries | Deleting a year with classrooms is refused with a Vietnamese error and leaves the year and its classrooms intact; deleting an empty year removes it permanently. Renaming a year updates its displayed name on `/classrooms`. |
| AC-05 | The user works on `/classrooms` | They filter by `Năm học` and `Ngành`, search, sort headers, create classrooms with duplicate codes in the same year vs. another year, edit an existing classroom, delete a classroom, and simulate Excel import/export | Duplicate normalized `Mã lớp` is rejected within the same year and allowed in a different year; editing locks `Năm học` and `Mã lớp` while updating `Tên lớp` and `Ngành`; shared classroom names in the same year are allowed; URL restores filters, sort, and paging. |
| AC-06 | The user inspects pagination and toolbar geometry across `/catechists`, `/academic-years`, and `/classrooms` at `375`, `768`, `1024`, and `1440` CSS pixels | They check toolbar layout, pagination control heights (`32px`), square page-jump input (`32px × 32px`), cumulative record counts, and row-click selection | All three screens match `Thiếu nhi`'s exact toolbar, equal-height compact pagination, cumulative record count, and selection/edit/delete eligibility behavior without horizontal overflow. |
| AC-07 | The user creates, imports, or deletes a catechist or classroom and navigates to `/` (Dashboard) | They inspect the `Giáo lý viên` and `Lớp học` KPI cards, then reload the browser | Dashboard KPI totals immediately reflect the in-memory mutations across route navigation and reset to initial seeded totals after a full browser reload. |

## Clarifications for approval

- Navigation organizes the four screens under **Danh mục** (`Năm học`, `Lớp học`) and **Quản lý** (`Thiếu nhi`, `Giáo lý viên`), aligning with the navigation groups established in `frontend-foundation`.
- **Năm học** omits `Nhập Excel` and `Xuất Excel` buttons to match the project's Excel specification (which scopes Excel import/export to `Thiếu nhi`, `Giáo lý viên`, and `Lớp học`).
- All three screens use in-memory demo services connected to `DemoDataContext` (mirroring `Thiếu nhi`), with live Dashboard KPI projection for `Giáo lý viên` and `Lớp học` and no live API or auth dependency.
- Catechist–Classroom staffing assignments and a separate `Ngành` CRUD screen remain out of scope for this release.
