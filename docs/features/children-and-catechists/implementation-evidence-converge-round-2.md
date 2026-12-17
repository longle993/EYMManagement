# Implementation evidence — Children and catechists (Stage 7, Converge Round 2 candidate)

[Business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md) · [Converge Round 1](converge-round-1.md) · [Candidate test evidence](test-converge-candidate-evidence.md) · [QA replacement decision](test-converge-qa-report.md) · [Test lock](test-lock.json) · [Round 1 after-state manifest](after-state-round-1.manifest.json) · [Round 1 implementation evidence](implementation-evidence-converge-round-1.md)

**Status: green, Round 2 candidate.** Resolves CAC-R1-001. The exact configured full command exits `0` with 462 passed, 0 failed, 0 skipped. Prior comparison: Round 1 evidence was 461 passed; the QA candidate run against the unfixed mapper was 460 passed and 2 expected failures of 462.

## Change

One production file: `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs`.

- The constraint identity is read from the `SqlException` message by one anchored pattern: the first quoted token (single quotes for 2627, double quotes for 547) immediately after the word `constraint`, followed by `.` or `,`. Text before the keyword contains no quotes, so database, table, column or key-value fields later in the message, or the same name quoted in another field, are never consulted. The name must equal the expected identifier exactly (ordinal); prefix or suffix near-matches do not map.
- 2627 maps to `duplicate_assignment` only for exactly `PK_CatechistAssignments` with an Added `CatechistAssignment` entry.
- 547 on delete maps to `resource_in_use` only for the exact assignment FK paired with its own deleted parent: Classroom FK with a deleted `Classroom`, Catechist FK with a deleted `Catechist`. The year/division FKs likewise require exact names, each with its own deleted entity.
- 547 on insert maps to a field validation error only for the exact FK name with an Added `CatechistAssignment` entry.
- Unchanged: cancellation, lock/deadlock and duplicate-name/class-code mappings, disappeared-row handling, safe generic errors, schema, endpoints.
- The message grammar was checked against the actual LocalDB diagnostics exercised by the provider tests (positive 2627 pair key, insert 547 and parent-delete 547 cases all pass; the two near-match cases return the generic `500 server_error`). Raw message values are not copied here.

## Tested state and lock

- Replacement lock `test-lock.json` SHA-256 `FE3E9406A15484A02C55155BE80CB709378AADC6C49156B0CB5E8948EE8F0C4E`, identical before and after. `CheckApprovals` and `CheckTestLock` (PowerShell 7.6.11 via `$env:TEMP/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe`) passed with exit `0` before and after the run.
- The 45 manifest paths were hashed after the run against `after-state-round-1.manifest.json`: exactly two differences, both expected:
  - `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs`: `58B9F3A7C6CAA2A4ECA4A6D4476C1607CB426546B2864B629C62C177505DAAAD`
  - `tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs`: `7CB93DEDEBFCF58812D1B83792CE54216BC3FE63AB0E47C04CC0AAA2BC120317` (the QA-approved candidate, now locked)
  The other 43 hashes match the Round 1 manifest.
- Final aggregate of the 45 `path hash` lines (UTF-8, LF-joined, manifest order): `5025074A2BCC3FB4D6D2AAB2B8B7264F8F67ABAF115E07A296636AE98A681411`.
- No locked test, config, lock or Git state was changed; no commit or push. `git status --short` reports 63 entries, as before.

## Exact full command

`dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`

Result: exit `0`; `Passed!  - Failed: 0, Passed: 462, Skipped: 0, Total: 462, Duration: 1 m 52 s - EYMManagement.Api.Tests.dll (net10.0)`. The only build warning is the pre-existing `CS8631` at `HttpContractTests.cs(358,13)` in unchanged locked code.

| Run | Result |
| --- | --- |
| Round 1 final | exit `0`, 461 passed |
| Converge candidate, unfixed mapper | exit `1`, 460 passed, 2 failed of 462 (409 instead of 500; 400 instead of 500) |
| **This run, fixed mapper** | exit `0`, 462 passed, 0 failed |
