# Test evidence — Converge Round 3 candidate

Stage 6 candidate for CAC-R1-001 (embedded quote and punctuation constraint identity) and CAC-R2-001 (French configured SQL session). Source mapper `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs` was not edited. No lock, config, or other source file was changed. Only `ChildrenAndCatechistsPersistenceTests.cs` and this file were written. [Converge Round 2](converge-round-2.md) (SHA-256 `CF1BC2EFAA399F778433EED56371EF82E8EC0D7D07701E34D9957CA44F371495`, verified before editing).

## Pre-edit verification

Portable PowerShell 7.6.11 `Verify-Workflow.ps1 CheckApprovals children-and-catechists` and `CheckTestLock children-and-catechists` both passed, exit `0`, before any edit.

## Added tests (all in `ChildrenAndCatechistsPersistenceTests.cs`, real LocalDB and real HTTP host)

| Test | Contract | Real provider signal |
| --- | --- | --- |
| `Unique_constraint_whose_name_embeds_the_pair_key_and_quote_framing_returns_a_safe_server_error` | CAC-R1-001. Unrelated 2627 on bracket-delimited unique constraint `[PK_CatechistAssignments'. FixtureOnly]`. Expects generic `500 server_error`, no leaked diagnostic text or IDs, unchanged assignment rows. Prior near-match regressions are kept. | `WriteSignals` contains 2627 |
| `Foreign_key_whose_name_embeds_the_classroom_key_and_quote_framing_returns_a_safe_server_error` | CAC-R1-001. Unrelated 547 on FK `[FK_CatechistAssignments_Classrooms_ClassroomId". FixtureOnly]` to a fixture table. Expects generic `500 server_error`, no assignment row, parents intact. | `WriteSignals` contains 547 |
| `Known_conflicts_keep_their_catalog_outcome_in_a_french_configured_sql_session` (7 cases) | CAC-R2-001. Host connection string configured with `Current Language=French` through the fixture's existing `extraConfiguration`. French is established as a real initial connection language by a fixture-only direct `SqlConnection` using the same French configured string before the app write, and `@@LANGUAGE` is asserted to start with `Fran` there. No language assertion or recording happens at save time, so production may normalize catalog write diagnostics. The per-host `SaveHookInterceptor` only runs the existing independent race write. Cases: `duplicate-pair` (2627, 409 `duplicate_assignment`), `insert-classroom` and `insert-catechist` (547, 400 `validation_failed` with field), `delete-classroom` and `delete-catechist` (547, 409 `resource_in_use`, parents retained), `delete-year` and `delete-division` (547, 409 `resource_in_use`, parent retained; the pre-feature year/division mapping). | `WriteSignals` contains 2627 or 547 |

The French test asserts catalog outcomes only. It does not require the application write session to be French. No raw diagnostic text or values are logged or asserted beyond fixed codes.

## RED run before any source fix

Command `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`, exit `1`:

`Failed!  - Failed: 9, Passed: 462, Skipped: 0, Total: 471, Duration: 3 m 6 s - EYMManagement.Api.Tests.dll (net10.0)`

The 462 earlier tests all still pass. Each of the 9 failures is at the HTTP response assertion, before the provider-signal and durable-state assertions. The French precondition passes in the fixture-only connection.

| Failing test | Expected | Actual | Reason |
| --- | --- | --- | --- |
| Unique constraint embedding the pair key | 500 | 409 | Regex stops at the embedded `'. ` and returns the pair-key prefix (CAC-R1-001). |
| Foreign key embedding the classroom key | 500 | 400 | Same prefix truncation on the 547 branch (CAC-R1-001). |
| French `duplicate-pair` | 409 | 500 | Literal English `constraint` keyword not found (CAC-R2-001). |
| French `insert-classroom` | 400 | 500 | Same. |
| French `insert-catechist` | 400 | 500 | Same. |
| French `delete-classroom` | 409 | 500 | Same. |
| French `delete-catechist` | 409 | 500 | Same. |
| French `delete-year` | 409 | 500 | Same; regression of the pre-feature year/division mapping. |
| French `delete-division` | 409 | 500 | Same; regression of the pre-feature year/division mapping. |

## Path hashes (SHA-256), identical before and after the RED run

| Path | Hash |
| --- | --- |
| `tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs` (before and after) | `5ABC67C24E3CCE12A209BA352261F4275E9562E0EFCDA93D19C9D35F870529C5` |
| `tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs` (unchanged; previous lock value) | `01AC1FA04038CFDF31615E4B80E818F36A91B08AF37DA509634BFF81C7EE6328` |
| `src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs` (unchanged) | `58B9F3A7C6CAA2A4ECA4A6D4476C1607CB426546B2864B629C62C177505DAAAD` |

The previous locked hash of the persistence test file was `7CB93DEDEBFCF58812D1B83792CE54216BC3FE63AB0E47C04CC0AAA2BC120317`.

The `PreviewTests` digest and this evidence file's own hash are reported separately in the Stage 6 handoff message, because they depend on this file's bytes.

## Stage 7 requirement

The implementation must make all 471 tests pass without editing these tests, then QA reviews and replaces the lock.
