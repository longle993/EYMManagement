# Technical specification — Frontend foundation

[Approved business spec](spec.business.en.md) · [Technical decisions from clarification](technical-inputs.en.md) · [Implementation plan](plan.en.md)

## Project boundary

Place the browser app in `src/EYMManagement.Web/` with its own Vite and pnpm configuration, committed lockfile and versioned Node and pnpm requirements. Use React, strict TypeScript, React Router, Tailwind CSS and shadcn/ui. Configure the `@/` alias consistently in TypeScript, Vite and test tooling. Vite produces a standalone static SPA. A deployment that enables history routing needs an index fallback for app routes. The existing .NET entry point and runtime API behavior stay outside the frontend foundation.

Use TanStack Query and Table, Axios, React Hook Form and Zod, Lucide, Sonner, Recharts, date-fns where date formatting needs it, and clsx with tailwind-merge for shared class composition. Use ESLint, Prettier, Vitest, React Testing Library and Playwright. Use PascalCase for components, camelCase for functions and `use` for hook prefixes. Avoid explicit `any`. Keep business logic out of presentational components.

```text
src/EYMManagement.Web/
├── public/
├── openapi/                          # Backend document and export provenance
├── scripts/                          # Export, generation checks, quality commands
├── src/
│   ├── App.tsx, main.tsx
│   ├── assets/                       # Fonts, icons and images
│   ├── components/
│   │   ├── ui/, buttons/, forms/, tables/, dialogs/
│   │   └── feedback/, navigation/, widgets/
│   ├── context/                      # Shared UI providers when needed
│   ├── data/mocks/                   # Deterministic fictional seeds
│   ├── features/
│   │   ├── children/                 # Feature UI, hooks, validation, types, service
│   │   └── dashboard/                # Domain widgets and derived data
│   ├── pages/                        # Route-level composition
│   ├── hooks/, layouts/, lib/
│   ├── services/generated/           # Orval-owned files below shared HTTP services
│   ├── styles/, utils/
│   └── config/, constants/, routes/, types/
└── tests/
    ├── unit/, component/, e2e/, fixtures/
    └── contract/                     # Generated client checked via local transport
```

The tree describes ownership. Create directories and dependencies when first used. Keep Vite-owned defaults small. Pages import feature public exports through `index.ts`. Shared UI accepts values and callbacks independent of router, Axios and feature models. Features use shared infrastructure and access another feature through its public interface. Keep generated DTOs inside service boundaries. Shared types need independent consumers to belong at the root.

## Technical contracts

| ID | Business criteria | Observable contract | Verification |
|---|---|---|---|
| TC-01 | AC-01, AC-02, AC-14, AC-20 | The sticky header displays EYM branding and a visible notification and account area. Use accessible horizontal disclosures with cream hover and burgundy active styling. Use hamburger navigation when links no longer fit, including 375px and 768px. Hide unavailable destinations. | Verify header contents, sticky position, desktop dropdowns and mobile navigation, keyboard order, current route indication and viewport overflow at all four approved widths. |
| TC-02 | AC-01, AC-02, AC-03, AC-07, AC-20 | Shared tokens, base button and action presets drive all surfaces. Expose six variants, twelve presets, approved sizes and all three display modes. Use names and tooltips for icon-only buttons. Maintain a 44×44px minimum interactive target at each approved width. | Inspect computed tokens and button target geometry at all four widths, check keyboard focus and names, and exercise disabled and pending examples. |
| TC-03 | AC-04, AC-09, AC-10, AC-16 | The list model parses, validates and serializes search, basic and advanced filters, sort, page and page size. Search is debounced, all filtering and ordering precede slicing, and reload and browser navigation restore valid URL state. A shared table keeps its header visible during vertical scrolling and supports configurable column visibility. | Exercise seeded results across pages, default size 25, valid sizes, invalid params, back and forward, toolbar selection states, vertical scroll and hide/show of an optional column. |
| TC-04 | AC-05, AC-07, AC-08, AC-11, AC-17, AC-18 | Add and edit in dialogs, validate input, confirm deletion and discard, and update the mock repository once per accepted write. Refresh affected data views. Distinguish pending, empty, error and success in Vietnamese. | Exercise validation and focus, cancel and confirm, duplicate save prevention, mutation errors, page and dashboard updates, and reset on document reload. |
| TC-05 | AC-10, AC-16, AC-19, AC-20 | Provide configurable import and export actions alongside row and toolbar controls. Default to labeled icons on desktop and named icon-only actions below 1024px. Import previews fictional data after file selection and applies only the preview on confirmation. Export returns simulated feedback. | Verify the display switch and all accessible action names. Exercise cancel, confirm and export using inert file inputs and assert no file-content read or real API call. |
| TC-06 | AC-02, AC-15, AC-20 | Dashboard supplies four counts, division chart, month calendar, new children and activity. Grid and widget frame are shared. Widgets hide and restore independently with a visible restore control. | Check initial content, independent toggles and layout reflow. Confirm chart data is accessible as text and calendar navigation is usable from the keyboard. |
| TC-07 | AC-06, AC-12 | Authoritative design guidance and task skills govern reuse and new shared controls. `/design-system` is registered and imported only in development. Shared control examples cover approved interaction states. | Verify skill discovery links and showcase coverage. Check the production app falls back to 404 and omits the showcase module. |
| TC-08 | AC-13 | API-owned OpenAPI snapshot drives reproducible Orval Axios generation and an isolated verification using a real generated operation. CI checks both output reproducibility and the current backend contract. The mock routes do not import the sample client. | Generate twice from the same input, exercise the generated paged request with a local transport and the isolated Development API, and compare a fresh API export and generated file tree to committed artifacts. |
| TC-09 | AC-02, AC-05, AC-11, AC-20 | Type checking, lint, build and behavior tests run from the frontend package. Vietnamese not-found, forbidden and unexpected-error presentations are reusable. Portal demo uses no authentication handshake. | Run checks in the plan, exercise unknown app routes and error recovery, and audit the console and network during browser tests. |

## Design system and application shell

- Keep the human-owned design rules in `design-system/eymmanagement/MASTER.md` at the repository root. Use targeted UI UX Pro Max searches as input. The showcase demonstrates the coded rules. Put runtime tokens in `styles/tokens.css`, map semantic names into Tailwind and shadcn/ui, and centralize colors, spacing, typography, shape and motion. Feature modules consume semantic utilities and shared components. Load Vietnamese Be Vietnam Pro locally with license attribution and the agreed fallbacks.
- Use a white 64px header with responsive padding and shell gutters of 24px desktop and 16px mobile. Use `#790b13` for primary and active navigation, `#fff0dc` for brand accent and selection, white for cards and surfaces, `#f8f9fa` for the workspace, `#1f2937` for text and `#e5e7eb` for dividers. Choose distinct semantic danger, information, warning and success tokens and verify their actual foreground pairs. Support visible focus, WCAG AA contrast, reduced motion and no page-level horizontal overflow. A wide table may scroll inside its own region.
- Use a 4px spacing scale, 1px borders, radii of 8px for buttons and fields, 12px for cards and 16px for dialogs, subtle shadows and 150–200ms transitions. Typography size/weight pairs are 24/700 for page titles, 20/600 for sections, 16/600 for cards, 16/400 for body text, 14/400 for tables, 14/500 for buttons and labels, and 12/400 for captions.
- Register Dashboard at `/`, Thiếu nhi at `/children`, and the showcase at `/design-system` during development. Derive navigation and accessible active states from available routes. Provide grouped desktop disclosures and compact mobile navigation from the same data. Display a notification and account area on the right at both sizes, with a fictional account summary and an example notification status. Use burgundy for the active destination and cream for hover. Give interactive items an operable destination or behavior.
- Reuse one base button and the approved action presets. Allow a context to reduce emphasis without changing action intent. Use links for real navigation and buttons for actions. Require an accessible name for icon-only actions and make help available at keyboard focus. Give each action group one prominent primary action.
- Use shared Dialog and AlertDialog primitives with maximum widths of 400, 560, 800 and 1024px for sm, md, lg and xl, and a full-screen option. Keep the title and footer actions in view while the body scrolls independently. Move focus inside on open and return it to a surviving trigger or logical destination on close. Allow Tab navigation and Escape dismissal with dirty-form protection. Enter submits when appropriate. Default focus for destructive confirmation favors the safe action. Associate labels, help and validation with each field.

| Preset | Default variant | Lucide icon |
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

Base variants include primary, secondary, outline, ghost, destructive and link. Visual heights are 32px for small, 40px for default, 48px for large and 36px for icon. Maintain distinct, non-overlapping hit areas measuring at least 44×44px even when the visual treatment is smaller.

## Feature state and interaction

Pages consume one workspace entry per feature. The route registry holds available destinations and supplies the layout with navigation metadata.

```tsx
import { ChildrenWorkspace } from '@/features/children'
import { DashboardWorkspace } from '@/features/dashboard'

export function ChildrenPage() {
  return <ChildrenWorkspace />
}

export function DashboardPage() {
  return <DashboardWorkspace />
}
```

The private children controller wires URL state and data operations. The table renders a controlled view. Its command eligibility can be tested without the feature repository. These signatures sketch the boundaries.

```ts
type PageSize = 10 | 25 | 50 | 100
type ChildListQuery = Readonly<{
  q: string
  division: string | null
  bornFrom: DateOnly | null
  bornTo: DateOnly | null
  sort: ChildSort
  page: number
  pageSize: PageSize
}>

declare function parseChildListQuery(params: URLSearchParams): ChildListQuery
declare function serializeChildListQuery(query: ChildListQuery): URLSearchParams
declare function useChildrenController(): ChildrenViewModel

interface ChildrenDemoService {
  list(query: ChildListQuery, signal: AbortSignal): Promise<ChildPage>
  create(input: ChildDraft): Promise<Child>
  update(id: ChildId, input: ChildDraft): Promise<Child>
  remove(id: ChildId): Promise<void>
  applyImport(preview: FictionalChildPreview): Promise<ImportSummary>
}
```

The sample list owns its query parameters, selection, form commands and mock mutations. The dashboard owns its widget layout and visibility controls. Bootstrap a single QueryClient and one in-memory demo data source per app instance. Use TanStack Query for asynchronous reads and writes. Derive views through query keys and invalidate the affected prefixes after success. Use React Hook Form for form state and Zod for URL input and form validation. Keep selection, modal state and widget visibility local to the relevant surface. Context may provide shared app dependencies or theme when needed.

- Create 100 fictional children with stable reusable IDs. Put domain-facing fixture shapes and verification helpers behind feature service interfaces. Class and division fields shown for demo filtering or charts are fictional metadata. Model date-only fields without UTC date shifts and keep Vietnamese date formatting at the display boundary. Derive child counts, division breakdown and recently added records from the current mock set. Use fixed fictional fixtures for independent counters, calendar and activity. Reload recreates the fixtures without browser storage or real personal data.
- Canonicalize `q`, `division`, `bornFrom`, `bornTo`, `sort`, `page` and `pageSize` before query key creation. Omit defaults in newly written URLs. Reset page on filter, search, sort or size changes. Clamp a now-empty trailing page after writes. Use a 300ms search debounce and cancel pending input updates when navigating away or restoring URL state. Apply sort with a stable ID tie-breaker. An unsupported parameter falls back to its default.
- Use a controlled TanStack Table with row IDs. Keep its header sticky within the table scroll area. Allow configured optional columns to hide and show while keeping identity and necessary actions available. Keep basic and advanced filter controls composable. The sample can use division as a basic filter and fictional date-of-birth range as an advanced filter, applied before paging and preserved in the URL. Pin the action column in views which need it. Clear page-scoped selection when the canonical query changes and remove deleted IDs after saves. Preserve row-level actions. A selection toolbar uses the approved zero, one and multiple-row rules. The children sample exercises single deletion and may select multiple rows with bulk deletion disabled. An explicit capability is required to expose bulk deletion. Keep edit/delete dialog targets stable when filters change.
- Provide inline field validation and a single pending save action using both disabled feedback and a submission guard. Let a failed save retain fields and report the failure near the action. Provide cancellation of simulated import without mutation. After import confirmation, apply only the displayed sample rows and update the list. Simulated export acknowledges the selected view without file generation. Loading, empty, error and success examples must be reachable deterministically in tests and the development showcase.
- Compose the dashboard from a shared widget grid and frame plus feature-owned statistic, Recharts, calendar, recent-child and activity bodies. Let views reflow down to one column. Use keyboard-accessible hide and restore controls in the dashboard and keep the restore control reachable when all widgets are hidden.

## API export and generator

The [API startup](../../../src/EYMManagement.Api/Program.cs) serves the Development contract described in the [API runbook](../../../src/EYMManagement.Api/README.md). Runtime startup prepares SQL Server and Identity before the document is served. Build-time emission also executes startup logic according to the [ASP.NET Core OpenAPI documentation](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/minimal-apis/openapi?view=aspnetcore-10.0). The foundation uses a Development runtime export in an isolated configured environment.

1. Export `GET /openapi/v1.json` from a known local or CI Development API instance. Validate that the response is an OpenAPI document. Save a canonical UTF-8 snapshot in `openapi/v1.json` with provenance describing the source command and normalization. Normalize serialization and environment-specific server URLs deterministically. Preserve semantic content, array order and schema references. Reject unexpected external references.
2. Pin Orval and run `pnpm api:generate` offline from the snapshot. Configure Axios output grouped by tags with generated schemas separated. If the API omits an operation ID, supply a deterministic method-plus-path name in the generator input transform and reject name collisions. Do not require server endpoint renames. Route generated calls through a shared Axios mutator with body unwrapping, cancellation and typed error normalization. See [Orval output and custom mutator configuration](https://orval.dev/docs/reference/configuration/output/).
3. Start verification with `GET /api/catalog/children/paged`. It accepts `page` and `pageSize` and returns `items`, `page`, `pageSize` and `totalCount`. The generated client sample uses that contract via an isolated feature service and local Axios test transport. Verify missing or erroneous responses through the error boundary of the service. The demo list supports search and filtering in the mock model. The contract test does not assert those operations on the server.
4. Regenerate in an isolated temporary output directory and compare relative paths and bytes with the checked-in generated tree. A dedicated CI job provisions isolated SQL Server and Development configuration, re-exports from the backend revision and compares the canonical snapshot, then verifies generation. In the same job, run the generated paged read against that instance from Node with a test account granted child view permission. Pass a test bearer token only to that process and validate the returned paging shape. Include both drift checks so a stale snapshot and a stale generated file each fail independently. Keep the repeatable frontend build independent of backend startup.

Keep generated request and response types out of view imports and avoid handwritten replacements. Use validated domain data behind feature interfaces and keep business validation separate from OpenAPI types. Normalize known ProblemDetails fields at the HTTP boundary and expose safe error categories and messages in the UI. Future live authorization and Excel integration need their own verification of bearer, permissions, paging capabilities and binary or preview responses.
