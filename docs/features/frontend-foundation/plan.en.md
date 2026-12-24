# Implementation plan — Frontend foundation

[Approved business spec](spec.business.en.md) · [Technical specification](spec.technical.en.md)

## Grounding

The checkout at `1ef5fb341afbca99939266e13a38b5a42ad6e318` has four .NET projects and no web app or current Graphify graph. Source inspection traced startup, endpoint mapping and transport contracts. [Program.cs](../../../src/EYMManagement.Api/Program.cs) builds the API with configured JWT and SQL Server, initializes the catalog, provisions access and then exposes OpenAPI in Development. [CatalogEndpoints.cs](../../../src/EYMManagement.Api/Catalog/CatalogEndpoints.cs) mounts authorized catalog handlers. [ChildEndpoints.cs](../../../src/EYMManagement.Api/Catalog/Children/ChildEndpoints.cs) accepts paging with `page` and `pageSize`, returns the response directly and protects the operation with child view permission. [ChildRequests.cs](../../../src/EYMManagement.Api/Catalog/Children/ChildRequests.cs) shows that draft feature filters and groupings are outside the existing child wire contract. [HttpContractTests.cs](../../../tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs) exercises Development contract availability and metadata.

## Architecture decision

P-Stack Architect and Arena compared two designs with independent candidate contexts and a separate judge. Both preserve the approved interaction and keep the API generation boundary outside the example pages.

| Shape | Behavior fit | Public interface | Testability | Reuse across lists | Scope risk | Total |
|---|---|---|---|---|---|---|
| Feature workspaces with private controllers | 5 | 5 | 5 | 3 | 5 | 23 |
| Shared resource screen with generic bindings | 5 | 3 | 4 | 5 | 3 | 20 |

Select the feature workspace design as the judge recommended. It presents one entry per route and keeps form and data rules with their feature. Shared table and dialog components receive controlled values and commands. Adopt the candidate resource design's route registry, reusable query parsing mechanics and action eligibility rules. Keep the editor and resource binding private to the children workspace until additional lists demonstrate shared requirements. This costs some feature-level wiring. It leaves future feature forms free to vary without extending a universal resource contract.

## Delivery sequence

| Order | Deliverable and expected paths | Criteria | Verification |
|---|---|---|---|
| 1 | Establish the standalone web package, app entry, router, layout, tokens, assets and shared primitives under `src/EYMManagement.Web`. Add only documented, used tooling. | TC-01, TC-02, TC-09 | Pin Node and pnpm versions, install from the frozen lockfile, run typecheck, lint and build. Check the notification and account area, sticky header, cream hover, dropdowns, mobile menu, keyboard navigation and 44×44px button targets at all four widths. |
| 2 | Implement read-only sample list in `features/children`, fixtures in `data/mocks` and generic table primitives. Implement canonical URL state, query keys, stable sort, full-seed filtering, paging, sticky headers, column visibility and toolbar availability. | TC-03, TC-04 | Test a result starting beyond page one, back/forward, invalid parameters, debounce cancellation, basic and advanced filter restoration, defaults and alternate page sizes, column changes and header visibility while scrolling, loading, empty and error. |
| 3 | Complete sample CRUD, shared forms and dialogs, action presets and simulated import/export. Keep the generated client out of the mock route. | TC-02, TC-04, TC-05 | Exercise bad input, cancel and confirm, pending saves, failure recovery, row and toolbar actions, refresh of derived data and in-memory reset behavior. Check desktop labeled icons and narrow icon-only actions with accessible names. Confirm the footer stays visible while long desktop and full-screen mobile dialogs scroll. |
| 4 | Deliver Dashboard with widget frames and grid, Recharts, calendar, list and activity. Add development showcase from the same shared controls. | TC-06, TC-07, TC-09 | Check all specified widgets and independent toggles. Verify view changes after writes, live region feedback, production showcase exclusion and fallback pages. |
| 5 | Add OpenAPI export script, pinned Orval config, generated client and isolated transport tests in the web package. Configure CI for backend export and frontend verification. | TC-08 | Run a captured contract generation twice, check generated additions and removals, inspect paged request and response, and prove that a backend drift and an output edit each fail CI. |
| 6 | Document design rules, frontend workflow bindings and package commands. Verify feature guidance points to the same implementation and token names. | TC-01, TC-02, TC-07, TC-09 | Walk through the documented sequence from a clean checkout. Check skill discovery and trigger coverage for each named frontend task, all internal links and frontend quality commands. |

The OpenAPI work can proceed independently of sample UI after package setup. Before stage 6, Analyze and Tasks will identify exact baseline paths and applicable locks, then the independent Checklist and QA stages will verify the test design and authorize the test lock. Production and scaffold work end up in Implement.

## Skills and rule placement

Keep baseline frontend instructions in a scoped `src/EYMManagement.Web/AGENTS.md`. Add repository pointers in root `AGENTS.md`, `MAP.md` and `workflow/SKILLS.md`. Document technical context in `docs/context/technical/frontend.en.md`. Use `design-system/eymmanagement/MASTER.md` as the central design reference. Pair it with the existing UI UX Pro Max package through a project entry point that points to the installed upstream skill and defines EYM inputs and precedence. The up-to-date shared code and token files are the runtime source. Use the dev showcase for working examples.

| Trigger | Skill entry under `.agents/skills/` | Required evidence or output |
|---|---|---|
| New UI direction or application layout | `ui-ux-pro-max` and `frontend-design-system` | Targeted research reconciled with approved typography, brand tokens, interaction and layout rules. |
| New module or layer decision | `frontend-architecture` and `frontend-feature` | Ownership, one public feature boundary, route and query responsibilities, and reusable UI verification. |
| New or changed shared control | `frontend-component` | Existing control lookup, reuse decision, accessible props and a showcase example for shared controls. |
| Form or validation | `frontend-form` | Form schema, inline feedback, focus, dirty dismissal and duplicate-submit coverage. |
| List or table | `frontend-data-table` | Column and action config, page/selection behavior and explicit server versus mock capabilities. |
| Contract export or API integration | `frontend-api` | Generated types and transport, feature adapter, safe errors and drift verification. |
| Review or final verification | `frontend-review` | Evidence for responsive states, keyboard, design consistency, tests, console and API checks. |

Each skill uses an English `SKILL.md` with trigger, inputs, scope, instructions and verification. References point to canonical rules. Reuse the project’s client adapters and shared discovery paths for Codex, Claude Code and Cursor. Design and implementation skill selection follows the active workflow stage and does not replace independent approvals.

## Test strategy and feasibility

| Command run from the web package | Evidence |
|---|---|
| `pnpm install --frozen-lockfile` | Versioned toolchain and repeatable dependency graph. |
| `pnpm typecheck`, `pnpm lint`, `pnpm build` | Strict TS including generated clients, lint and production SPA build. |
| `pnpm test:unit` | Vitest and React Testing Library coverage of URL, fixture service, query refresh, row capabilities, widgets and shared control behavior. Include offline generated HTTP shape tests. |
| `pnpm test:e2e` | Playwright for navigation, dashboard, list-to-edit, create/delete, mock import/export, errors and reload. Use 375, 768, 1024 and 1440 CSS pixels and keyboard paths. Check production exclusion and no runtime or unexpected live-API network activity. |
| `pnpm api:export`, `pnpm api:generate`, `pnpm api:check`, `pnpm api:verify` | Export and normalize same-revision Development contract, reproduce generated output from the committed input, fail on snapshot or generated-tree drift, and exercise the generated paged read from Node. Commands that reach the API receive an explicit base URL for the isolated instance. |
| `pnpm verify` | Local and ordinary frontend CI aggregation of typecheck, lint, build, unit/component and E2E tests plus offline generated-tree drift. |

Use feature-specific workflow test settings in `workflow.project.json` without changing existing feature settings. The proposed locked command from the repository root is `pnpm --dir src/EYMManagement.Web test:acceptance`, running unit, component and core browser tests with test settings. Lock explicit test roots, fixtures, configuration, test scripts and dependency pins. Choose exact test paths during Tasks, verify any affected existing locks before editing and have QA approve the Test baseline separately. Do not include build outputs or production source trees in the test path selection.

Reserve production-build assertions and full browser coverage for the verified implementation. Before that, make planned tests runnable with the minimum test-only harness, report expected failures for absent behavior and record any passing tests for existing behavior. TypeScript checking uses a dedicated command in addition to Vite build. The available Node 22.22.2 meets the published baseline for Vite 8, while the chosen pinned package set still needs install validation. See [Vite 8 requirements](https://vite.dev/blog/announcing-vite8.html).

Run normal web checks on a CI runner with pinned Node/pnpm and installed Playwright browsers. The backend drift job requires a disposable SQL Server database, .NET SDK from `global.json`, Development mode, and test-only application configuration for JWT and bootstrap. Use a repository-native CI workflow or add a narrow frontend job after verifying the host and runner support. Report provisioning failures as failures of that job. Avoid using a stale snapshot as evidence that the backend still matches. Validate package versions and generated signatures against the pinned toolchain in the first authorized build.
