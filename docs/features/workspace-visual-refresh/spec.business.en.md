# EYM workspace visual refresh

**Business specification · English approval candidate · 30 December 2026**

## Outcome and scope

Administrators and catechists should see more classroom records before scrolling, recognize destinations by their icons and scan the dashboard quickly. Keep the familiar EYM navigation, Vietnamese labels and work routines.

| Surface | Change | Boundary |
|---|---|---|
| Workspace menu | Add a leading icon to every visible group and destination. | Keep the horizontal desktop menu, mobile disclosure, order and visibility rules. |
| Lớp học | Compact the title, actions, search and filters. Reclaim the separate column chooser row. | Only this workspace changes its toolbar layout. |
| Shared data tables and pagers | Restyle column headings, rows, sort indicators and pagination wherever these shared controls appear. | Keep each pager in its existing location. Standalone tables and unrelated forms retain their layouts. |
| Tổng quan | Restyle the existing summary cards and four detailed widgets. | Keep existing data sources, academic-year scope, permissions, hide and restore behavior. |
| Login and loading | Refine the sign-in card and show a two-ring loading indicator during genuine waits. | Preserve all session, credential, recovery and redirect behavior. |

No new routes, data collection, metrics, backend changes or authentication features are included. The references guide the visual design. EYM retains its own assets, content and controls.

## 1. Menu

Place one consistent outline icon before each label, including nested links. Use 16–18 px icons with an 8 px gap and a shared alignment line. Keep expansion chevrons on the right. Use the same icon for a destination on desktop and mobile. An icon beside text adds neither a second spoken label nor a separate focus stop.

| Entry | Proposed Lucide icons in label order |
|---|---|
| Tổng quan | LayoutDashboard |
| Danh mục → Ngành, Năm học, Lớp học | Library → Layers, CalendarDays, School |
| Quản lý → Thiếu nhi, Giáo lý viên, Phân công giáo lý viên, Mã QR giáo lý viên | Users → Baby, ContactRound, UserRoundCheck, QrCode |
| Giảng dạy → Đăng ký lịch điểm danh, Sổ điểm danh giáo lý viên, Điểm danh QR | BookOpen → CalendarPlus, ClipboardCheck, ScanLine |
| Quản trị → Tài khoản, Vai trò và phân quyền | Shield → UserRound, ShieldCheck |
| Hệ thống → Hệ thống thiết kế, where already available | Settings → Palette |

Highlight the current destination and its parent in burgundy on cream. Preserve keyboard and pointer opening, Escape, focus return and the existing account and notification controls. Switch to the compact menu before labels collide.

## 2. More room for Lớp học

The supplied image shows a dedicated full-width strip for **Hiển thị cột**. On wide screens, place that control at the far right of the existing pagination line. Keep the breadcrumb outside the panel and use this reading order inside it.

| Band | Left | Right |
|---|---|---|
| Heading | Lớp học | |
| Toolbar | Thêm mới · Sửa · Xem · Xóa · permitted Excel actions · selection count when applicable | Search · Năm học when available · Ngành |
| Utilities | Số dòng · previous · Trang [current] / total · next · cumulative record count | Hiển thị cột when available |
| Grid | Selection · Mã lớp · Tên lớp · Năm học · Ngành | Preserve current column order and visibility choices |

**Desktop target.** At 1440 × 900 CSS px and 100% zoom, use the screenshot's four-action state, both filters, default selections, no messages and no selected rows. Measure from the panel's top border to the top of the column headings. Allow at most **152 px**. With 25 ordinary single-line records, show **at least one additional complete row** compared with the current build at the same viewport, font, data and permissions. Compare the two builds at the same scale, since the source image is cropped.

- Use a 20 px bold heading with 28 px line height and 8 px top inset. Keep 12–16 px side insets. Align the visible 32 px action buttons and 36 px search and filter fields along their centers. Keep filter labels visible above their fields. Use 14 px control text and 16 px action icons.
- Keep **Thêm mới** as the sole primary action. Preserve the existing permission and availability rules. Edit and view require one selected row. Delete permits one or more where supported and still requires confirmation. Preserve import, export, pending and selection feedback.
- At narrower widths, allow additional actions, selected counts, warnings and filters to wrap. Use named action icons with focus and hover tooltips where needed. Give search its own line on phones. Keep the pager together above the grid. If space runs out, move the column chooser beside the title first.
- Keep restricted-year and lookup failure states visible. Never trade away a message, label, usable target or permitted action to meet the desktop height target.

## 3. Shared tables and pagination

Follow the [Workload basic data table](https://workload-html.vercel.app/table-datatable-basic.html) for its clear heading hierarchy, quiet separators and grouped pager. Use tighter spacing for EYM.

- Use a sticky white heading row with a 2 px neutral bottom rule, 14 px semibold text and aligned sort icons. Target 48 px including the rule. Show the active direction by both arrow shape and color. Keep unsortable columns visually distinct.
- Use white rows, 14 px regular text, 12 px horizontal padding and fine horizontal separators. Target 44–48 px for ordinary single-line rows. Grow for wrapped content. Keep the checkbox column compact, preserve pinned cells and align headers with values. Use a light hover tint and cream selection with a checked box. Hover must never obscure selection.
- Keep the pager **above the grid, below the toolbar, aligned left** on Lớp học. Use a pale gray rounded track, burgundy chevrons and a raised white current-page field with a subtle shadow. Give enabled controls distinct hover and focus feedback. Keep disabled arrows muted. The current number stays editable. Do not add a second pager or a strip of numbered links.
- Retain equal 32 px visual frames, a square jump field that expands for three or more digits, and 10, 25, 50 and 100 rows per page with 25 as the default. Enter commits a valid jump. Invalid input or blur restores the current page. Keep boundary disabling and the existing search, filter, sort, page and history behavior.
- Keep cumulative counts. With 63 results and 25 rows per page, show `25/63 Bản ghi`, `50/63 Bản ghi`, then `63/63 Bản ghi`. Show `0/0 Bản ghi` for zero results. Omit the count when unavailable.

## 4. Dashboard, widgets and color

Use the [Workload dashboard](https://workload-html.vercel.app/index.html) for the visual hierarchy of counts and charts, and [Workload widgets](https://workload-html.vercel.app/widget-basic.html) for compact lists and the activity timeline. Keep white cards, 12 px corners, restrained shadows, 12 px gaps and consistent title and hide-control positions. Emphasize the number with 24–28 px bold tabular figures beside an icon on a softly tinted tile.

| Summary card | Accent foreground | Tile surface | Contrast |
|---|---|---|---|
| Thiếu nhi | Blue `#1E40AF` | `#EFF6FF` | 8.01:1 |
| Giáo lý viên | Teal `#0F766E` | `#F0FDFA` | 5.25:1 |
| Lớp học | Violet `#6D28D9` | `#F5F3FF` | 6.48:1 |
| Bài học tuần này | Orange `#9A3412` | `#FFF7ED` | 6.88:1 |

Reuse these pairs for chart marks, small category badges and timeline markers with text labels. Keep burgundy `#790B13` for primary actions, cream `#FFF0DC` for selection and `#F8F9FA` for the canvas. Preserve the established success, warning, error and information meanings. Keep Be Vietnam Pro with Noto Sans fallback. UI UX Pro Max's Data-Dense Dashboard guidance informs spacing and hierarchy.

With full access at 768 px and above, show one row of four summaries above a 2 × 2 grid. On phones, stack the cards in reading order. Reflow remaining cards when some are hidden or unavailable. Retain keyboard-accessible **Khôi phục tiện ích** for eligible hidden cards.

| Detailed widget | Presentation |
|---|---|
| Thiếu nhi theo ngành | Rounded bar ends, light grid lines, readable category labels and matching text counts in the accessible summary table. |
| Lịch bài học | Compact month heading and navigation, distinct markers for dates with lessons and readable scheduled items below. |
| Thiếu nhi mới | Compact two-column list, names first and labeled division badges second. |
| Hoạt động gần đây | Vertical timeline with small accent markers, activity description and existing date. |

Show only available data. Preserve zero, missing-year, pending, empty, error and retry distinctions. Never fill gaps with invented trends, progress percentages or unauthorized content.

## 5. Login and loading

Follow the [Workload login](https://workload-html.vercel.app/page-login.html) with a single centered white card, soft shadow and generous surrounding space. Use a maximum width of 448 px, 32 px interior spacing on desktop and 20 px on phones with 16 px outer gutters. Center the EYM logo, **Đăng nhập** and existing subtitle. Left-align the visible **Tên đăng nhập** and **Mật khẩu** labels. Use full-width fields and a full-width burgundy submit button. Allow scrolling when the keyboard reduces the viewport.

Keep autocomplete, Enter submission, inline errors, password clearing, busy feedback, duplicate-submit prevention and safe return navigation. Preserve retry and sign-out options on recovery screens. Exclude sample credentials, registration, password recovery and remember-me options from the reference.

Adapt the two concentric expanding rings from the Workload dashboard preloader. Use an 80 px burgundy indicator on a white surface, one second per cycle and a half-cycle offset. Fade the rings outward. Show a readable Vietnamese loading status.

| Situation | Expected feedback |
|---|---|
| Initial blocking wait | Announce the wait immediately. Show the centered ripple only if still waiting after 200 ms. Do not delay ready content. |
| Table or widget awaiting first data | Use a smaller 32 px ripple in the affected region. Keep its heading and surrounding controls stable. |
| Background refresh or form submission | Keep usable content and focus in place. Show local busy feedback and retain the sign-in button's pending label. |
| Success, empty result, failure, cancellation or navigation away | Remove the indicator immediately and show the appropriate result or recovery controls. A completed request must never cover a newer screen. |
| Reduced motion | Use a static ring and the same status text. Disable ripple and pulse animation. |

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | Full and restricted accounts | Open desktop and mobile navigation | Each visible group and link has one leading icon and one accessible name. Order, active path, keyboard operation and visibility are preserved. |
| AC-02 | The desktop classroom fixture in §2 | Compare before and after at 1440 × 900 | The heading starts the panel, the grid begins within 152 px and at least one more whole row fits. The chooser shares the pager line. |
| AC-03 | Zero, one and multiple selected classrooms, with and without Excel access | Search, filter and use permitted actions | Availability, confirmations, counts and year restrictions match existing behavior. Extra controls and warnings remain reachable. |
| AC-04 | Lớp học and Thiếu nhi with multiple pages | Sort, scroll, select and hide or restore a column | The shared dimensions and states in §3 hold. Headings stay aligned, selected rows remain evident and focus is visible. Hiding the active sort column on Lớp học restores ascending Mã lớp order. |
| AC-05 | Zero, 63 and enough results for at least 100 pages | Change page size, use arrows, enter valid and invalid pages, then use browser history | Position, order, counts, input width, boundary states and restored list state match §3. |
| AC-06 | All widgets available, then limited access or hidden widgets | Resize, hide, restore, navigate months and compare chart values | The layouts and four color pairs in §4 are present. Counts agree with the source. Only eligible widgets can be restored. |
| AC-07 | Sign-in and recovery screens | Submit invalid and valid credentials, repeat Enter while busy and exercise recovery | The centered EYM card remains readable. Errors, submission count, password clearing, recovery and destination match existing behavior. |
| AC-08 | Fast, slow, failed and cancelled loads | Start the app, refresh a list and load a widget with motion enabled and reduced | Feedback follows §5. Fast startup has no flash, local waits leave other areas usable and no animation or overlay survives completion. |
| AC-09 | 375 × 812, 768 × 1024, 1024 × 768 and 1440 × 900 CSS px | Use keyboard, pointer and touch with long Vietnamese labels | No page-level horizontal overflow, clipped accents, overlapping targets or obscured popups. At 768 px and above the workspace fits vertically with internal table and widget scrolling. Phones allow natural page scrolling. |
| AC-10 | All changed surfaces and shared control examples in the development showcase | Inspect normal, focused, selected, disabled and busy states | Active controls have non-overlapping targets of at least 44 × 44 px even with smaller visible frames. Normal text reaches 4.5:1 and essential controls and focus indicators reach 3:1 against adjacent colors. Meaning remains clear without color. |

## Clarifications for approval

The proposed dimensions, new accents, loading delay and placement of **Hiển thị cột** are design choices for review. The compact toolbar applies to Lớp học first. The table and pager styling is shared. This candidate covers specification only. Approval and implementation evidence are recorded separately.
