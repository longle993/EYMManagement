# Business spec — Frontend foundation

## Outcome and scope

Internal administrators, catechists and youth leaders need a consistent Vietnamese interface for everyday administrative tasks. Desktop is the primary setting. The same tasks must be usable on tablets and phones and with a keyboard.

The foundation includes a common page layout, shared controls, a development-only design system showcase, a dashboard and a sample children’s list. Contributors use project rules and task-specific skills to reuse existing controls and add new shared components to the showcase.

The integration handoff includes generating and verifying a sample client from the API’s OpenAPI description. The screens use fictional data independently of that client. Their capabilities do not imply corresponding live API support. Authentication and enforcement of real role permissions are deferred.

## Rules and examples

### Layout and identity

- Use a modern, minimal administrative style that reflects the Catholic EYM identity. Light mode is the default. Dark mode is planned for later.
- Follow the TopCV reference with a sticky white header, EYM logo on the left, horizontal dropdown menus, and a notification and account area on the right. Use burgundy for active navigation and cream on hover. Use a hamburger menu on mobile. Omit a fixed sidebar.
- Organize navigation under Overview, Catalog, Management, Teaching, Reports and System. Show only available functions and use Vietnamese labels.
- Use Be Vietnam Pro and shared design tokens. Use burgundy `#790b13` for primary actions and active navigation, cream `#fff0dc` for brand accents and selection, white for forms, tables and cards, `#f8f9fa` for the workspace and `#1f2937` for text. Use separate colors for status feedback.

### Dashboard

Show counts for children, catechists, classes and lessons this week. Include a chart of children by division, a monthly lesson calendar, a table of new children and recent activity. Users can hide and restore individual widgets. Dragging, resizing and saving personal layouts are outside scope.

### Actions and feedback

- Provide six visual roles (primary, secondary, outline, ghost, destructive and link) and twelve action presets (create, edit, delete, save, cancel, search, import, export, refresh, view, update and back). Allow at most one prominent action per group.
- Support text, icon with text, and icon alone. Show interaction, disabled and loading states. Give buttons a touch target of at least 44 × 44 pixels. Icon-only buttons require an accessible name and tooltip.
- Open create and edit forms in modal dialogs sized to their content, with a full-screen option on mobile. Keep actions visible as the body scrolls. Warn before discarding unsaved changes and prevent duplicate saves.
- Confirm destructive actions before applying them. Give Vietnamese feedback through inline validation, error messages, success toasts and confirmation prompts. Show skeleton placeholders and loading indicators while users wait.

### Lists and sample workflow

- Provide a configurable, responsive table with a sticky header, column visibility controls and row selection where supported. Include search after a brief typing pause, filters, sorting and page sizes of 10, 25 (default), 50 and 100. Preserve search, filters, sort and pagination in the URL.
- Provide row-level edit and delete actions and a selection toolbar. Edit one record at a time. Allow bulk deletion only on lists that support it. Create, import and export work independently of selection. Use icons with labels on desktop and icon-only controls in narrow spaces.
- Start with about 100 fictional children. Changes persist in memory across navigation. Reloading restores the original sample. Simulate Excel import through file selection, preview and confirmation. Simulate export without processing real files.
- For example, a catechist searches for a child whose record starts on a later page. Search, filters and sorting apply to the full fictional dataset before pagination. The catechist opens the matching record in a dialog, corrects an invalid entry and receives a success message after saving.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | A user opens the sample on desktop | They navigate the workspace | A horizontal menu sits above the content without a fixed sidebar. Vietnamese labels use Be Vietnam Pro and the agreed light palette. |
| AC-02 | The viewport is 375, 768, 1024 or 1440 pixels wide | A user navigates, checks the dashboard and completes list and form tasks by keyboard | Controls remain reachable, focus is visible, button targets measure at least 44 × 44 pixels and the tasks run without runtime errors. |
| AC-03 | A contributor opens the showcase in development | They compare button examples | All six visual roles and twelve presets are identifiable. Examples cover text, icon with text, icon alone, interaction, disabled and loading states. |
| AC-04 | Matching fictional records span multiple pages | A user searches, filters, sorts and changes pages | Search waits for a typing pause. The page shows its slice of all matching records in the chosen order. |
| AC-05 | A user creates or edits a fictional child | They submit invalid data, correct it and save in the dialog | Inline Vietnamese feedback identifies the invalid entry. The valid change appears in the list with a Vietnamese success toast. |
| AC-06 | A contributor prepares another screen | They consult the project rules and the skill for their task | They can identify the layout, controls and design conventions to reuse. Each new shared component has a showcase example. |
| AC-07 | A user inspects an action group | They focus or hover over an icon-only button | A tooltip explains the action, the button has an accessible name and at most one action in the group is prominent. |
| AC-08 | A user requests deletion of a fictional record | They cancel or confirm the Vietnamese prompt | Cancellation preserves the record. Confirmation removes it from the sample and shows a success toast. |
| AC-09 | A user opens a fresh list | They change its settings and reopen the resulting URL | The default size is 25 with 10, 50 and 100 also available. The URL restores search, filters, order, page and page size. |
| AC-10 | A configured table has enough rows to scroll | A user scrolls, changes column visibility and inspects the controls | The header stays visible, columns reflect their choices, configured selection is available and create, edit, delete, import and export are identifiable. |
| AC-11 | The list is loading, returns no matches or fails | A user observes each state | Loading shows placeholders or progress, no matches show an empty state and failure shows a distinct Vietnamese error. |
| AC-12 | A contributor checks the showcase | They compare development and production access | The showcase is available only in development. |
| AC-13 | The API description is available | A contributor reviews the integration handoff and exercises the sample | The handoff demonstrates successful sample client generation and verification. The screens read and change only fictional data. |
| AC-14 | A user scrolls and opens navigation | They inspect desktop dropdowns or the mobile hamburger menu | The white header stays visible with the logo at left and notification and account area at right. Available destinations are grouped as specified. Unavailable functions are hidden. |
| AC-15 | A user opens the fictional dashboard | They inspect the four counts, chart, calendar, new children and activity, then hide and restore one widget | All specified widgets display sample content. Toggling one leaves the others visible. |
| AC-16 | A list offers row actions and a toolbar | A user selects zero, one or several rows | Create, import and export stay available. Row actions target their own record. Toolbar edit requires one selection. Delete requires one or more selections and allows several only where supported. |
| AC-17 | A user opens a long form | They scroll and use Tab, Enter and Escape | Actions stay visible. Focus moves within the dialog, Enter activates the relevant action and Escape requests closure. Unsaved edits trigger a warning. Repeated saves while busy produce one change. |
| AC-18 | A user changes a fictional record | They navigate away, return, then reload | The change survives navigation. Reload restores the initial dataset of about 100 children. |
| AC-19 | A user tries Excel import or export | They select a file for import or request export | Import previews fictional rows before confirmation. Export reports a simulated result. Neither action processes real file contents. |
| AC-20 | A user compares the dashboard, list and dialogs | They switch between desktop and narrow layouts | Typography, colors, controls and feedback remain consistent. Table actions switch from labeled icons to accessible icons. Mobile dialogs can fill the screen. |
