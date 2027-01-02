# Baseline verification — Frontend operations follow-up

These commands ran against the working tree before feature tests or production edits. Git base `c3edcd8cf895a61779c38ad77019b5781fa9eb3d` and the [authorized path manifest](baseline-paths.json) identify the initial source state. The generated client includes the existing unpublished Backend Operations Follow-up dependency.

| Command | Result |
|---|---|
| `workflow/scripts/Verify-Workflow.ps1 CheckApprovals frontend-operations-followup` | Exit 0. The Business and Plan approval inputs match their recorded fingerprints. |
| `pnpm --dir src/EYMManagement.Web test:acceptance` | Exit 0 with Node 22.22.2 and pnpm 10.32.1. Vitest ran 139 tests across 33 files. Playwright ran 68 tests. All passed. |
| `pnpm --dir src/EYMManagement.Web api:check` | Exit 0 using the local OpenAPI snapshot. Orval regenerated and verified 118 files. |

The OpenAPI check used the checked-in working-tree snapshot. A live export comparison and acceptance evidence for the new workflows belong to later stages.
