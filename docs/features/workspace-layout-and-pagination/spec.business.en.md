# Business spec — Workspace layout and pagination refinements

## Outcome and scope

Catechists and administrators can view the full workspace within a single screen height on desktop and tablet viewports without outer page scrolling, while mobile screens keep natural outer scrolling. On the Thiếu nhi screen, a breadcrumb identifies the current location above the main panel, the `Thiếu nhi` title sits cleanly inside the panel frame without a subtitle, and the pagination bar uses compact, uniform control heights with cumulative per-page record counts.

This release covers the shared workspace shell (`WorkspaceLayout`), a reusable `Breadcrumb` navigation pattern, the `Thiếu nhi` screen header and pagination bar, and the `Tổng quan` (Dashboard) viewport-fitted layout. It includes no new routes, permission changes, backend or API changes, filter/sort token changes, or dialog workflow changes. EYM's palette, Vietnamese typography, icons, radii, and motion tokens govern the design.

## Breadcrumb and Thiếu nhi heading

- Replace the heading block above the `Thiếu nhi` panel with a semantic breadcrumb trail (`Đường dẫn`) reflecting the application's navigation hierarchy: `Tổng quan` (link to `/`) › `Quản lý` (non-interactive group segment) › `Thiếu nhi` (current page).
- Move the `Thiếu nhi` main heading (`<h1>`) inside the top of the panel frame, above the action and filter toolbar.
- Remove the subtitle `Danh sách và thông tin thiếu nhi.` completely.
- Preserve keyboard focus restoration to the `Thiếu nhi` heading when a dialog closes and its triggering button is no longer available.

## Compact equal-height pagination and cumulative record count

- Keep the pagination strip inside the same panel header frame directly below the primary toolbar in this exact left-to-right single-row order: `Số dòng` → page-size dropdown → previous-page icon (`Trang trước`) → `Trang` `[page input]` `/[totalPages]` → next-page icon (`Trang sau`) → cumulative record count (`<shown>/<total> Bản ghi`).
- Make the pagination strip visually compact and subordinate to the primary toolbar and table content by reducing its vertical height, text scale, and padding relative to primary action and filter controls.
- Give all four framed interactive controls in the pagination bar — the `Số dòng` dropdown trigger, `Trang trước` icon button, page-jump text input, and `Trang sau` icon button — the exact same visual height (`32px`, matching EYM's small control height).
- Make the page-jump input frame a square matching the visual width and height of the `Trang trước` and `Trang sau` icon button frames (`32px × 32px` for 1-to-2-digit page totals; expanding horizontally only if total pages reaches 3 or more digits while keeping the same `32px` height).
- Update the record count label to show the cumulative count of matching records reached through the current page out of the total matching records: `<cumulative>/<total> Bản ghi`.
  - When `totalCount` is `0`, display `0/0 Bản ghi`.
  - Otherwise, display `min(page * pageSize, totalCount)` over `totalCount` (equivalently `(page - 1) * pageSize + itemsOnCurrentPage`).
  - Examples: with `100` matching records and `25` rows per page, page `1` shows `25/100 Bản ghi`, page `2` shows `50/100 Bản ghi`, page `3` shows `75/100 Bản ghi`, and page `4` shows `100/100 Bản ghi`. With `25` filtered records and `10` rows per page, page `1` shows `10/25 Bản ghi`, page `2` shows `20/25 Bản ghi`, and page `3` (5 rows) shows `25/25 Bản ghi`.
- Keep all pagination controls vertically centered on a single row with no horizontal overflow at `375`, `768`, `1024`, and `1440` CSS pixels. Preserve existing page sizes (`10`, `25`, `50`, `100`, default `25`), disabled boundary states, Enter-to-jump behavior, and out-of-range restoration.

## Viewport-fitted workspace shell

- On non-mobile viewports (`>= 768` CSS pixels, covering tablet `768px`, compact desktop `1024px`, and PC `1440px` at standard working heights such as `720px` to `1080px`), fit the entire workspace shell within the viewport height so the outer document has neither vertical nor horizontal scrolling.
- Keep the white sticky top header visible above the main workspace without clipping hover menus, notification/account popups, dropdowns, date pickers, advanced filters, column choosers, widget restore menus, or dialogs.
- On the `Thiếu nhi` screen at non-mobile viewports:
  - Keep the breadcrumb, panel title, toolbar, compact pagination row, and column-visibility bar stationary at the top.
  - Stretch the panel and the data table region to fill the exact remaining viewport height so table rows scroll internally beneath the sticky column headers instead of using a fixed pixel height or overflowing the page.
  - Keep loading, empty, and error states contained within the remaining panel space without triggering outer page scroll.
- On the `Tổng quan` (Dashboard) screen at non-mobile viewports:
  - Lay out the compact heading bar (with the conditional `Khôi phục tiện ích` control), the four KPI summary cards in one top row, and the four main widgets (`Thiếu nhi theo ngành`, `Lịch bài học`, `Thiếu nhi mới`, `Hoạt động gần đây`) in a 2×2 grid filling the remaining viewport height.
  - Adapt cleanly when one or more widgets are hidden so visible widgets remain balanced inside the viewport height without outer document scroll.
  - Allow each widget card body to scroll internally whenever its content exceeds its allocated cell height on shorter screens (such as `760px` tall), while keeping widget titles, hide buttons, chart summary tables, calendar month/year controls, and agenda items accessible.
- On other workspace routes (`403`/`404`/`500` recovery and the development-only `/design-system` showcase), keep the shared shell free of outer page scrolling on non-mobile viewports (with the showcase scrolling inside its own internal container).
- On mobile viewports (`< 768` CSS pixels, tested at `375px`), allow natural outer document vertical scrolling because the screen is too small for multi-section full-viewport fitting, while still preventing horizontal page overflow and keeping the table horizontally scrollable inside its own region.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | The user opens `/children` | They inspect the area above and inside the main panel | A breadcrumb (`Tổng quan` › `Quản lý` › `Thiếu nhi`) replaces the former outer heading area; `Tổng quan` navigates to `/`, `Thiếu nhi` is marked as the current page, the `<h1>` title `Thiếu nhi` renders inside the panel frame above the toolbar, and the subtitle `Danh sách và thông tin thiếu nhi.` is absent. |
| AC-02 | The user opens `/children` at `375`, `768`, `1024`, or `1440` CSS pixels | They measure the pagination strip controls and row geometry | `Số dòng` dropdown, `Trang trước`, page-jump input, and `Trang sau` share the same `32px` visual height; the page-jump input is a square matching `Trang trước` and `Trang sau` (`32px × 32px` for 1–2 digit totals); all items align on one row without horizontal overflow; and the pagination strip is visually more compact than the primary toolbar above it. |
| AC-03 | Matching children span multiple pages or return zero matches | The user navigates across pages, jumps to a page, changes page size, or applies a filter | The record count shows cumulative records reached through the current page (`25/100 Bản ghi` on page 1, `50/100 Bản ghi` on page 2, `100/100 Bản ghi` on page 4; `20/25 Bản ghi` on page 2 and `25/25 Bản ghi` on a 5-row page 3; `0/0 Bản ghi` when empty), while Enter-to-jump and out-of-range rejection keep working. |
| AC-04 | The user opens `/children` at non-mobile viewports (`768×1024`, `1024×760`, `1440×900`) | They inspect document scroll and scroll through the table | The outer page has no vertical or horizontal scroll (`scrollHeight <= innerHeight`, `scrollWidth <= innerWidth`), the panel fills the available height, and the table scrolls internally with sticky column headers. |
| AC-05 | The user opens `/` (Dashboard) at non-mobile viewports (`768×1024`, `1024×760`, `1440×900`) | They inspect the KPI cards, 2×2 widgets, and widget hide/restore controls | The outer page has no vertical or horizontal scroll; all four KPI cards and four main widgets are laid out within the viewport height; dense widget content scrolls internally inside its card when needed; and hiding/restoring widgets preserves the viewport-fitted layout. |
| AC-06 | The user opens `/children` or `/` on mobile (`375×730`) | They scroll the page and interact with the table and widgets | Natural outer vertical page scrolling is enabled, horizontal page overflow remains absent, and the table and pagination remain usable. |
| AC-07 | The user opens popovers or overlays in the viewport-fitted layout on desktop or tablet | They hover/open header navigation menus, notifications/account panels, `Ngành` or `Số dòng` dropdowns, `Bộ lọc nâng cao`, `Hiển thị cột`, `Khôi phục tiện ích`, or create/edit/delete dialogs | Every overlay renders visibly above the shell without clipping, remains keyboard and pointer operable, and restores focus cleanly on close. |

## Clarifications for approval

- The breadcrumb trail on `/children` uses `Tổng quan` (link to `/`) › `Quản lý` (plain group label) › `Thiếu nhi` (current page) because `Quản lý` has no dedicated landing route.
- Cumulative per-page record counting (`25/100` on page 1, `50/100` on page 2, `25/25` on the final page of 25 filtered items) supersedes the earlier pagination follow-up rule that showed only the current page's visible row count.
- Non-mobile full-viewport fitting applies starting at `768px` (tablet, laptop, and PC), while mobile (`< 768px`, tested at `375px`) retains outer page scrolling.
- On the compact secondary pagination row, the four framed controls use `32px` visual height (`32px × 32px` squares for prev/input/next) so the strip stays shorter and subordinate to the primary toolbar, while primary toolbar buttons keep the standard `44px` minimum hit target.
