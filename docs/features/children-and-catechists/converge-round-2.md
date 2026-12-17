# Converge — Children and catechists

**Stage 8, Round 2 · FAIL.** The completed locked suite passed all 462 tests on the reviewed state. The SQL mapper still misidentifies a valid near-match constraint name and loses the existing conflict mapping under a non-English SQL session. Two medium-severity correctness blockers remain. No Security RED FLAG was identified in the scoped delta.

## Reviewed state and verification

- Profile `spec-driven-workflow-mixed`. Independent reviewer context `/root`, Codex GPT-6.2 Sol Medium, followed the English reviewer role and used `thermo-nuclear-review` on the two-path snapshot delta. The fixing context was Cursor Claude Sonnet 5.5, and the independent replacement-lock approver was Codex QA `/root/qa_converge_candidate`. Round 1 was archived before this report. [Reviewer role](../../../.codex/agents/reviewer.toml) · [Converge handoff](handoff-converge.md) · [Round 1 report](converge-round-1.md) · [QA decision](test-converge-qa-report.md)
- Independently matched handoff SHA-256 `CA94A27077240CF8CB86740E864A11EE30D51764DC55034700E996FAC733058D` and all 16 frozen SHA-256 values listed there. Git HEAD was `f19b34d2f78e91a850139d29157770e8a71e81cd`. The preceding snapshot, resulting snapshot, and live checkout each matched all 45 expected hashes. Exactly two hashes changed and 43 matched Round 1. The patch applied in check mode against the Round 1 snapshot and in reverse check mode against the live result. [Converge handoff](handoff-converge.md) · [Round 1 manifest](after-state-round-1.manifest.json) · [Round 2 manifest](after-state.manifest.json)

| Verified input | SHA-256 |
| --- | --- |
| Round 1 after-state manifest | `C94D93FE9B30B71A6F0A167EDCC38585955EBBA6350728BCD993FF2EE78A71B5` |
| Round 2 after-state manifest | `0451A903ED01409158F7B3E3BCD816C40D823C62C0B77642A7EF9F4E41B388A1` |
| Round 2 two-path patch | `557C2ED13220D10C0576096EDED5193DA65E8356B2C4F6C6D258450E3C18EE27` |
| Round 1 snapshot aggregate | `B9AF4E22A5BA4C92ED592FB79D62D105E852589E5DC214EF3151DA651064D5C7` |
| Round 2 snapshot and live aggregate | `5025074A2BCC3FB4D6D2AAB2B8B7264F8F67ABAF115E07A296636AE98A681411` |
| Live SQL mapper | `58B9F3A7C6CAA2A4ECA4A6D4476C1607CB426546B2864B629C62C177505DAAAD` |
| Live provider tests | `7CB93DEDEBFCF58812D1B83792CE54216BC3FE63AB0E47C04CC0AAA2BC120317` |
| QA replacement lock | `FE3E9406A15484A02C55155BE80CB709378AADC6C49156B0CB5E8948EE8F0C4E` |
| Round 2 implementation evidence | `2B532AE134F2EDB416AF79AA7A3FD991A5244DD03E8B3B4B4C11EB3C0E0BF3BF` |

- Snapshot aggregates use UTF-8, LF-joined `path hash` lines in manifest order. Canonical `CheckApprovals` and `CheckTestLock` independently exited `0` under portable PowerShell 7.6.11. The business reviewed digest is `E90DD2B38AB7216E2CCD52AA7DB4E464C1475E1FA46694540CE0E2C701298154`, the technical and plan digest is `DFEE9FB16E466D5ED0D530A64F83446A181770D6F9D52FA4CD9F8F41B8C98DD5`, and the replacement QA digest is `6172CEBC2AD03D6BBE6457B292A072B5277B7A02E96D85E14CF49FB0E0E415DF`. [Business approval](approval-business.json) · [Plan approval](approval-plan.json) · [Test lock](test-lock.json)
- I independently inspected command execution and completion in the third Cursor run, completed 2026-12-13 at 05:00:54 UTC. The execution record for `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` shows `EXIT 0` and `Failed: 0, Passed: 462, Skipped: 0, Total: 462, Duration: 1 m 52 s` for `EYMManagement.Api.Tests.dll (net10.0)`. Its following command records report the same two resulting hashes, 45-path aggregate and lock SHA-256 verified above, plus exit `0` from both workflow checks. The review used the recorded full test run and executed a separate diagnostic-only LocalDB probe for the two findings. [Implementation evidence](implementation-evidence.md) · [Fix exact SQL constraint matching and verify the locked suite](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Ab699c99a-ea90-4b5e-9849-7a6c197688b1%3Adelegate-task%3Ab2f68a00-d6fa-4fec-8cab-38792c40851a)

## Correctness findings

**CAC-R1-001 · Medium · Blocking · Partially corrected, still open · Stage 7 Implement.** The two QA-locked near-match regressions now pass. They exercise unrelated 2627 and 547 failures with ordinary suffixes and assert the generic `500 server_error`, safe problem details and durable state. The operation/type dispatch is correct in source. The pair key requires an Added assignment. Each assignment FK requires its own Deleted parent type for `resource_in_use`, or an Added assignment for the corresponding `classroomId` or `catechistId` field error. The positive provider cases pass on the tested session.

Exact constraint identity is still violated at the new regex. Its lazy name group accepts the first matching quote followed by a period or comma and whitespace. SQL Server permits those characters inside a bracket-delimited constraint identifier and includes them in its diagnostic. A disposable LocalDB probe raised actual error 2627 with such a synthetic unique constraint and passed the diagnostic through the regex from the reviewed source. The complete identifier was present, but the regex returned only the name prefix. If that prefix is the known assignment key, `IsDuplicateAssignment` accepts an unrelated constraint on an Added assignment, and the API returns `409 duplicate_assignment` where the contract requires generic `500 server_error`. The same parser serves the 547 branches. Preserve the operation and entity checks and ensure constraint names with embedded framing characters cannot be recognized as approved names. Any change to locked tests returns to Stage 6 QA. [Parser](../../../src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs#L212) · [2627 mapping](../../../src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs#L153) · [Provider tests](../../../tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs#L623) · [Technical contract](spec.technical.en.md#data-and-transaction-contracts)

**CAC-R2-001 · Medium · Blocking · New · Stage 7 Implement.** The new parser requires the literal English word `constraint`. The SQL Server configuration passes the configured connection string through, and the connection interceptor sets the lock timeout. A session can therefore use the login or connection language. I verified that the actual LocalDB 2627 diagnostic from a French session contains the full identifier yet produces no match. LocalDB's system message catalog likewise uses a localized keyword for French 547. In Round 1, the preexisting year/division 547 mapping matched the invariant identifier inside that diagnostic. With Round 2 it falls through to safe `500 server_error` when an actual year/division FK rejects a matching delete, where the approved plan preserves `409 resource_in_use`. The new assignment 2627 and 547 mappings have the same dependency. Verify positive mappings on configured SQL sessions whose language differs from the LocalDB test default. Any change to locked tests returns to Stage 6 QA. [Parser and year/division mapping](../../../src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs#L198) · [Connection configuration](../../../src/EYMManagement.Infrastructure/Persistence/CatalogDbContextFactory.cs#L30) · [Connection interceptor](../../../src/EYMManagement.Infrastructure/Persistence/CatalogSqlServerConnectionInterceptor.cs#L6) · [Approved plan](plan.en.md)

## Criterion results

| ID | Result | Evidence |
| --- | --- | --- |
| AC-01 | PASS | Round 1 authorization and authorized readback across all scoped operations. |
| AC-02 | PASS | Round 1 Child round trip through Location, detail and list. |
| AC-03 | PASS | Round 1 Catechist response shape and read before assignment. |
| AC-04 | PASS | Round 1 updates preserve identity and the catechist pairing. |
| AC-05 | PASS | Round 1 name, date, Vietnam date boundary and phone validation with rejected-write readback. |
| AC-06 | PASS | Round 1 optional values, surname-only rows, duplicate details and shared phone numbers. |
| AC-07 | PASS | Round 1 missing person detail and writes return 404 and preserve other rows. |
| AC-08 | PASS | Round 1 Child and unassigned Catechist deletion removes the durable row and read results. |
| AC-09 | PASS | Round 1 year-scoped pairing projects all three identities. |
| AC-10 | PASS | Round 1 shared parents can form distinct pairings across classrooms and years. |
| AC-11 | PASS | Round 1 documented duplicate, missing-reference and wrong-year scenarios preserve rows. Round 2 passes the normal positive cases and the two locked near-match cases. Provider classification exceptions are recorded under TC-08. |
| AC-12 | PASS | Round 1 filters intersect and return ordered mixed or empty rosters. |
| AC-13 | PASS | Round 1 assignment deletion preserves both parents and other pairs. |
| AC-14 | PASS | Round 1 protected deletion and both race outcomes. Round 2 source pairs each FK with its own parent type, and the default-session provider cases pass. |
| AC-15 | PASS | Round 1 accepts eligible past and future years. |
| TC-01 | PASS | Round 1 authorization precedes binding and resource lookup. |
| TC-02 | PASS | Round 1 both DTOs round-trip and replacement updates preserve identity. |
| TC-03 | PASS | Round 1 frozen-clock boundary, format, normalization and unchanged-state assertions. |
| TC-04 | PASS | Round 1 missing rows return 404, and successful deletes return 204 and remove rows. |
| TC-05 | PASS | Round 1 multiple classes and years, rejected selections and one concurrent winner. Round 2 default-session pair-key and insert-field mappings pass. |
| TC-06 | PASS | Round 1 year and optional filter intersections, invalid selections and single-pair deletion. |
| TC-07 | PASS | Round 1 restrictive FKs, deletion after pair removal and both lock orders for both parents. Round 2 default-session parent-delete provider tests pass. |
| TC-08 | FAIL | Round 1 privacy, OpenAPI, metadata, migration, predecessor upgrade and restart evidence carries forward. CAC-R1-001 and CAC-R2-001 block the approved persistence error contract. |

[Round 1 criterion evidence](converge-round-1.md) · [Business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md) · [Provider tests](../../../tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs)

## Security and nonblocking evidence

- The reviewed SQL names are used only for classification. The mapper and middleware return fixed codes and field messages, and the two new locked negative cases check that private IDs and backend diagnostic text stay out of the response. The localized fallthrough is generic. Round 1 route logging and problem privacy results carry forward. [Problem handler](../../../src/EYMManagement.Api/Errors/CatalogProblemHandler.cs) · [Round 1 report](converge-round-1.md)
- Round 1 migration, upgrade, restart and Down source inspection carry forward. The archived Round 1 report records that recovery uses a pre-upgrade backup. The completed Cursor run recorded the previously known `CS8631` at `HttpContractTests.cs(358,13)`. [Round 1 report](converge-round-1.md) · [Implementation evidence](implementation-evidence.md)
