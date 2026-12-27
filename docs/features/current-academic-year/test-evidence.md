# Stage 6 Test Evidence — current-academic-year

- Branch: `codex/current-academic-year`
- Worktree: `D:/LongLe/Code/EYMManagement-current-academic-year`
- Pre-feature base commit: `a6de67cedb2175291df9cd06d2c9d40e0928b12f` (with approved line-ending recovery applied per `qa-input-recovery.json`)
- Migration identity: `20261227000000_AddCurrentAcademicYear` (after `20261221000000_AddLessonSchedules`)
- Pre-write authorization: `docs/features/current-academic-year/qa-pre-write.en.md` (Checklist Round 3 PASS)
- Status: Complete Stage 6 test-only candidate prepared for independent QA review and `LockTests` (including historical replacement locks).

## Owned Test Files

| Path | Action | Scope |
| --- | --- | --- |
| `tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearMigrationTests.cs` | Added | Fresh/upgrade migration, `IsCurrent` bit/default, `UX_AcademicYears_IsCurrent` filtered unique index enforcement, app connection write check, downgrade preservation |
| `tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearTests.cs` | Added | `GET /current`, `POST`/`PUT` `isCurrent` modes and validation/binding, `DELETE` guard and post-replacement dependencies, rollover/restart persistence, related classroom/export/assignment reads, permission matrix, global/lesson-schedule preservation, OpenAPI |
| `tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearConcurrencyTests.cs` | Added | Two-flush atomic switch with RCSI intermediate-state read and dual-row audit, rollback on second-flush and commit failures, serialized competing selections, deterministic select/delete ordering, grant revocation recheck under writer gate |
| `tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs` | Edited | Extended `CatalogMigrations` with `CurrentAcademicYearMigrationTests.Migration` (`20261227000000_AddCurrentAcademicYear`) |
| `tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs` | Edited | Changed `history.TakeLast(2)` to `history.SkipWhile(id => id != Prior).Take(2)` to preserve predecessor adjacency while permitting later migrations |

## Focused Expected-Red & Preservation Runs

All exploratory runs used isolated temporary `--artifacts-path` directories outside the worktree to avoid build output contention with concurrent coordinator runs.

### 1. Focused API expected-red run

Command:
```powershell
dotnet test "D:/LongLe/Code/EYMManagement-current-academic-year/tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj" --artifacts-path "$env:TEMP\eym-stage6-red-artifacts" --filter "FullyQualifiedName~CurrentAcademicYear|FullyQualifiedName~PersistenceTests.StartupAppliesTheInitialMigrationWithRestrictiveForeignKeysAndUniqueKeys" --logger "console;verbosity=normal"
```

- Exit code: `1` (expected red)
- Result: `Total: 24, Failed: 24, Passed: 0` (Duration: `1m 24s`, 0 build warnings/errors)
- Intended failure reasons:
  - `PersistenceTests.StartupAppliesTheInitialMigrationWithRestrictiveForeignKeysAndUniqueKeys` (1 test): `__EFMigrationsHistory` does not yet include `20261227000000_AddCurrentAcademicYear`.
  - `CurrentAcademicYearMigrationTests.Startup_applies_current_academic_year_migration_preserves_data_and_enforces_filtered_unique_index` (`upgrade: false/true`, 2 tests): `__EFMigrationsHistory` does not yet include `20261227000000_AddCurrentAcademicYear`.
  - `CurrentAcademicYearMigrationTests.Downgrade_to_lesson_schedules_removes_index_and_column_while_preserving_data_and_relationships` (1 test): `POST /api/catalog/academic-years` rejects `isCurrent` with `400 BadRequest` (`binding_failed`).
  - `CurrentAcademicYearTests.Current_lookup_returns_not_selected_problem_until_designated_and_projects_isCurrent_everywhere` (1 test): `GET /api/catalog/academic-years/current` returns `route_not_found` instead of `current_academic_year_not_selected`.
  - `CurrentAcademicYearTests.Development_openapi_documents_current_academic_year_route_and_isCurrent_contracts` (1 test): `/openapi/v1.json` does not yet publish `/api/catalog/academic-years/current`.
  - `CurrentAcademicYearTests.Related_classroom_export_and_assignment_reads_honor_supplied_year_across_switches_and_empty_states` (1 test): pre-selection classroom reads pass, then `PUT /api/catalog/academic-years/{id}` with `isCurrent: true` returns `400 BadRequest` (`binding_failed`).
  - Remaining 6 `CurrentAcademicYearTests` and 11 `CurrentAcademicYearConcurrencyTests` cases (17 tests): `POST /api/catalog/academic-years` with `isCurrent` returns `400 BadRequest` (`binding_failed`) because the request body does not yet declare `isCurrent`.

### 2. Lesson scheduling migration persistence preservation run

Command:
```powershell
dotnet test "D:/LongLe/Code/EYMManagement-current-academic-year/tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj" --artifacts-path "$env:TEMP\eym-stage6-lesson-artifacts" --filter "FullyQualifiedName~LessonSchedulePersistenceTests" --logger "console;verbosity=normal"
```

- Exit code: `0` (expected green — existing behavior preserved)
- Result: `Total: 3, Passed: 3, Failed: 0` (Duration: `1m 30s`)

### Environmental and unrelated failures

- None observed in any run. No production code, workflow configuration, approvals, or lock files were modified.

## Full Stage 6 Suite Runs on Exact Test-Only Snapshot

All three configured/verification commands were executed sequentially against the exact test-only snapshot (pre-feature production code at `a6de67cedb2175291df9cd06d2c9d40e0928b12f` plus the five authorized test-file changes above) using the configured `--artifacts-path .artifacts`.

| Suite | Exact command | Exit code | Result | Duration |
| --- | --- | --- | --- | --- |
| Pagination (separate verification) | `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts` | `0` | `Passed: 18, Failed: 0, Skipped: 0, Total: 18` | `24 s` |
| Lesson scheduling (separate verification) | `dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts` | `0` | `Passed: 19, Failed: 0, Skipped: 0, Total: 19` | `26 s` |
| API acceptance (exact locked command) | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | `1` | `Passed: 732, Failed: 30, Skipped: 0, Total: 762` | `5 m 57 s` |

### Breakdown of the 30 expected-red failures in the full locked API command

All 30 failures are intended red failures caused exclusively by the absent production feature and absent `20261227000000_AddCurrentAcademicYear` migration. All 732 existing non-migration-tip tests passed with zero environmental failures.

- `CurrentAcademicYearTests` (9 tests): missing `/api/catalog/academic-years/current` route, missing `isCurrent` request/response binding, and OpenAPI contract not yet published.
- `CurrentAcademicYearMigrationTests` (3 tests): missing `20261227000000_AddCurrentAcademicYear` migration and `isCurrent` binding.
- `CurrentAcademicYearConcurrencyTests` (11 tests): missing `isCurrent` request binding and atomic switch logic.
- `PersistenceTests.StartupAppliesTheInitialMigrationWithRestrictiveForeignKeysAndUniqueKeys` (1 test): `__EFMigrationsHistory` does not yet contain `20261227000000_AddCurrentAcademicYear`.
- Existing migration tests referencing `PersistenceTests.CatalogMigrations` (6 tests):
  - `SqlServerConfigurationTests.Development_host_migrates_and_persists_rows_restarted_in_production_on_same_database` (1 test)
  - `AccessMigrationTests.Access_schema_enforces_normalized_and_composite_uniqueness_and_foreign_keys` (1 test)
  - `AccessMigrationTests.First_startup_provisions_all_exact_grants_and_an_account_that_can_administer_access` (1 test)
  - `AccessMigrationTests.Additive_upgrade_keeps_existing_catalog_row_and_audit_before_attributing_new_updates` (1 test)
  - `ChildrenAndCatechistsPersistenceTests.Fresh_database_records_current_migrations_in_order_and_creates_the_feature_schema` (1 test)
  - `ChildrenAndCatechistsPersistenceTests.Predecessor_database_upgrade_adds_the_feature_schema_and_preserves_rows_audit_and_configuration` (1 test)

## Criterion Map

| Criterion | Test File | Test Method(s) |
| --- | --- | --- |
| AC-01, TC-06 | `CurrentAcademicYearMigrationTests.cs`, `PersistenceTests.cs` | `Startup_applies_current_academic_year_migration_preserves_data_and_enforces_filtered_unique_index(false/true)`, `Downgrade_to_lesson_schedules_removes_index_and_column_while_preserving_data_and_relationships`, `StartupAppliesTheInitialMigrationWithRestrictiveForeignKeysAndUniqueKeys` |
| AC-02, TC-01, TC-02, TC-03 | `CurrentAcademicYearTests.cs` | `Current_lookup_returns_not_selected_problem_until_designated_and_projects_isCurrent_everywhere`, `Create_handles_nullable_isCurrent_inputs_malformed_values_and_validation_conflicts`, `Update_handles_keep_select_switch_and_refuses_direct_clear`, `Development_openapi_documents_current_academic_year_route_and_isCurrent_contracts` |
| AC-03, TC-02, TC-03, TC-06 | `CurrentAcademicYearTests.cs` | `Create_handles_nullable_isCurrent_inputs_malformed_values_and_validation_conflicts`, `Update_handles_keep_select_switch_and_refuses_direct_clear`, `Current_designation_persists_across_calendar_rollover_and_host_restart` |
| AC-04, TC-08 | `CurrentAcademicYearTests.cs`, `CurrentAcademicYearConcurrencyTests.cs` | `Create_handles_nullable_isCurrent_inputs_malformed_values_and_validation_conflicts`, `Update_handles_keep_select_switch_and_refuses_direct_clear`, `Switch_commits_both_flags_atomically_hides_intermediate_state_and_audits_both_rows`, `Switch_failure_before_commit_rolls_back_both_flushes_details_and_audit`, `Competing_current_year_selections_serialize_and_commit_a_single_current_year` |
| AC-05, TC-03, TC-04, TC-08 | `CurrentAcademicYearTests.cs`, `CurrentAcademicYearConcurrencyTests.cs` | `Update_handles_keep_select_switch_and_refuses_direct_clear`, `Delete_refuses_current_year_and_applies_dependency_checks_after_replacement`, `Select_and_delete_of_same_ordinary_year_honor_committed_order` |
| AC-06, AC-07, AC-08, AC-12, TC-05 | `CurrentAcademicYearTests.cs` | `Related_classroom_export_and_assignment_reads_honor_supplied_year_across_switches_and_empty_states` |
| AC-09, TC-01 | `CurrentAcademicYearTests.cs`, `CurrentAcademicYearMigrationTests.cs` | `Current_lookup_returns_not_selected_problem_until_designated_and_projects_isCurrent_everywhere`, `Startup_applies_current_academic_year_migration_preserves_data_and_enforces_filtered_unique_index` |
| AC-10, TC-07 | `CurrentAcademicYearTests.cs`, `CurrentAcademicYearConcurrencyTests.cs` | `Permission_matrix_enforces_view_create_update_delete_and_related_read_grants`, `Revoked_grant_after_route_authorization_blocks_designation_under_writer_gate` |
| AC-11, TC-05 | `CurrentAcademicYearTests.cs` | `Switching_current_year_preserves_global_reads_lesson_schedules_and_recorded_ownership` |
| Lesson scheduling preservation | `LessonSchedulePersistenceTests.cs` | `Startup_applies_additive_schema_and_reconciles_four_pairs_without_granting_them(false/true)` |

## QA Lock Replacement Revision (Test-Harness Fixes)

During Stage 7 verification against the implemented production code, four test-harness defects were found strictly inside the three newly added `CurrentAcademicYear*Tests.cs` files (no existing test files were modified and no behavioral assertions were weakened):

1. `tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearTests.cs`:
   - Replaced hardcoded past date `2026-12-06` in `Switching_current_year_preserves_global_reads_lesson_schedules_and_recorded_ownership` with a dynamically computed future Sunday relative to `DateTime.UtcNow`.
   - Updated the `GET /api/catalog/lesson-schedules` assertion to read the paged response's `items` array (`ReadObjectAsync(...).GetProperty("items").EnumerateArray()`).
2. `tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearMigrationTests.cs`:
   - Replaced `fk.name + ':' + fk.delete_referential_action_desc` with `CONCAT(fk.name COLLATE DATABASE_DEFAULT, ':', fk.delete_referential_action_desc COLLATE DATABASE_DEFAULT)` to avoid SQL Server catalog collation conflicts.
   - Wrapped SQL `uniqueidentifier` columns in `LOWER(CAST(... AS NVARCHAR(36)))` so GUID string formatting matches C# `Guid.ToString()` lowercase output.
3. `tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearConcurrencyTests.cs`:
   - Updated `PauseAfterWriterGateInterceptor` to pause on `ReaderExecutingAsync` for `[AcademicYears]` (executed inside the acquired `EYMManagement.Catalog.Write` applock) because `SqlServerUnitOfWork` invokes `sp_getapplock` via raw ADO.NET outside EF Core's `DbCommandInterceptor` pipeline.
   - Wrapped SQL `CAST(Id AS NVARCHAR(36))` in `LOWER(...)` for consistent GUID casing comparison.

Verification run on the fixed new tests against the Stage 7 implementation:
- Command: `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter "FullyQualifiedName~CurrentAcademicYear"`
- Exit code: `0` (`Passed: 23, Failed: 0, Skipped: 0, Total: 23, Duration: 36 s`)
