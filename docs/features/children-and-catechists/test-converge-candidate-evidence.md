# Test candidate evidence after Converge Round 1 — Children and catechists (Stage 6)

[Converge Round 1](converge-round-1.md) · [Current lock](test-lock.json) · [Technical specification](spec.technical.en.md)

**Status: replacement candidate, not locked. Awaiting independent QA approval.** The current lock and all linked evidence are unchanged. This file was written before `PreviewTests` was computed, so the candidate digest is reported separately and not recorded here. A later Stage 7 source correction (CAC-R1-001) is still required; this candidate intentionally leaves the reviewed source unfixed.

## Why a replacement

CAC-R1-001: the SQL Server mapper recognizes constraints by substring. The locked unrelated-2627 test used `UQ_FixtureOnly_CatechistAssignments_CatechistId`, which does not contain the pair-key name, so it could not detect the defect. The candidate adds near-match cases whose names contain the expected constraint name as a prefix.

## Preconditions (before the edit)

Run with `$env:TEMP/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe -NoProfile -File workflow/scripts/Verify-Workflow.ps1 <Action> children-and-catechists`:

- `CheckApprovals passed for children-and-catechists.` exit 0.
- `CheckTestLock passed for children-and-catechists.` exit 0.

## Change (one file, test-only)

`tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs`:

1. `Unrelated_unique_constraint_with_the_pair_key_error_number_returns_a_safe_server_error`: the fixture unique constraint is renamed from `UQ_FixtureOnly_CatechistAssignments_CatechistId` to `PK_CatechistAssignments_FixtureOnly` (exact pair-key name `PK_CatechistAssignments` as prefix). The leak check string `UQ_FixtureOnly` became `FixtureOnly`. SQL 2627 signal, generic `500 server_error`, no-leak list, snapshot equality and durable-row assertions are unchanged.
2. New test `Unrelated_foreign_key_near_match_with_the_classroom_key_error_number_returns_a_safe_server_error`: creates fixture table `FixtureOnlyParents` and adds `FK_CatechistAssignments_Classrooms_ClassroomId_FixtureOnly` (`ClassroomId` to `FixtureOnlyParents`, `WITH NOCHECK`) on `CatechistAssignments`. Posts a valid assignment through the real API (parents exist). Expects SQL 547 signal, generic `500 server_error`, no leak of constraint/table/ids, unchanged assignment snapshot, zero assignment rows, and both parent rows still present.

All other tests, including the positive 2627/547 mappings, are untouched. No production, workflow, lock, or other evidence file was changed.

## Command

`dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` (run once)

## Actual results — RED as intended

Exit `1`. `Failed: 2, Passed: 460, Skipped: 0, Total: 462`, test run 3 m 11 s (wall 3 m 34 s). Build had the same pre-existing `CS8631` warning at `HttpContractTests.cs(358,13)` and no other warnings or errors.

| Failing test | Expected | Actual |
| --- | --- | --- |
| `Unrelated_unique_constraint_with_the_pair_key_error_number_returns_a_safe_server_error` | 500 `server_error` | 409 Conflict (`duplicate_assignment`) |
| `Unrelated_foreign_key_near_match_with_the_classroom_key_error_number_returns_a_safe_server_error` | 500 `server_error` | 400 BadRequest (validation field error) |

All 460 other tests passed, including the existing positive SQL mappings (duplicate pair 2627 to 409, assignment-insert 547 to field error, parent-delete 547 to `resource_in_use`) and the rest of the persistence tests. The two failures are exactly the CAC-R1-001 substring defect. No unexpected failures.

## Source preservation

SHA-256 of every file under `src` and `tests` (excluding `bin`/`obj`; 106 files; ordinal path order; `path hash` lines joined with LF), taken after the edit and before the run and again after the run: identical, 0 differences.

- Aggregate (both times): `1CACB805F175CA8C43751B0F9AD557B66FD3044EE64EBC42B054C55B2BAC18A8`
- Candidate test file SHA-256: `7CB93DEDEBFCF58812D1B83792CE54216BC3FE63AB0E47C04CC0AAA2BC120317` (locked file was `F5D53DA8E7C71D75F015726A0B323BDF0456B596895DC84E0633F5465C6497CC`)
- Production source under `src` unchanged by this work; the reviewed Round 1 mapper remains in place.
- Existing `test-lock.json` SHA-256 unchanged: `7BF2CCA26E97F4BBD3C5A0AF08E2D6F683C074B8227B09C626105F797A8260A1`. `CheckTestLock` against the current lock now fails with `Locked test scope or content changed. Return to Test.`, as expected for a candidate that differs from the lock.

## Request to QA

Review the diff and this evidence. If approved, run `LockTests` with a fresh approval reference, this evidence file, the reviewed digest and a reason. Implementation (Stage 7) must then correct the mapper to exact constraint identity and matching entity types so both RED tests pass.
