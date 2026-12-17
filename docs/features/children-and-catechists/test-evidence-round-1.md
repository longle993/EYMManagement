# Test evidence — Children and catechists (Stage 6, red baseline)

[Business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md) · [Implementation plan](plan.en.md) · [Tasks](tasks.md) · [Passing Checklist report](checklist-report.md)

This is the Stage 6 T1 evidence for independent QA. It records red results only. No production code, package, runner or fixture-path change was made and no lock was created.

## Context and gates

| Item | Value |
| --- | --- |
| Profile and role | `spec-driven-workflow-mixed`, Stage 6 Test author (`senior-dev` for test work only) on Cursor Claude Sonnet 5.5 Medium, shared checkout `D:/LongLe/Code/EYMManagement` |
| Source revision (`HEAD`) | `f19b34d2f78e91a850139d29157770e8a71e81cd`, identical before and after the runs |
| Passing Checklist report SHA-256 | `55FA6AE0FDA6EE175CBE307AF8C196C5C339D5388FF0CB1AF1A653B81235B944` (verified before authoring) |
| `CheckApprovals` | Passed (`CheckApprovals passed for children-and-catechists.`, exit 0) via `$env:TEMP/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe` |
| Environment | .NET SDK `10.0.405`, xUnit 2.9.3 on VSTest, `net10.0`, real SQL Server LocalDB `(localdb)\MSSQLLocalDB` through `CatalogApiFactory`, real JWT and EF SQL Server provider |
| Pre-feature baseline | 197 tests passed ([pre-feature evidence](pre-feature-test-evidence.md)) |
| Skills applied | Stage-scoped P-Stack `tdd`, project `test-driven-development`, `code-testing` (focused/extended existing suite, no intermediate state files) and `run-tests`, including report-safe test names |

## Command and actual outcome

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

- **Exit code: `1`.** The final run completed in 1 minute 27 seconds of wall time (`Failed: 265, Passed: 194, Skipped: 0, Total: 459`, test duration 1 m 22 s).
- The build succeeded with 0 warnings and 0 errors before every run. No failure is a compile, fixture or unrelated failure.
- Accounting: 459 discovered = 197 baseline + 262 new cases. 265 failed = 262 new cases + 3 edited existing tests. 194 passed = the 194 untouched pre-feature tests, so the 194 existing regressions are intact and no previously passing test other than the three intentionally edited ones changed outcome.
- Failure reasons, all of which are absence of the approved feature (259 + 4 + 2 = 265):
  - 259 fail in feature setup. The first approved route (`POST` or `GET /api/catalog/children`, `/api/catalog/catechists`) returns `404 route_not_found`. The helper message names the status and problem code. This is the T1 expectation for new routes and person setup.
  - 4 fail because `__EFMigrationsHistory` contains only `20261211000000_InitialSqlServerCatalog` and the expected `20261213000000_AddChildrenAndCatechists` row is missing: the two edited tests `PersistenceTests.StartupAppliesTheInitialMigrationWithRestrictiveForeignKeysAndUniqueKeys` and `SqlServerConfigurationTests.Development_host_migrates_and_persists_rows_restarted_in_production_on_same_database`, plus the new `Fresh_database_records_both_migrations_in_order_and_creates_the_feature_schema` and `Predecessor_database_upgrades_with_rows_preserved_and_accepts_feature_writes_across_hosts`.
  - 2 OpenAPI assertions fail because the document lacks the Classroom DELETE `409` response (edited existing test) and the new person and staffing paths.
- **Limit of this evidence.** Because every new case stops at the first absent route, assertions after that point have compiled and are statically mapped but have not executed against the feature. QA should review those assertions against the approved specs. No new test passed at this revision, so there is no new case that satisfies an assertion against existing behavior. The existing-behavior checks that are retained (Production OpenAPI absence, existing authentication and Classroom cases) are in the 194 passing tests.

### Failed tests grouped by method and expected missing behavior

`n` is the number of failing xUnit cases for the method. Setup refers to the first feature call that returned `404 route_not_found`.

| Test class | Test method | n | Expected missing behavior |
| --- | --- | ---: | --- |
| `PersonCatalogTests` | `Person_is_created_with_a_followable_location_and_complete_readback` | 2 | Person list route absent |
| `PersonCatalogTests` | `Empty_collection_returns_an_empty_json_array` | 2 | Person create route absent |
| `PersonCatalogTests` | `Optional_values_become_json_null_and_a_surname_alone_is_accepted` | 8 | Person create route absent |
| `PersonCatalogTests` | `Names_are_trimmed_and_keep_internal_spacing_case_and_accents` | 2 | Person create route absent |
| `PersonCatalogTests` | `Repeated_personal_details_create_distinct_independently_editable_records` | 2 | Person create route absent |
| `PersonCatalogTests` | `Siblings_share_a_parent_phone_and_stay_separately_addressable` | 1 | Child create route absent |
| `PersonCatalogTests` | `Invalid_person_writes_return_safe_problems_and_leave_state_unchanged` | 100 | Person create route absent (setup precedes every invalid write) |
| `PersonCatalogTests` | `Child_parent_phone_notation_is_accepted_or_rejected_at_the_documented_boundaries` | 29 | Child create route absent |
| `PersonCatalogTests` | `Child_update_validates_and_stores_the_phone_exactly_and_can_clear_it` | 1 | Child create route absent |
| `PersonCatalogTests` | `Birth_date_cutoff_follows_the_Vietnam_calendar_day` | 8 | Person create route absent |
| `PersonCatalogTests` | `Update_replaces_every_mutable_field_and_keeps_the_original_identity` | 2 | Person create route absent |
| `PersonCatalogTests` | `Missing_person_is_reported_as_resource_not_found_without_changing_other_records` | 2 | Person create route absent |
| `PersonCatalogTests` | `Malformed_route_ids_miss_the_route_instead_of_reporting_a_missing_resource` | 2 | Person create route absent |
| `PersonCatalogTests` | `Update_binding_and_field_validation_precede_the_resource_lookup` | 2 | Person create route absent |
| `PersonCatalogTests` | `Delete_permanently_removes_the_person_and_only_that_person` | 2 | Person create route absent |
| `PersonCatalogTests` | `List_is_sorted_by_given_name_then_surname_then_canonical_uuid` | 2 | Person list route absent (checked before the raw SQL seed) |
| `CatechistAssignmentTests` | all 17 methods (42 cases): `Added_pair_appears_in_the_classroom_year_with_all_three_identifiers`, `Valid_pairings_are_independent_across_classrooms_catechists_and_years`, `Past_and_future_years_accept_explicit_assignments_that_stay_in_their_own_year`, `Duplicate_pair_is_a_conflict_and_preserves_the_original`, `Add_checks_fields_then_year_then_classroom_then_catechist`, `Add_rejects_missing_null_and_nil_body_identifiers_as_field_errors`, `Add_rejects_unreadable_bodies_without_changing_assignments`, `Reused_class_code_in_another_year_is_a_distinct_classroom_for_the_same_catechist`, `List_intersects_year_classroom_and_catechist_filters`, `List_rejects_invalid_filter_selections`, `List_for_missing_or_malformed_years_distinguishes_resource_from_route_misses`, `List_orders_by_normalized_class_code_then_canonical_classroom_and_catechist_uuids`, `Delete_removes_only_the_requested_pair_and_keeps_both_parents`, `Delete_reports_wrong_year_classrooms_and_absent_resources_without_changing_pairs`, `Correcting_a_catechist_keeps_existing_pairings_pointing_at_the_same_catechist`, `Assigned_parent_is_protected_until_its_last_assignment_is_removed`, `Catechist_assigned_in_a_different_year_still_blocks_deletion` | 42 | Catechist create (or list) route absent; the assignment routes are never reached |
| `ChildrenAndCatechistsPersistenceTests` | `Fresh_database_records_both_migrations_in_order_and_creates_the_feature_schema` | 1 | History lacks `20261213000000_AddChildrenAndCatechists` |
| `ChildrenAndCatechistsPersistenceTests` | `Predecessor_database_upgrades_with_rows_preserved_and_accepts_feature_writes_across_hosts` | 1 | After the normal host start the history still lacks the feature row (the predecessor was applied with only the initial migration through `IMigrator`, seeded and read) |
| `ChildrenAndCatechistsPersistenceTests` | the other 12 methods (24 cases): `Feature_rows_carry_creation_and_update_audit_for_the_authenticated_actor`, `Committed_feature_records_are_read_back_unchanged_by_a_second_host`, `Raw_sql_cannot_duplicate_or_orphan_pairs_or_delete_referenced_parents`, `Pair_written_by_another_session_after_the_check_maps_to_duplicate_assignment`, `Referenced_parent_removed_after_the_check_maps_an_assignment_insert_to_a_field_error`, `Pair_added_by_another_session_after_the_check_maps_a_parent_delete_to_resource_in_use`, `Row_removed_by_another_session_after_the_check_is_reported_as_not_found`, `Unrelated_unique_constraint_with_the_pair_key_error_number_returns_a_safe_server_error`, `Cancelled_assignment_write_after_save_before_commit_rolls_back_and_releases_the_writer_gate`, `Unexpected_failure_after_save_before_commit_rolls_back_hides_details_and_releases_the_gate`, `Simultaneous_duplicate_adds_from_two_hosts_commit_exactly_one_pair`, `Parent_delete_and_assignment_add_serialize_through_the_writer_gate_in_both_orders` | 24 | Catechist create route absent in the shared seed |
| `AuthorizationTests` | `Every_feature_operation_enforces_both_grants_and_protects_data` | 5 | Catechist create route absent in the seed |
| `AuthorizationTests` | `Feature_authorization_precedes_body_binding_and_resource_lookup` | 3 | Catechist create route absent in the seed |
| `HttpContractTests` | `Development_openapi_documents_all_catalog_operations_and_bearer_requirements` (edited: Classroom DELETE now expects `409`) | 1 | OpenAPI lacks the Classroom DELETE `409` response |
| `HttpContractTests` | `Development_openapi_documents_person_and_staffing_operations_with_exact_contracts` | 1 | OpenAPI lacks `/api/catalog/children` and the other new paths |
| `HttpContractTests` | `Feature_problems_expose_only_the_safe_envelope` | 9 | Catechist create route absent |
| `HttpContractTests` | `Request_logs_keep_static_route_metadata_and_exclude_identifiers_and_values` | 9 | Child create route absent. The Classroom detail target is the baseline leak case: the unmodified logger writes the literal path with the identifier, and its first assertion is reached once setup passes |
| `PersistenceTests` | `StartupAppliesTheInitialMigrationWithRestrictiveForeignKeysAndUniqueKeys` (edited) | 1 | History has only the initial row |
| `SqlServerConfigurationTests` | `Development_host_migrates_and_persists_rows_restarted_in_production_on_same_database` (edited) | 1 | History has only the initial row |

Unchanged and passing at this revision: `HttpContractTests.Production_does_not_expose_the_openapi_document` and all other pre-feature tests.

## Exact source and test state

- `git rev-parse HEAD`: `f19b34d2f78e91a850139d29157770e8a71e81cd` before and after.
- **No-production-edits proof.** `git status --short src global.json` is empty after the final run. `git diff --stat f19b34d2f78e91a850139d29157770e8a71e81cd -- src global.json tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj` is empty. `global.json` SHA-256 `03F3CF557E31930EDED970CB9DB2562C493970255CA800D8C9AA4630F7027BDD` and the test project file SHA-256 `CC09C836109825D2A241D2EEE98AB8DE19F7A382CE7B17F89252911865A86AEA` are unmodified. No package reference, runner configuration, `CatalogApiFactory.cs`, `TestIssuer.cs`, `workflow.project.json` change or lock file was made by this stage. The pre-existing, unrelated working-tree edits to workflow files were left untouched.
- Tests changed under `git status --short tests`: the four modified and three new files below, and nothing else.

| Path (`tests/EYMManagement.Api.Tests/Acceptance/`) | Operation | Baseline SHA-256 (manifest) | SHA-256 before and after the final run (identical) |
| --- | --- | --- | --- |
| `PersonCatalogTests.cs` | Add | absent | `0F4EFF769A047B6865DE27BEECD0337A2370C42F2DBB40905BE9D2E08F111207` |
| `CatechistAssignmentTests.cs` | Add | absent | `2F128472028C93BD21B6EE01486F9B808FD2A6202FCBB0A705CCA5FFC7D508C8` |
| `ChildrenAndCatechistsPersistenceTests.cs` | Add | absent | `E1BB8B7F4296ACE967C48E4E8A8CB461A394A81FB44E14DD33269BD3B35FFDCD` |
| `AuthorizationTests.cs` | Modify | `F073110553F02F8679637DDAB78BBAFA77BDDFBFFBAAFE4A2ECEEECD2FD797B3` | `08A4290E6464A5CF96C788BC37F13A73F30682A5BCD4D86ACA957A66DF344C88` |
| `HttpContractTests.cs` | Modify | `161576671FB1156542146775F967991B739B4E12254B87B0B12EDFD45999B8C9` | `52FAD5446A7F4A661948B425BBA921AAD3E49821D1588F7B07FB918045D65599` |
| `PersistenceTests.cs` | Modify | `6041C4D4FC972969BA07B6A69464065F368AFFDA2BFE4ECF97406EFFB62221B1` | `01AC1FA04038CFDF31615E4B80E818F36A91B08AF37DA509634BFF81C7EE6328` |
| `SqlServerConfigurationTests.cs` | Modify | `0DE5E976CA504C753582DE02EF911182D15AE17E6CBB19B19643BE8DD920AA2D` | `2E97B768129272DEC8D839FBD78C29702438468A8D6EEE134ACF7A48082324F5` |

## Acceptance-to-test mapping

Test class names are in `EYMManagement.Api.Tests.Acceptance`. Every theory takes only short ASCII labels (resource name, verb, case label, grant name). Raw input values, phone strings, queries and long identifiers are resolved inside the test body, so no display name carries arbitrary data or control characters. The discovery list was scanned for non-printable characters and the only hits were the framework's own truncation marker on pre-existing cases.

| Criterion | Tests (xUnit method names) |
| --- | --- |
| AC-01, TC-01 | `AuthorizationTests.Every_feature_operation_enforces_both_grants_and_protects_data` (anonymous, invalid, role-only, permission-only, both across the 13 new routes plus Classroom DELETE, with before/after state comparison); `AuthorizationTests.Feature_authorization_precedes_body_binding_and_resource_lookup` (10 matched malformed or missing requests through unauthenticated, forbidden and authorized callers) |
| AC-02, TC-02 | `PersonCatalogTests.Person_is_created_with_a_followable_location_and_complete_readback`, `Empty_collection_returns_an_empty_json_array`, `Siblings_share_a_parent_phone_and_stay_separately_addressable` |
| AC-03, TC-02 | `Person_is_created_with_a_followable_location_and_complete_readback` (catechist shape without `parentPhone`, no assignment needed), `Optional_values_become_json_null_and_a_surname_alone_is_accepted` |
| AC-04, TC-02 | `PersonCatalogTests.Update_replaces_every_mutable_field_and_keeps_the_original_identity`; `CatechistAssignmentTests.Correcting_a_catechist_keeps_existing_pairings_pointing_at_the_same_catechist` |
| AC-05, TC-03 | `PersonCatalogTests.Invalid_person_writes_return_safe_problems_and_leave_state_unchanged` (27 labelled cases across POST and PUT and both resources, 100 cases); `Child_parent_phone_notation_is_accepted_or_rejected_at_the_documented_boundaries` (29 labelled phone cases); `Child_update_validates_and_stores_the_phone_exactly_and_can_clear_it`; `Birth_date_cutoff_follows_the_Vietnam_calendar_day` (frozen `TimeProvider` at `2026-12-13T16:59:59Z` and `17:00:00Z`, both verbs, both catalogs); `Update_binding_and_field_validation_precede_the_resource_lookup` |
| AC-06, TC-03 | `Optional_values_become_json_null_and_a_surname_alone_is_accepted` (omitted, null, empty, whitespace); `Names_are_trimmed_and_keep_internal_spacing_case_and_accents`; `Repeated_personal_details_create_distinct_independently_editable_records`; `Siblings_share_a_parent_phone_and_stay_separately_addressable`; `ChildrenAndCatechistsPersistenceTests.Raw_sql_cannot_duplicate_or_orphan_pairs_or_delete_referenced_parents` (no person uniqueness) |
| AC-07, TC-04 | `Missing_person_is_reported_as_resource_not_found_without_changing_other_records` (unknown and nil IDs; GET, valid PUT, DELETE); `Malformed_route_ids_miss_the_route_instead_of_reporting_a_missing_resource`; `Update_binding_and_field_validation_precede_the_resource_lookup` |
| AC-08, TC-04 | `PersonCatalogTests.Delete_permanently_removes_the_person_and_only_that_person` (empty `204`, detail `404`, list exclusion, SQL row absence, repeat `404`) |
| AC-09, TC-05 | `CatechistAssignmentTests.Added_pair_appears_in_the_classroom_year_with_all_three_identifiers` |
| AC-10, TC-05 | `Valid_pairings_are_independent_across_classrooms_catechists_and_years`; `Reused_class_code_in_another_year_is_a_distinct_classroom_for_the_same_catechist` |
| AC-11, TC-05 | `Duplicate_pair_is_a_conflict_and_preserves_the_original`; `Add_checks_fields_then_year_then_classroom_then_catechist` (field, year, classroom, catechist and wrong-year precedence); `Add_rejects_missing_null_and_nil_body_identifiers_as_field_errors`; `Add_rejects_unreadable_bodies_without_changing_assignments` |
| AC-12, TC-06 | `List_intersects_year_classroom_and_catechist_filters`; `List_rejects_invalid_filter_selections` (blank, malformed, repeated, nil); `List_for_missing_or_malformed_years_distinguishes_resource_from_route_misses`; `List_orders_by_normalized_class_code_then_canonical_classroom_and_catechist_uuids` |
| AC-13, TC-06 | `Delete_removes_only_the_requested_pair_and_keeps_both_parents`; `Delete_reports_wrong_year_classrooms_and_absent_resources_without_changing_pairs` |
| AC-14, TC-07 | `Assigned_parent_is_protected_until_its_last_assignment_is_removed` (catechist and classroom in past, current and future years, partial removal, final removal); `Catechist_assigned_in_a_different_year_still_blocks_deletion`; `ChildrenAndCatechistsPersistenceTests.Parent_delete_and_assignment_add_serialize_through_the_writer_gate_in_both_orders` (classroom and catechist, assignment-first and delete-first); `Pair_added_by_another_session_after_the_check_maps_a_parent_delete_to_resource_in_use` |
| AC-15, TC-05 | `Past_and_future_years_accept_explicit_assignments_that_stay_in_their_own_year` |
| TC-05 (concurrent duplicate, provider mapping) | `Simultaneous_duplicate_adds_from_two_hosts_commit_exactly_one_pair`; `Pair_written_by_another_session_after_the_check_maps_to_duplicate_assignment` (SQL `2627` on `PK_CatechistAssignments`); `Referenced_parent_removed_after_the_check_maps_an_assignment_insert_to_a_field_error` (SQL `547`, `classroomId` and `catechistId`) |
| TC-07 (raw constraints, rollback, concurrency) | `Raw_sql_cannot_duplicate_or_orphan_pairs_or_delete_referenced_parents` (`2627`/`547` with named PK and FKs); `Row_removed_by_another_session_after_the_check_is_reported_as_not_found` (six disappeared-row paths: person update/delete, assignment delete, protected Classroom delete); `Unexpected_failure_after_save_before_commit_rolls_back_hides_details_and_releases_the_gate` (assignment, child, catechist) |
| **CL-01** | `ChildrenAndCatechistsPersistenceTests.Cancelled_assignment_write_after_save_before_commit_rolls_back_and_releases_the_writer_gate`: a host-level `SaveChangesInterceptor` pauses the assignment POST after the SQL save and before commit, signals the pause, a startup-filter probe captures the server abort token, the client request is cancelled, the pause is released in `finally`, the probe awaits request completion, an independent connection finds no pair, and a retry from a second host over the same database returns `204` with exactly one committed pair |
| **CL-02** | `ChildrenAndCatechistsPersistenceTests.Unrelated_unique_constraint_with_the_pair_key_error_number_returns_a_safe_server_error`: disposable fixture database, first pair, named test-only `UQ_FixtureOnly_CatechistAssignments_CatechistId` unique constraint, second pair for the same catechist and another classroom, expects SQL `2627` observed by the fixture recorder, `500 server_error` with no constraint, table or identifier text, and independent readback showing only the first pair |
| TC-08 (migration and schema) | `Fresh_database_records_both_migrations_in_order_and_creates_the_feature_schema` (ordered history, column types and nullability including SQL `date`, audit columns, `PK_CatechistAssignments (ClassroomId, CatechistId)`, `IX_CatechistAssignments_CatechistId`, both named `NO_ACTION` FKs, no extra assignment year column, original FKs, triggers, snapshot mode); `Predecessor_database_upgrades_with_rows_preserved_and_accepts_feature_writes_across_hosts` (`IMigrator` to the initial migration only, parameterized legacy year/division/classroom with dated audit, normal host start, history, row equality, feature writes, second-host readback, preserved duplicate-code trigger and `resource_in_use` guards); `PersistenceTests.StartupAppliesTheInitialMigrationWithRestrictiveForeignKeysAndUniqueKeys` and `SqlServerConfigurationTests.Development_host_migrates_and_persists_rows_restarted_in_production_on_same_database` (both assert the complete ordered two-row history; all other schema, restart and legacy-file-sentinel assertions are unchanged) |
| TC-08 (audit, restart readback) | `Feature_rows_carry_creation_and_update_audit_for_the_authenticated_actor`; `Committed_feature_records_are_read_back_unchanged_by_a_second_host` |
| TC-08 (HTTP metadata, privacy) | `HttpContractTests.Development_openapi_documents_person_and_staffing_operations_with_exact_contracts`; `Development_openapi_documents_all_catalog_operations_and_bearer_requirements` (Classroom DELETE `409`); `Request_logs_keep_static_route_metadata_and_exclude_identifiers_and_values` (captures the host's Serilog request log: classroom/child/catechist detail, assignment list and delete, invalid write, missing person, unmatched synthetic URL, denied request); `Feature_problems_expose_only_the_safe_envelope`; `Production_does_not_expose_the_openapi_document` (unchanged, passing) |

## Assumptions and review notes for QA

- The tests rely only on the approved wire and schema contract: HTTP routes and shapes, table names `Children`, `Catechists`, `CatechistAssignments`, EF default column names equal to the plan's entity property names (`SaintName`, `SurnameAndMiddleName`, `GivenName`, `DateOfBirth`, `ParentPhone`, `ClassroomId`, `CatechistId` and the four audit columns plus `Status`), and the named constraints in the technical specification. They reference no feature production type. `CatalogDbContext` and `IMigrator` are used only for the predecessor upgrade.
- Request-log assertions retain the existing property names `Method`, `Status`, `ElapsedMilliseconds` and `TraceId`. The route template is located as any string property beginning with `/api/` that contains a placeholder, and the unmatched value as the text `unmatched`, because the technical specification does not name the template property.
- The log capture replaces the host `Serilog.ILogger` per test host. The CL-01 probe uses an `IStartupFilter`, and the provider-mapping tests use one-shot `SaveChangesInterceptor` hooks registered through `ConfigureDbContext` on a per-host `WithWebHostBuilder`. All use existing fixture overrides.
- The `Location` assertion accepts a relative or absolute URI whose path is `/api/catalog/{resource}/{id}`.
- Independent SQL in the pause and hook tests sets `LOCK_TIMEOUT 10000` so a blocked fixture statement fails promptly. Pauses wait at most 30 seconds and are always released in `finally`.
- The blocked-session wait in the serialization tests is four seconds, inside the five-second writer-gate budget.
- Fixture database ownership, safety checks, the test root and the runner configuration are untouched. All databases are fixture-owned `EYMCatalogTest_<guid>` databases and are dropped by the existing owner.
