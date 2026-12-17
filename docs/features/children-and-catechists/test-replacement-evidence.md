# Test lock replacement evidence — Children and catechists (Stage 6)

[Initial-lock implementation evidence](implementation-evidence-initial-lock.md) · [Test lock](test-lock.json)

**Status: replacement candidate, not locked. Awaiting independent QA approval.** This file was written before `PreviewTests` was computed; the candidate digest is reported separately and is not recorded here.

## Replacement reason

The locked test `ChildrenAndCatechistsPersistenceTests.Fresh_database_records_both_migrations_in_order_and_creates_the_feature_schema` could not pass for any contractual implementation. Its SQL metadata projections concatenated `fk.name`, `pc.name` (database default collation, `SQL_Latin1_General_CP1_CI_AS`) with `OBJECT_NAME(...)` and `fk.delete_referential_action_desc` (catalog collation `Latin1_General_CI_AS_KS_WS`). On a default-collation database this raises `SqlException 451` ("Cannot resolve collation conflict ... in add operator"). The same expression raised the same error on an empty default-collation LocalDB database holding one two-table foreign key, independent of the feature (proof in the initial-lock implementation evidence). The fixture creates databases with `CREATE DATABASE` and no collation, so production cannot influence it.

## Change made (test source only)

File: `tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs`. Only two SQL projection strings changed, by adding `COLLATE DATABASE_DEFAULT` to every operand whose collation can differ:

1. `CatechistAssignments` foreign-key query (SELECT list only): `fk.name`, `OBJECT_NAME(fk.referenced_object_id)`, `pc.name`, `fk.delete_referential_action_desc` each now carry `COLLATE DATABASE_DEFAULT`.
2. Neighboring `Classrooms` foreign-key query (SELECT list only): `OBJECT_NAME(fk.parent_object_id)`, `OBJECT_NAME(fk.referenced_object_id)`, `fk.delete_referential_action_desc` each now carry `COLLATE DATABASE_DEFAULT`.

Unchanged: all `FROM`, `JOIN`, `WHERE` and `ORDER BY` predicates, the expected values (`FK_CatechistAssignments_Catechists_CatechistId:Catechists:CatechistId:NO_ACTION`, `FK_CatechistAssignments_Classrooms_ClassroomId:Classrooms:ClassroomId:NO_ACTION`, `Classrooms:AcademicYears:NO_ACTION`, `Classrooms:Divisions:NO_ACTION`), and every other assertion (migration order, columns, types, keys, indexes, triggers, snapshot mode). No production, workflow, package/config, other test, previous red evidence or lock file was changed.

## Preconditions (before the edit)

- `CheckApprovals passed for children-and-catechists.` exit 0; `CheckTestLock passed for children-and-catechists.` exit 0.
- Initial-lock evidence SHA-256 `A3782A6423796F29827C5E97E82E219352E157B6065A1238DB76356D8E6119DB` verified.

## Command

`dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`

## Results

| State | Test file SHA-256 | Exit | Counts | Duration |
| --- | --- | --- | --- | --- |
| Baseline (locked source, initial-lock evidence) | `4AFA3FB0FAF404173E3A6A8363A383DFF18CB083628BF3BD2F58EA8CDB2F6EE6` | `1` | Failed 1, Passed 460, Skipped 0, Total 461 | 1 m 42 s |
| Fixed (this candidate) | `F5D53DA8E7C71D75F015726A0B323BDF0456B596895DC84E0633F5465C6497CC` | `0` | Failed 0, Passed 461, Skipped 0, Total 461 | test run 1 m 39 s; command wall time 1 m 45.7 s |

The baseline failure was exactly the `SqlException 451` at the foreign-key query; the fixed run has no failures. The build shows one pre-existing warning (`CS8631` at `HttpContractTests.cs(358,13)`) in an unchanged file.

## Source hashes

SHA-256 of every file under `src` and `tests` (excluding `bin`/`obj`), sorted by path, taken after the edit and before the run and again after the run: identical, 0 differences. Aggregate over the sorted `path hash` lines: `C3419315BC219C3878038C0A0ED89AAD484DD1611D02BD1E497E7A45A93BE9E4` both times. The only test file differing from the locked state is `ChildrenAndCatechistsPersistenceTests.cs` (`4AFA3FB0…6EE6` to `F5D53DA8…97CC`).

## Request to QA

Review the two-query diff and this evidence, approve or reject the replacement, and (if approved) have the coordinator run `LockTests` with a fresh approval reference, this evidence file, the reviewed digest and a reason. Implementation then re-verifies against the new lock. No other failures were observed.
