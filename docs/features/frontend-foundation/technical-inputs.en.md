# Frontend foundation — inputs for technical planning

These notes preserve the user's decisions through Q33 for the technical spec after business approval. They do not authorize implementation.

## Project and tooling

- **Q7** Place the independently built web app at `src/EYMManagement.Web/` alongside the .NET projects. The API supplies the Swagger/OpenAPI contract for frontend consumption.
- **Q8–Q9** Use React, Vite, strict TypeScript, Tailwind CSS, shadcn/ui, React Router, TanStack Query and Table, Axios, React Hook Form, Zod, Lucide React, Sonner, date-fns, clsx and tailwind-merge. Use pnpm, ESLint, Prettier, Vitest, React Testing Library and Playwright. Add dependencies when used.
- **Q10** TanStack Query owns remote data. Use Context for shared session, theme and layout state where needed, React Hook Form for forms, URL search parameters for list state and local React state for local interactions. Revisit Zustand only if shared state complexity warrants it.

## Code organization

- **Q11** Under the web app's `src/`, reserve `assets/`, `components/`, `context/`, `data/`, `features/`, `pages/`, `hooks/`, `layouts/`, `lib/`, `services/`, `styles/`, `utils/`, `config/`, `constants/`, `routes/` and `types/`. Use `App.tsx` and `main.tsx` as entry points. Create folders as content appears.
- **Q11** Pages compose features. A feature may own components, hooks, services, schemas, types, utilities, query keys and an `index.ts` public entry point. Other features consume public exports. Shared HTTP infrastructure lives in root services. Keep fictional fixtures under `data/mocks/`.
- **Q12** Require shared layout, button, form, table, dialog, feedback, filter and navigation components. Use a single base button with action-specific defaults. Reserve permission guards for actual access integration.
- **Q13** Route data through feature hooks, TanStack Query, feature services and the shared HTTP client. Keep Axios outside components. Centralize error handling, type request and response contracts, group keys by feature and refresh affected cache entries after writes. Use mock services for the sample.

## Guidance and examples

- **Q14** Provide project skills for UI UX Pro Max, frontend architecture, design system, components, features, API, forms, data tables and review. Integrate with the existing shared workflow for Codex, Claude Code and Cursor. Keep a single authoritative source for each rule.
- **Q15** Use a fictional children management example and a design system showcase to demonstrate the shared conventions.

## Contract generation

- **Q16** Use `pnpm api:generate` with Orval to generate TypeScript models, request and response types and an Axios client from the API's OpenAPI document. Place generated models and endpoint groups in `src/services/generated/`. Keep the shared Axios instance and error handler outside that directory. Feature services consume the generated client, and feature hooks own TanStack Query behavior.
- Do not edit generated files, redeclare generated DTOs or embed endpoint URLs in components. Keep business validation separate where schemas are incomplete. Include contract drift checks in CI. Verify the generation path with a sample API during foundation work. The sample screens continue to use fictional data.

## Navigation and design

- **Q17** The supplied TopCV reference establishes the navigation pattern. Use a horizontal header menu above a workspace that can host dashboard, table and calendar widgets. This supersedes the left sidebar proposal, including its width and collapsed states. Preserve EYM branding.
- **Q18** Use locally hosted Be Vietnam Pro with Noto Sans and system sans-serif fallbacks. Typography in pixels and weight: page title 24/700, section title 20/600, card title 16/600, body 16/400, table 14/400, buttons and form labels 14/500, captions 12/400.
- **Q19** Use semantic color tokens. Primary is `#790b13` on white or with white text. Secondary is `#fff0dc` with burgundy text. Use `#f8f9fa` for the workspace, `#1f2937` for text, white for cards and `#e5e7eb` for dividers. Keep raw colors out of feature components. Use a 4px spacing scale, 1px borders, 8px button and input radii, 12px card radii, 16px dialog radii, subtle shadows, 150–200ms transitions and Lucide icons.

## Shared interaction patterns

- **Q20** Button heights are 32px small, 40px default, 48px large and 36px icon-only. Provide at least 44×44px touch targets. Include hover, visible focus, disabled and pending states, guard against double submission, and give icon-only buttons accessible names and tooltips. Highlight one primary action per group.

| Action | Visual role | Lucide icon |
|---|---|---|
| Create | Primary | Plus |
| Save | Primary | Save |
| Update | Primary | Check |
| Edit | Outline | Pencil |
| Delete | Destructive | Trash2 |
| Cancel | Outline | X |
| View | Ghost | Eye |
| Search | Primary | Search |
| Refresh | Ghost | RefreshCw |
| Import | Outline | Upload |
| Export | Outline | Download |
| Back | Ghost | ArrowLeft |

- **Q21** Open create and edit forms in a modal Dialog, including the children example. Show field errors inline, warn on discarding changes and support keyboard operation. Confirm deletion separately.
- **Q22** Provide configurable table controls for create, delete, edit, import and export, with icons and optional visible labels. Support debounced search, basic and advanced filters, sorting, column visibility, sticky headers, optional pinned actions and multi-selection when supported. Offer page sizes 10, 25 (default), 50 and 100. Synchronize search, filters and paging with the URL. Apply mock search, filtering and ordering to the full sample before pagination.
- **Q23** Use Vietnamese feedback. Show success toasts, field validation, error toasts or inline alerts, confirmation dialogs, empty states, loading skeletons, pending buttons, 403/404 pages and an error boundary. Access enforcement remains deferred.
- **Q24** Keep the interactive `/design-system` showcase development-only. Cover foundations, controls, lists, form and confirmation patterns, loading, empty, error and disabled states.

## Workspace and sample behavior

- **Q25** Use a sticky white header with the EYM logo on the left, horizontal dropdown navigation in the middle and a notification and account area on the right. Use burgundy for the active menu and cream for hover. Collapse navigation into a hamburger menu on phones. Hide unavailable destinations and empty groups.

| Planned group | Destinations |
|---|---|
| Overview | Dashboard |
| Catalog | Academic years, divisions, classrooms |
| Management | Children, catechists, assignments |
| Teaching | Lesson calendar, teaching schedule |
| Reports | Statistics |
| System | Accounts, roles, permissions |

- **Q26–Q27** Let users hide and restore individual dashboard widgets. Dragging, resizing and saved personal layouts are outside this foundation. Use a shared widget grid, container and header, with statistics, chart, calendar, table and activity variants. Show four counts (children, catechists, classrooms, lessons this week), children by division using Recharts, a monthly lesson calendar, newly added children and recent activity. Use fictional data throughout.
- **Q28** Combine row-level edit and delete with selection-based toolbar actions. Support `icon-label`, `icon` and `label` display modes. Default to icons with labels on desktop and prioritize icons on small screens. Row actions target their own record.

| Selected rows | Toolbar edit | Toolbar delete | Create, import, export |
|---|---|---|---|
| None | Disabled | Disabled | Available |
| One | Enabled | Enabled | Available |
| Multiple | Disabled | Only when bulk deletion is supported | Available |

- **Q29** Use dialog maximum widths of 400px (sm), 560px (md), 800px (lg) and 1024px (xl), with a full-screen option on mobile or for special forms. Provide a title and close control, a scrollable body and a fixed action footer. Keep focus in the dialog while open and return it to the trigger on close. Support Tab, Escape and Enter where applicable. Warn before discarding edits and prevent duplicate saves.
- **Q30** Seed roughly 100 fictional children. Preserve in-memory changes while navigating and restore the seed on page reload. Simulate file selection, preview and confirmation for import and simulate export. Defer actual Excel processing to live integration.

## Engineering rules and verification

- **Q31** Enable strict TypeScript and avoid `any`. Use PascalCase for components, camelCase for functions, a `use` prefix for hooks and the `@/` import alias. Keep business rules separate from presentation. Apply the component, service, state, validation and design rules above. Enforce machine-checkable conventions with TypeScript and ESLint.
- **Q32** Link the skill selection rules from the root instructions, project map and existing workflow. Select UI UX Pro Max and the design system skill for new designs, architecture and feature skills for modules, and the relevant component, form, data table, API or review skill for each task. Check existing controls and the design system before adding a component. Document new shared controls in the showcase.
- **Q33** Require type checking, lint, production build, unit and component tests, end-to-end checks for core flows and an OpenAPI client drift check. Verify keyboard use, loading, empty, failure and success states, design consistency and the absence of runtime console errors. Check layouts at 375, 768, 1024 and 1440 CSS pixels.

## Repository facts for clarification

At revision `1ef5fb341afbca99939266e13a38b5a42ad6e318`, [API startup](../../../src/EYMManagement.Api/Program.cs) maps OpenAPI in Development. The [API runbook](../../../src/EYMManagement.Api/README.md) identifies `/openapi/v1.json`. The [children page endpoint](../../../src/EYMManagement.Api/Catalog/Children/ChildEndpoints.cs) accepts [page and pageSize](../../../src/EYMManagement.Api/Catalog/CatalogPageRequest.cs). Search and additional filtering in the sample must remain distinguishable from supported server operations.
