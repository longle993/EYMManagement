# Business spec — Divisions, Catechist Assignments, and Attendance Schedule Registration workspaces

## Outcome and scope

Administrators and catechists need dedicated management screens for **Ngành** (Divisions), **Phân công giáo lý viên** (Catechist Assignments), and **Đăng ký lịch điểm danh** (Attendance Schedule Registration, backed by the lesson-scheduling domain) that follow the exact EYM visual design, viewport-fitted shell, breadcrumb trail, compact pagination, sorting, selection, and dialog standards established on the **Thiếu nhi**, **Giáo lý viên**, **Năm học**, and **Lớp học** screens.

This release adds these three client-side workspaces backed by deterministic in-memory demo data in `DemoDataContext` (surviving client-side navigation and resetting on full browser reload) and enforces cross-catalog integrity across Divisions, Classrooms, Catechists, Assignments, and the Dashboard calendar. It includes no live backend API wiring, authentication or permission enforcement screens, child enrollment, actual attendance check-in recording, per-session edits, or Excel import/export for these three screens. EYM's palette, Vietnamese typography, tokens, icons, and approved interaction patterns govern every screen.

## Navigation, layout, and shared interaction parity

- Expose the three new screens in the horizontal desktop header and mobile drawer under the approved Vietnamese navigation taxonomy:
  - **Tổng quan** (`/`)
  - **Danh mục**: `Ngành` (`/divisions`), `Năm học` (`/academic-years`), `Lớp học` (`/classrooms`)
  - **Quản lý**: `Thiếu nhi` (`/children`), `Giáo lý viên` (`/catechists`), `Phân công giáo lý viên` (`/catechist-assignments`)
  - **Giảng dạy**: `Đăng ký lịch điểm danh` (`/attendance-schedules`)
- Render a semantic breadcrumb (`Đường dẫn`) above the panel on each screen:
  - `/divisions`: `Tổng quan` (link to `/`) › `Danh mục` › `Ngành`
  - `/catechist-assignments`: `Tổng quan` (link to `/`) › `Quản lý` › `Phân công giáo lý viên`
  - `/attendance-schedules`: `Tổng quan` (link to `/`) › `Giảng dạy` › `Đăng ký lịch điểm danh`
- Place each screen's `<h1>` title inside the top of `<section className="panel">` with no subtitle.
- Enforce the viewport-fitted shell on non-mobile viewports (`>= 768px`: `768`, `1024`, `1440` CSS pixels) with zero outer vertical or horizontal page scroll and internal table scrolling beneath sticky headers; allow natural outer vertical scrolling only on mobile (`< 768px`, tested at `375px`) with zero horizontal overflow.
- Reuse the single-row desktop toolbar, compact `32px` equal-height pagination strip (`Số dòng → dropdown → ‹ → Trang [32×32 input]/[pages] → › → <cumulative>/<total> Bản ghi`), `10/25/50/100` page sizes (default `25`), header sorting, row-click + checkbox selection (with mixed select-all), `Hiển thị cột` popover, URL state restoration, loading/empty/error states, unsaved-change discard warnings, duplicate-submit guards, and Vietnamese toasts.
- Format every complete date strictly as `dd/MM/yyyy` (with `DateField` direct month/year navigation) regardless of browser locale or time zone.

## Ngành (`/divisions`)

- **Business fields**:
  - `Tên ngành` (required, trimmed, max 100 characters; must be unique across all divisions after trimming surrounding spaces and ignoring letter case, e.g. ` ấu nhi ` conflicts with `Ấu nhi`).
- **Columns & sorting**: Checkbox, `Tên ngành` (required visible), `Số lớp học` (hideable, live count of classrooms assigned to that division). Sortable headers: `Tên ngành`, `Số lớp học`; default sort is `Tên ngành` ascending.
- **Toolbar, filters & URL**:
  - Actions: `Thêm mới`, `Sửa` (1 selected), `Xóa` (1 selected), and selected count. Omit Excel buttons.
  - Filters: debounced accent-insensitive search (`Tìm kiếm ngành`) matching `Tên ngành`.
  - URL restores `q`, `sort`, `page`, and `pageSize`.
- **Cross-catalog rules & operations**:
  - Seed the four core EYM divisions (`Ấu nhi`, `Thiếu nhi`, `Nghĩa sĩ`, `Hiệp sĩ`) plus at least one unassigned division (e.g., `Chiên con` with 0 classrooms) so both protected and allowed deletion work immediately.
  - Classrooms and Children division dropdowns and Dashboard division chart read dynamically from the Divisions store: creating a division makes it available for selection, and renaming a division updates its displayed label across `/classrooms` and `/children`.
  - **Deletion guard**: deleting a division that still has one or more classrooms is refused inside the confirmation dialog (`Không thể xóa ngành đang có lớp học. Hãy chuyển hoặc xóa các lớp thuộc ngành này trước.`), leaving the division and its classrooms intact. Deleting a division with zero classrooms removes it permanently and shows `Xóa ngành thành công.`.

## Phân công giáo lý viên (`/catechist-assignments`)

- **Business fields & rules**:
  - Each assignment links an existing **Năm học**, an existing **Lớp học** belonging to that academic year, and an existing **Giáo lý viên**.
  - A classroom may have multiple catechists; a catechist may serve in multiple classrooms within one year and across multiple years.
  - The same `(Lớp học, Giáo lý viên)` pair may be assigned at most once (`Giáo lý viên này đã được phân công vào lớp đã chọn.`).
  - Past, current, and future academic years can be selected explicitly.
  - Pairings are added and removed rather than edited in place (a transfer is performed by adding the new pairing and removing the previous one).
- **Columns & sorting**: Checkbox, `Năm học` (hideable), `Mã lớp` (required visible), `Tên lớp` (hideable), `Ngành` (hideable, EYM accent badge), `Giáo lý viên` (required visible, displaying `[Tên thánh] Họ và tên đệm Tên`). All five data columns are sortable; default sort is `Mã lớp` ascending.
- **Toolbar, filters & URL**:
  - Actions: `Thêm mới` (opens `Phân công giáo lý viên` dialog), `Xóa` (enabled when exactly 1 row is selected — removes the assignment after confirmation), and selected count. Omit `Sửa` and Excel buttons.
  - Filters: debounced accent-insensitive search (`Tìm kiếm phân công`, matching classroom code, classroom name, or catechist name); searchable `Năm học` filter (`Tất cả các năm học` + live years); `Bộ lọc nâng cao` containing searchable `Lớp học` (automatically narrowed to the selected year when one is active) and searchable `Giáo lý viên` filters.
  - URL restores `q`, `academicYearId`, `classroomId`, `catechistId`, `sort`, `page`, and `pageSize`.
- **Add assignment dialog**:
  - Requires selecting `Năm học`, `Lớp học` (dynamically filtered to classrooms belonging only to the chosen year; changing `Năm học` clears any classroom from another year), and `Giáo lý viên`. Rejects mismatched year/classroom or duplicate pairings with inline Vietnamese feedback.
- **Cross-catalog deletion guards**:
  - Attempting to delete a **Giáo lý viên** on `/catechists` while they have any assignment in any academic year is refused with a clear Vietnamese message (`Không thể xóa giáo lý viên đang có phân công lớp học. Hãy gỡ phân công trước.`).
  - Attempting to delete a **Lớp học** on `/classrooms` while it has any catechist assignment is refused with a clear Vietnamese message (`Không thể xóa lớp học đang có giáo lý viên được phân công. Hãy gỡ phân công trước.`).
  - Removing the affected assignment(s) on `/catechist-assignments` immediately unblocks deletion of that catechist or classroom.

## Đăng ký lịch điểm danh (`/attendance-schedules`)

- **Business fields**:
  - `Tên lịch điểm danh` (required, trimmed, max 120 characters).
  - `Ghi chú` (optional, trimmed, max 500 characters).
  - `Từ ngày` and `Đến ngày` (required inclusive calendar date range in `dd/MM/yyyy`; `Đến ngày >= Từ ngày`; a one-day range is valid when its weekday is selected).
  - `Các thứ trong tuần` (required non-empty selection from `T2`, `T3`, `T4`, `T5`, `T6`, `T7`, `CN`; the combination of date range and weekdays must generate at least one session).
  - `Giờ bắt đầu` and `Giờ kết thúc` (required `HH:mm` on the same day; `Giờ kết thúc` must be strictly later than `Giờ bắt đầu` — equal times and overnight windows are rejected).
  - `Điểm danh sớm (phút)` and `Điểm danh trễ (phút)` (non-negative whole numbers measured from `Giờ bắt đầu`; default `0` when left blank at creation; invalid or negative values are rejected).
  - `Trạng thái`: `Đang áp dụng` (`Active`) or `Đã hủy` (`Cancelled`).
  - Generated sessions: one session (`date`, `startTime`, `endTime`) per matching weekday in `[Từ ngày..Đến ngày]`, using Vietnam local time (`UTC+07:00` / local calendar clock in demo mode).
- **Domain rules**:
  - **Future first session**: On create or update, the first generated session's start (`firstSession.date + startTime`) must be strictly in the future. If it is now or in the past, reject the entire save with a clear Vietnamese error.
  - **First-session cutoff lock**: An active schedule can be updated or cancelled **only strictly before its existing first session starts**. At or after that instant — or when the schedule is already `Đã hủy` — edit and cancel are disallowed (disabled in the toolbar and rejected by the service). `Điểm danh sớm (phút)` does not shift the cutoff.
  - **Conflict detection**: On create or update, every generated session is checked against all sessions of all other `Đang áp dụng` schedules. On the same date, any overlapping time interval (`startA < endB && startB < endA`, including identical intervals and containment) is rejected with a Vietnamese error identifying the conflicting date (`dd/MM/yyyy`) and time range (`HH:mm–HH:mm`). Touching endpoints (e.g., `08:00–11:00` and `11:00–12:00`) are allowed. Only actual session hours count toward conflicts; attendance allowances do not.
  - **Atomic update**: Changing date range, weekdays, or hours regenerates the schedule's full session list; changing only name, note, or allowances preserves the existing sessions. Failed saves leave existing data unchanged.
  - **Cancellation**: Cancelling an eligible active schedule marks it `Đã hủy`, retains the schedule and its generated sessions for read-only viewing, immediately frees its former time slots for other schedules, and cannot be reopened.
- **Columns & sorting**: Checkbox, `Tên lịch điểm danh` (required visible), `Thời gian áp dụng` (hideable, `dd/MM/yyyy – dd/MM/yyyy`), `Thứ` (hideable), `Khung giờ` (hideable, `HH:mm – HH:mm`), `Số buổi` (hideable), `Trạng thái` (hideable, semantic badge). Sortable headers: `Tên lịch điểm danh`, `Thời gian áp dụng`, `Trạng thái`; default sort is `Thời gian áp dụng` descending.
- **Toolbar, actions, detail view, filters & URL**:
  - Actions: `Thêm mới`, `Xem` (enabled when exactly 1 row is selected — opens a read-only detail dialog showing all settings, computed early/late attendance clock window, status, and every generated session date in `dd/MM/yyyy` + hours), `Sửa` (enabled only when 1 eligible active schedule before cutoff is selected), `Hủy lịch` (enabled only when 1 eligible active schedule before cutoff is selected — opens confirmation dialog), and selected count. Omit `Xóa` and Excel buttons.
  - Editor dialog includes a live preview of how many sessions will be generated (and the first/last session dates in `dd/MM/yyyy`) as the user selects dates and weekdays.
  - Filters: debounced accent-insensitive search (`Tìm kiếm lịch điểm danh`, matching name and note) and searchable `Trạng thái` filter (`Tất cả trạng thái`, `Đang áp dụng`, `Đã hủy`).
  - URL restores `q`, `status`, `sort`, `page`, and `pageSize`.
- **Seed & Dashboard calendar**:
  - Seed active schedules including: an already-started schedule (locked from edit/cancel), a December 2026–January 2027 Sunday schedule preserving existing Dashboard calendar lesson dates (`06/12/2026`, `13/12/2026`, `20/12/2026`, `27/12/2026`, `03/01/2027`), future eligible active schedules in 2027 (ready for edit, cancel, and conflict checks), and at least one `Đã hủy` schedule.
  - Active schedules project their sessions into the Dashboard `Lịch bài học` calendar widget so creating or cancelling an attendance schedule updates the calendar across navigation while resetting on reload.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | The user opens the app on desktop (`1024px`, `1440px`) or mobile (`375px`) | They navigate via `Danh mục` (`Ngành`), `Quản lý` (`Phân công giáo lý viên`), and `Giảng dạy` (`Đăng ký lịch điểm danh`) | Each route displays its breadcrumb above the panel, renders `<h1>` inside the panel without a subtitle, uses compact `32px` equal-height pagination with cumulative counts, and has zero outer scroll on non-mobile (`>= 768px`) while keeping outer scroll on mobile (`375px`). |
| AC-02 | The user works on `/divisions` | They create/edit divisions with unique vs. duplicate trimmed/case-insensitive names, rename a division, and attempt to delete a division with classrooms vs. an empty division | Duplicate names are rejected inline; renaming propagates to `/classrooms`; deleting a division with classrooms is refused with a Vietnamese error; deleting an empty division succeeds; Excel buttons are omitted. |
| AC-03 | The user works on `/catechist-assignments` | They filter by `Năm học`, `Lớp học`, and `Giáo lý viên`, search, add a new assignment, attempt a duplicate pairing, and remove an assignment | Selecting `Năm học` scopes the `Lớp học` list to that year; valid pairings appear in the list and survive navigation; duplicate `(Lớp học, Giáo lý viên)` pairings are rejected inline; URL restores filters, sort, and paging; `Sửa` and Excel buttons are omitted. |
| AC-04 | A catechist and a classroom have an active assignment | The user attempts to delete that catechist on `/catechists` or that classroom on `/classrooms`, then removes the assignment on `/catechist-assignments` and retries | Deletion is refused with a Vietnamese error while the assignment exists, leaving records intact; once the assignment is removed, deletion succeeds cleanly. |
| AC-05 | The user creates or updates a schedule on `/attendance-schedules` | They submit valid rules, empty/unmatched weekdays, `endDate < startDate`, `endTime <= startTime`, negative allowances, or a first session in the past | Valid future rules generate the exact recurring sessions for each matching weekday and save with a Vietnamese toast; invalid dates, weekdays, hours, allowances, or past first sessions are rejected with clear inline Vietnamese errors. |
| AC-06 | Active schedules exist with known dates and hours | The user submits a new or edited schedule whose session overlaps an active schedule (partial, identical, or contained) vs. touches an endpoint (`11:00` after `08:00–11:00`) | Overlapping intervals are rejected with an error naming the conflicting `dd/MM/yyyy` date and `HH:mm–HH:mm` window without modifying existing data; touching endpoints are accepted. |
| AC-07 | Schedules exist in three states: eligible future active, already-started active, and cancelled (`Đã hủy`) | The user selects each schedule, opens `Xem`, and inspects or invokes `Sửa` and `Hủy lịch` | `Xem` displays settings, early/late attendance window, status, and all generated sessions for every schedule; `Sửa` and `Hủy lịch` are enabled only for an eligible active schedule before its first session starts; cancelling marks it `Đã hủy`, preserves its details, immediately frees its time slots for new schedules, and updates the Dashboard calendar. |

## Clarifications for approval

- The lesson-scheduling screen is titled **Đăng ký lịch điểm danh** at route `/attendance-schedules` under the **Giảng dạy** navigation group, while implementing all domain rules from the approved backend lesson-scheduling spec (recurring weekdays, early/late attendance minutes, first-session cutoff lock, conflict detection, and cancellation).
- **Ngành** sits under **Danh mục** (`/divisions`) and **Phân công giáo lý viên** sits under **Quản lý** (`/catechist-assignments`).
- None of these three screens display `Nhập Excel` / `Xuất Excel` buttons (matching backend Excel scope). **Phân công giáo lý viên** omits `Sửa` (pairings are added/removed), and **Đăng ký lịch điểm danh** uses `Xem`, `Sửa`, and `Hủy lịch` (no hard `Xóa`).
- All three screens run on the shared in-memory `DemoDataContext` (with live cross-catalog deletion guards and Dashboard calendar projection) and keep live API/authentication integration deferred to a separate feature.
