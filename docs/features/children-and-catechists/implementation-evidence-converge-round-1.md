# Implementation evidence — Children and catechists (Stage 7, final verification)

[Business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md) · [Implementation plan](plan.en.md) · [Tasks](tasks.md) · [Test lock](test-lock.json) · [Test replacement evidence](test-replacement-evidence.md) · [Before-state manifest](before-state.manifest.json) · [After-state manifest](after-state.manifest.json) · [Earlier initial-lock evidence](implementation-evidence-initial-lock.md)

**Status: green.** The exact configured full command exits `0` with 461 passed, 0 failed, 0 skipped, on the reviewed 45-path state under the QA-approved replacement lock. Nothing changed during verification.

## Tested state and lock

- Profile `spec-driven-workflow-mixed`; base revision `f19b34d2f78e91a850139d29157770e8a71e81cd` plus the uncommitted reviewed paths. This run changed no source, test, lock, config or Git state and wrote only this file.
- Replacement lock `test-lock.json` SHA-256 `7BF2CCA26E97F4BBD3C5A0AF08E2D6F683C074B8227B09C626105F797A8260A1` (QA-approved reviewed digest `A68278A599FF2D0FE3AF346668C37A1355E133A1DB83CF6173E989F0428F107E`, evidence `test-replacement-evidence.md` SHA-256 `81C54D277DB2E246644CD1B0446C9B34E9CDBB1D38E63A2D9BF365171F041FF7`). Identical before and after.
- [After-state manifest](after-state.manifest.json) SHA-256 `C94D93FE9B30B71A6F0A167EDCC38585955EBBA6350728BCD993FF2EE78A71B5` (45 paths); [before-state manifest](before-state.manifest.json) SHA-256 `5B4AD9DCE981C2A5E2DD1B465F3905E9916617BDC986E34AC12B4B0AAFBB4EF3`.
- All 45 manifest paths were hashed (SHA-256) before and after the run and compared with the manifest: **0 differences both times**. Aggregate of sorted `path hash` lines (UTF-8, LF-joined, manifest order) `B9AF4E22A5BA4C92ED592FB79D62D105E852589E5DC214EF3151DA651064D5C7`, identical before and after. `git status --short` reported the same 63 entries before and after.

## Verification sequence

All workflow checks ran through `$env:TEMP/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe -NoProfile -File workflow/scripts/Verify-Workflow.ps1 -Action <A> -FeatureId children-and-catechists`.

| Step | Time (UTC+7) | Result |
| --- | --- | --- |
| Verify 45 hashes | 09:48:03 | 0 differences |
| `CheckApprovals` | 09:48:03 | `CheckApprovals passed for children-and-catechists.` exit `0` |
| `CheckTestLock` | 09:48:03 | `CheckTestLock passed for children-and-catechists.` exit `0` |
| Full test command | 09:48:09 – 09:49:50 | exit `0` (below) |
| Verify 45 hashes | after run | 0 differences, same aggregate |
| `CheckApprovals` | after run | passed, exit `0` |
| `CheckTestLock` | after run | passed, exit `0`; lock SHA unchanged |

## Exact full command

`dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`

Result: exit `0`; `Passed!  - Failed: 0, Passed: 461, Skipped: 0, Total: 461, Duration: 1 m 36 s - EYMManagement.Api.Tests.dll (net10.0)`; command wall time 1 m 41.5 s. Full output was captured to a temporary file outside the repository; only the summary above is recorded (no secrets or connection data). The captured output contained no compiler warnings or errors. (The earlier replacement run reported the pre-existing `CS8631` at `HttpContractTests.cs(358,13)`; it did not appear here, consistent with an up-to-date incremental build of unchanged files.)

## Earlier evidence, distinguished from this run

| Run | Lock | Result | Source |
| --- | --- | --- | --- |
| Initial lock (earlier Stage 7) | `AC90EF50…D92E` inputs | exit `1`, 460 passed / 1 failed of 461: `Fresh_database_records_both_migrations_in_order_and_creates_the_feature_schema` raised `SqlException 451` (collation conflict in a locked foreign-key metadata query) | [implementation-evidence-initial-lock.md](implementation-evidence-initial-lock.md) |
| Replacement candidate (Stage 6) | not yet locked | exit `0`, 461 passed; only two SQL projection strings changed with `COLLATE DATABASE_DEFAULT` | [test-replacement-evidence.md](test-replacement-evidence.md) |
| **This run (final Stage 7)** | replacement lock `7BF2CCA2…60A1` | exit `0`, 461 passed, 0 failed | this file |

The migration-metadata checks (28 feature columns and types, `PK_CatechistAssignments` on `ClassroomId, CatechistId`, non-unique `IX_CatechistAssignments_CatechistId`, two `NO_ACTION` foreign keys, no unique non-primary index on `Children`/`Catechists`, unchanged triggers) were run out of band in the initial-lock evidence against a scratch LocalDB database. They are carried forward as earlier evidence only. In this run the same assertions are exercised by the previously failing locked test, which now passes.

## Task and criterion evidence (carried forward, now confirmed by the green run)

| Task | Evidence |
| --- | --- |
| T2 relational model and migration | Three audited entities, `CatalogModel` mapping, additive migration `20261213000000_AddChildrenAndCatechists` (generated with repo-local `dotnet-ef` 10.0.16, snapshot updated, `has-pending-model-changes` reported none in the earlier run; initial migration untouched; `Down` drops assignments, children, catechists). Fresh, predecessor-upgrade, restart and second-host tests pass, including the fixed fresh-database test. |
| T3 person CRUD | `PersonCatalogTests` pass: both CRUD flows, `Location`, accents/trimming, optional clears, phone and date boundaries (Vietnam midnight with frozen clock), binding vs validation, nil and missing routes, duplicates, canonical-UUID tiebreak. |
| T4 staffing, restrictive deletes, provider mappings | `CatechistAssignmentTests` and the provider tests in `ChildrenAndCatechistsPersistenceTests` pass: pair key `2627` to `duplicate_assignment`, insert `547` to field `400`, parent delete `547` to `resource_in_use`, vanished rows `404`, cancellation, unrelated `2627` stays safe `500`, rollback, simultaneous duplicate adds, writer-gate orders. |
| T5 privacy, audit, restart | `HttpContractTests` (10 request-log targets, safe envelopes, Development OpenAPI contracts) and `AuthorizationTests` pass. |

Criterion to evidence: AC-01 / TC-01 `AuthorizationTests` and log targets; AC-02–AC-08 / TC-02–04 `PersonCatalogTests`; AC-09–AC-15 / TC-05–07 `CatechistAssignmentTests` and persistence mapping/concurrency tests; TC-08 `HttpContractTests`, `PersistenceTests`, `SqlServerConfigurationTests` and the migration tests. No assertion group is blocked any longer.

## Implementation notes and caveats (carried forward)

- Request logs: `Program.cs` logs `RouteEndpoint.RoutePattern.RawText` with a terminal `/` trimmed; no matched endpoint yields exactly `unmatched`. The `Path` property name is unchanged.
- `Catechists` is mapped with `UseSqlOutputClause(false)` so the restrictive foreign-key error surfaces at command execution. This changes only the generated delete command, not the schema.
- `resource_in_use` problem title is now the generic "The resource is still in use." because it also covers assignments; `duplicate_assignment` has its own safe title.
- Phone rule is a single-pass state machine in `PersonCatalogValues.IsValidPhone`; birth-date rule converts the injected `TimeProvider` to `Asia/Ho_Chi_Minh` (Windows `SE Asia Standard Time` fallback).
- Upgrade script (initial to feature): one transaction creating `Catechists`, `Children`, `CatechistAssignments`, the reverse index and the history row; no change to existing tables, triggers or snapshot mode. Rollback is database backup.

## Changed paths

The 45 verified source and test paths with their SHA-256 values are listed in [after-state.manifest.json](after-state.manifest.json) (before-state hashes in [before-state.manifest.json](before-state.manifest.json)). No path outside that set was written by this run other than this report.
