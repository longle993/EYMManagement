# EYMManagement design system

Use this guide for design decisions and the app's `styles/tokens.css` for runtime values. Try shared components and their states in the development showcase at `/design-system`. UI UX Pro Max research supports compact administrative layouts, visible keyboard focus and modal focus management. The approved EYM palette, typography and horizontal navigation govern this app.

## Identity and layout

Use a light workspace for Vietnamese administration. EYM branding sits on the left of a sticky white header. Keep the desktop menu horizontal with grouped disclosures, a burgundy current item and cream hover. Show notifications and account context on the right. At narrower widths use a hamburger menu from the same route registry. Keep unavailable pages out of the menu.

Use the space below for the page heading, actions, and the main work surface. Dashboard widgets reflow to one column on narrow screens. Keep labels explicit and provide a keyboard-accessible way to hide and restore widgets. Provide text equivalents for charts and usable calendar navigation. Place wide tables inside their own scroll region. Preserve usable focus and no page-level horizontal overflow at widths of 375, 768, 1024 and 1440 CSS pixels.

## Tokens

| Role | Value or rule |
|---|---|
| Primary and current navigation | `#790b13` with white foreground on filled primary controls |
| Brand accent and selection | `#fff0dc` with burgundy foreground |
| Workspace | `#f8f9fa` |
| Main content | `#1f2937` |
| Cards, forms and tables | White |
| Dividers | `#e5e7eb` |
| Success, warning, error and information | Separate foreground and surface tokens, with readable messages |
| Spacing and borders | 4px increments, 1px dividers |
| Radii | 8px controls, 12px cards, 16px dialogs |
| Motion | 150–200ms transitions and reduced-motion support |

Use locally hosted Be Vietnam Pro with Noto Sans and system sans-serif fallbacks. Use 24/700 for page titles, 20/600 for section titles, 16/600 for card titles, 16/400 for body text, 14/400 for data rows, 14/500 for labels and buttons, and 12/400 for captions. Verify Vietnamese diacritics and contrast at actual foreground and background pairs. Use Lucide for interface icons.

## Buttons

Use a shared button for primary, secondary, outline, ghost, destructive and link variants. Support text, icon with text and icon only. Visual heights are 32px small, 40px default, 48px large and 36px icon. Keep the actual hit area at least 44×44px with clear focus, hover, disabled and pending states.

| Action | Role | Icon | Sample label |
|---|---|---|---|
| Create | Primary | Plus | Thêm mới |
| Save | Primary | Save | Lưu |
| Update | Primary | Check | Cập nhật |
| Edit | Outline | Pencil | Sửa |
| Delete | Destructive | Trash2 | Xóa |
| Cancel | Outline | X | Hủy |
| View | Ghost | Eye | Xem |
| Search | Primary | Search | Tìm kiếm |
| Refresh | Ghost | RefreshCw | Làm mới |
| Import | Outline | Upload | Nhập Excel |
| Export | Outline | Download | Xuất Excel |
| Back | Ghost | ArrowLeft | Quay lại |

Give each action group one prominent primary action. Use a link for navigation and a button for an operation. Give icon-only buttons an accessible name and tooltip that also appears on focus. Confirm destructive changes, and disable repeat submissions while pending.

## Forms and tables

Open create and edit forms in Dialog. Use maximum widths of 400, 560, 800 and 1024px as content grows, with a full-screen option on mobile. Scroll the body while keeping the title and actions visible. Move focus inside, keep it there while open and return it to the trigger or a logical destination. Support Esc and Tab, keep unsaved changes behind a discard confirmation and place Vietnamese errors beside their fields.

Use sticky table headers, optional column visibility and a configurable action toolbar. Row actions belong to their row. Toolbar edit needs one selected row. Toolbar delete needs one selected row unless the feature supports bulk delete. Create, import and export are independent of selection. Use labeled icons on desktop and named icons with tooltips on narrow layouts.

Preserve search, filters, sort and paging in the URL. Apply search and filters before paging. Offer 10, 25, 50 and 100 rows per page, with 25 by default. Display distinct pending, empty and error states. Use local errors for corrections and success toasts for completed writes.
