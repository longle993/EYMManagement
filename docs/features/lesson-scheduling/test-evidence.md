# Test candidate — Lesson scheduling

- Stage 6 · Hard · Codex · Sol Medium · test author `/root/lesson_dev`.
- Source before implementation: Git HEAD `49b0117995018aa88fd7ccf42d583bd6f462d0c9`; feature production paths match baseline. The preexisting verifier selection changes are outside the application source.
- Inputs: six dedicated files under `tests/EYMManagement.Api.LessonScheduling.Tests`, the linked existing `tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs`, `Directory.Build.props`, and `global.json`.

## Executed command

```powershell
dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts
```

Exit code **1**, with the expected red result. The .NET SDK was 10.0.405. The dedicated test assembly compiled and discovered 19 cases. All 19 failed in 9 seconds, with no passes or skips. Seventeen API-backed cases reached a host and received 404 where the new authenticated endpoint's anonymous call requires a 401 challenge. Fresh and upgraded LocalDB startup cases both authenticated successfully and found that the migration history ended at `20261220000000_AddCatalogExcelImportReceipts`. The scheduling migration was absent. The red run proves the missing endpoint and migration. The remaining behavior assertions will execute against the implementation. No predecessor suites ran.

[Sanitized runner output](test-red-output.log) · SHA-256 `13929BA4108E5C07A2C9A404F78B7E3255EEC9CE015AAC925E1E698B07E0AA29`.

## Acceptance mapping

| Criteria | Tests and executable assertions |
|---|---|
| AC-01 | `Each_action_requires_its_own_grant_for_a_schedule_created_by_someone_else` exercises all five requests without valid grants and with action-specific accounts, denies a malformed request from an unrelated role before binding, and verifies explicit grant and revocation. `Startup_applies_additive_schema_and_reconciles_four_pairs_without_granting_them` asserts exact vocabulary and no implicit permissions. |
| AC-02, AC-03 | `Create_saves_the_December_example_and_inclusive_canonical_recurrence` verifies trimming, omitted note, assigned ID, resolvable location, ordered actual lessons and SQL counts. `Invalid_rules_and_allowances_leave_the_committed_schedule_unchanged` rejects missing or blank names, reversed dates, invalid and empty weekday sets and rules with no occurrence. `Recurrence_accepts_the_last_SQL_date_and_more_than_2100_occurrences` verifies last date and complete long series. |
| AC-04, AC-05 | The create and invalid-rule cases check exact fractional SQL time, overnight and equal windows, default allowances, and invalid allowance values on both write routes. `Update_preserves_identity_and_metadata_only_leaves_detail_rows_untouched` verifies maximum bigint, omitted allowance preservation and explicit reset. |
| AC-06 | `Cancel_retains_both_versions_in_list_and_detail_and_frees_the_times` exercises ordered pagination, counts beyond the end, overflow, active and cancelled state. The blocked variants of `A_paused_replacement_exposes_one_committed_version_and_respects_the_final_cutoff` read list and detail from an independent host during a paused write and verify the complete committed detail afterward. |
| AC-07, AC-08 | `Existing_and_proposed_first_starts_use_strict_Vietnam_time_with_full_precision` exercises cutoff around Vietnam midnight with a seven-digit fraction, attendance allowance and old versus proposed first lesson. `A_waiter_resamples_after_the_gate_and_rejects_a_change_at_the_existing_cutoff` moves time across the cutoff during a proven SQL wait. Separate paused-write cases exercise final rollback for the existing first lesson and for an earlier proposed first lesson. |
| AC-09, AC-10 | `Conflicts_report_the_stored_interval_and_leave_create_and_update_atomic` verifies identical, containment and partial overlaps, cross-account conflicts on two late dates, the earliest stored interval, touching endpoints, other weekdays, allowances and PUT self-exclusion. The paused replacement cases verify rollback through committed detail and SQL row counts after cutoff and SQL lock timeout; the lock timeout returns the expected 503. |
| AC-11 | `Independent_hosts_wait_on_the_same_writer_gate_and_only_one_overlap_commits` runs two independent hosts and proves both wait at the SQL writer gate. `An_update_waits_for_a_competing_create_then_preserves_its_original_state` proves the waiter sees the eventual committed winner and preserves the original update target. |
| AC-12, AC-13 | The update and cancel cases prove UUID stability, audited parent changes, unchanged metadata-only lesson rows with a SQL trigger, full recurrence replacement, retained cancelled details, immediate reuse and no reopen. `An_update_queued_behind_cancellation_observes_the_cancelled_target` puts two independent hosts in a proven wait chain and requires the eventual update to observe cancelled status. |

The migration cases exercise the normal API host startup with an empty database and with the previous SQL migration, a legacy catalog row and an existing role grant. They check repeat startup, RCSI, both tables, types, composite lesson identity, noncascading foreign key, date-leading index and parent check constraints. `SQL_constraints_reject_invalid_parent_and_orphan_lesson_writes` attempts invalid SQL updates and an orphan insert and requires SQL Server to reject each with constraint error 547. The SQL wait and trigger fixtures run against databases owned by the shared isolated test fixture.
