# Web sign-in and access administration implementation plan

[Approved business spec](spec.business.en.md) · [Business approval](approval-business.json) · [Technical spec](spec.technical.en.md)

## Starting point

The existing application-issued bearer login, Administrator policy and catalog authorization already run in the API. The Access API has no reads for the current access snapshot or administration data. EYMManagement Web already has the workspace shell, shared forms, data tables and generated Axios transport. Its catalog workspaces and Dashboard use fictional demo data. The base Git revision for planning is `8120155`, and the current working tree includes unreleased catalog work from earlier features. Capture the actual baseline before editing source or tests.

## Architecture decision

Two independent design candidates compared a provider-owned access guard with a protected route-leaf loader plus render boundary. Both used the existing Access policies and an additive snapshot and admin read API. The independent design judge preferred the loader boundary because React Router can execute matched loaders in parallel. The selected design checks each protected leaf and starts resource requests only in its admitted descendants. It takes the provider candidate's private per-tab session controller, scoped cache cleanup and coalesced 403 refresh. Role details include the supported and saved grants in the same read, since the editor consumes them together.

## Ordered work

| Unit | Change | Criteria | Exit evidence |
| --- | --- | --- | --- |
| 1 | Add the server-owned current-account access snapshot and the Administrator read projections. Keep existing login and mutation contracts. | AC-01, AC-04, AC-05, AC-06, AC-08, AC-09 | API contract integration tests verify persisted data, policy separation, active-state grant union, redaction, cache headers and HTTP status boundaries. |
| 2 | Export the additive Access OpenAPI contract and generate the web client using the existing runbook. Add a typed feature adapter for verified response shapes and safe error categories. Reject Access redirects at the browser and proxy boundaries. | AC-01, AC-02, AC-04, AC-05, AC-06, AC-09 | Reproducible export and generation, confirmed typed request bodies and status semantics, existing client check, and a credential-safe redirect test showing the redirect receiver receives no request. |
| 3 | Compose tab-local sign-in, current-access bootstrap, protected routing, session expiry and sign-out around the web shell. | AC-01, AC-02, AC-03, AC-09 | Boundary tests for delayed responses, expired sessions, invalid route destinations and 401 versus 403. Browser scenarios cover protected deep links, reload, Back and denied direct entry. |
| 4 | Add Administrator account and role workspaces with server-backed selections, confirmed assignment, and the grant/revoke matrix. Preserve unresolved role-write status across role and route changes within the session. | AC-04, AC-05, AC-06, AC-09 | Tests prove that registration starts role-free, assignment is idempotent, supported grants reflect persisted state, and observations before and after a delayed commit do not resolve an ambiguous write or re-enable edits. |
| 5 | Bind catalog navigation and actions to the exact keys and filter Dashboard contributions. Keep catalog mutations on clearly labeled demo data. | AC-01, AC-03, AC-07, AC-08, AC-09 | Verify each route/function mapping, hidden unauthorized actions and projections, cache invalidation, and representative multi-role revocation with the same session. |
| 6 | Run API, web and generated-contract coverage on the same final snapshot, then complete independent Converge. | AC-01 through AC-09 | Locked test command exits zero, relevant prior locks remain valid or have QA-approved replacements, and an independent reviewer reports the verified final result. |

## Test strategy and feasibility

- API integration tests should exercise real authorization and persistence through the existing SQL Server test fixture. Put feature cases in `tests/EYMManagement.Api.Tests/WebAccess/` if the existing fixture is reusable without edits. Several saved QA locks include the entire `Acceptance` directory and shared project files. Analyze must inspect those locks, including pre-existing missing or stale records, before changing protected inputs. Only QA can approve a replacement. Keep existing regression suites intact.
- Add deterministic web unit and component tests for pending and obsolete sessions, memory-only secrets, deadline handling, supported permission pairs and role mutation reconciliation. Add Chromium end-to-end coverage with controlled Access API responses, using the existing frontend fixture conventions. Keep old catalog and design-system behavior in an explicitly authorized test context. Verify keyboard and responsive operation at 375px, 768px, 1024px and 1440px.
- Configure the feature's combined API and frontend test command and its explicit input paths during Tasks. The suite must cover both server policy and the actual web workflow. Use the pinned .NET SDK, Node 22.22.2 and pnpm 10.32.1. In Verify, run `pnpm --dir src/EYMManagement.Web verify` as well as the locked command if the latter uses a narrower web test selection. Regenerate OpenAPI output from an isolated Development API before validating the live snapshot. Use only isolated test accounts and databases.
- At Tasks, freeze authorized paths and baseline file fingerprints. Checklist, Test, Implement and Converge follow the Hard stage ownership and approval contract. API or security findings require verified fixes before PASS.

## Rollout and rollback

Release the additive API reads and routing support before enabling the protected web build. Rehearse sign-in, an ordinary account with no grants, and an Administrator in an isolated deployment. No data migration is proposed. Roll back the web to a compatible protected build or disable access to the web deployment. An unprotected demo preview must remain separate from any deployment that can reach live Access administration. Treat the Access API as the authority throughout the rollout.
