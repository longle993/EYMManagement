# Converge — Children and catechists

**Stage 8, Round 1 · FAIL.** One medium-severity correctness finding blocks convergence. The SQL Server mapper can present an unrelated constraint failure as an assignment conflict or field error. The scoped review found no Security RED FLAG.

## Reviewed state and verification

- Profile `spec-driven-workflow-mixed`. The independent reviewer used the English `.codex/agents/reviewer.toml` role in a fresh Codex project chat, GPT-6.2 Sol Medium, with `thermo-nuclear-review`. Cursor Claude Sonnet 5.5 Medium authored the tests, implementation and SQL metadata test correction in the three contexts recorded in the handoff. Codex QA context `/root/qa_lock_recheck` approved the replacement independently. [Converge handoff](handoff-converge.md) · [Replacement QA decision](test-replacement-qa-report.md)
- Verified the handoff SHA-256 `5308FB8B8712AE5C44CFCF021FA28DE0D93260B3447C6A7AD6FDB0E7AF7A1E73` and all 20 frozen input SHA-256 values. Git HEAD matched baseline `f19b34d2f78e91a850139d29157770e8a71e81cd`. The two manifests agree with all 45 authorized paths in Tasks. The original snapshot has 13 exact files and 32 explicit absences. Its present files match the baseline Git content after line-ending normalization, including the two recovered test files. All 45 after-snapshot and live file hashes matched. Replaying all 45 patch sections against the snapshots reproduced the after-state comparison. The baseline Graphify query located shared entry points, which were checked in source. [Tasks](tasks.md) · [Baseline reconstruction](baseline-reconstruction.md)
- Before manifest `5B4AD9DCE981C2A5E2DD1B465F3905E9916617BDC986E34AC12B4B0AAFBB4EF3`. After manifest `C94D93FE9B30B71A6F0A167EDCC38585955EBBA6350728BCD993FF2EE78A71B5`. Scoped patch `772BFA85066963BE0EAD64A9F473E4509C884B65C41D70D766B5D6657D918040`. Live aggregate, computed from UTF-8 LF-joined `path hash` lines in manifest order, `B9AF4E22A5BA4C92ED592FB79D62D105E852589E5DC214EF3151DA651064D5C7`. [Before manifest](before-state.manifest.json) · [After manifest](after-state.manifest.json)
- Independently ran canonical `CheckApprovals` and `CheckTestLock` for this feature using PowerShell 7.6.11. Both exited `0`. The QA-approved replacement lock SHA-256 is `7BF2CCA26E97F4BBD3C5A0AF08E2D6F683C074B8227B09C626105F797A8260A1` and its reviewed digest is `A68278A599FF2D0FE3AF346668C37A1355E133A1DB83CF6173E989F0428F107E`. [Test lock](test-lock.json)
- Independently read the separate Cursor verifier's command-execution records on 2026-12-13. The configured `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` exited `0`. The captured output was `Failed: 0, Passed: 461, Skipped: 0, Total: 461, Duration: 1 m 36 s` for `EYMManagement.Api.Tests.dll (net10.0)`. The verifier's pre- and post-run approvals, lock SHA and aggregate matched the values above. The evidence SHA-256 matched `E9A7DF5D67D73EE398968DB11682994FAF36366E426E887FC687C4F2A7E5FBDB`. The reviewer used the recorded Cursor run as directed. [Implementation evidence](implementation-evidence.md) · [Run the final SQL Server suite under the replacement lock](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A6bf0db40-b042-4973-9ba9-fe9d41674d9d%3Adelegate-task%3A7bc183db-9abe-4703-9fe7-a3621e1f8018)

## Findings

### Correctness

**CAC-R1-001 · Medium · Blocking · Open · Return to Stage 7 Implement, with Stage 6 QA approval for any locked-test revision.** Constraint recognition uses substring matching across the whole SQL error message. On an assignment insert, an unrelated unique constraint whose name starts with the pair-key name also contains the expected name. SQL error 2627 plus the added assignment entry then takes the `409 duplicate_assignment` branch, even for a new pair. The existing unrelated-2627 test uses a name without that overlap, so it passes while this case remains. The 547 branches have the same substring issue, and the parent-delete check accepts either parent type with either named FK. The approved data contract requires the exact named constraint and matching operation and entity, with generic `500 server_error` for unrelated errors. Verify the exact constraint identity and matching parent type in the mapper. Verify that near-match constraint names preserve the generic response and that the actual pair key and FKs retain their mapped responses. This is a source finding traced through the exception handler and the locked provider test. No new SQL run was used for the near-match case. [SQL mapper](../../../src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs#L172) · [Provider test](../../../tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs#L623) · [Technical contract](spec.technical.en.md#data-and-transaction-contracts)

There are no prior Converge findings to carry forward into Round 1.

## Business criteria

| ID | Result | Verified evidence |
| --- | --- | --- |
| AC-01 | PASS | Protected catalog group inherits both grants. Authorization tests cover all 13 new operations and protected Classroom DELETE, denial envelopes, and unchanged authorized readback. |
| AC-02 | PASS | Child create returns its stable ID, phone and other fields. The person round-trip test follows Location and verifies detail and list. |
| AC-03 | PASS | Catechist has its own five-field DTO and can be created and read before assignment. The person round-trip test checks the response shape. |
| AC-04 | PASS | Update handlers preserve identity. Person update and assignment readback tests verify corrections and the retained pairing. |
| AC-05 | PASS | Strict JSON binding and validation cover required names and dates, the Vietnam date boundary and phone notation. Invalid-write tests check unchanged state. |
| AC-06 | PASS | Domain normalization and person tests cover omitted or blank optional fields, surname alone, duplicate details and shared phone numbers with separate IDs. |
| AC-07 | PASS | Person detail and write lookups map absent records to 404. Tests verify other rows are preserved. |
| AC-08 | PASS | Child and unassigned Catechist DELETE physically remove the row. Person tests verify database, detail and list results. |
| AC-09 | PASS | Assignment POST and year-scoped projection expose all three expected identities in the selected year. |
| AC-10 | PASS | The pair key allows distinct pairings with shared parents across classrooms and years. Assignment tests cover these combinations. |
| AC-11 | PASS | Existing pairs, missing references and year mismatches preserve existing rows in the documented business scenarios. The failing unrelated-provider case is covered by CAC-R1-001. |
| AC-12 | PASS | The joined list intersects the year and optional filters. Tests verify empty and mixed-roster results and deterministic ordering. |
| AC-13 | PASS | Pair DELETE removes only the requested row. Tests verify both parents and other pairings remain. |
| AC-14 | PASS | Parent deletion probes assignments inside the writer gate and is backed by restrictive FKs. Historical and future assignments block deletion until removed. |
| AC-15 | PASS | Assignment eligibility uses year existence and classroom membership. Tests explicitly exercise both past and future years. |

[Business specification](spec.business.en.md) · [Authorization tests](../../../tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs) · [Person catalog tests](../../../tests/EYMManagement.Api.Tests/Acceptance/PersonCatalogTests.cs) · [Assignment tests](../../../tests/EYMManagement.Api.Tests/Acceptance/CatechistAssignmentTests.cs)

## Technical criteria

| ID | Result | Verified evidence |
| --- | --- | --- |
| TC-01 | PASS | Missing, invalid, role-only and permission-only bearer cases deny access on all scoped operations. Malformed bodies and filters and missing resources exercise authorization before binding and lookup. |
| TC-02 | PASS | Both DTOs round-trip through create, Location, detail, list and replacement update. The original ID and catechist pairing are retained. |
| TC-03 | PASS | Frozen-clock tests cross Vietnam midnight. Validation, accents, trimming, optional clears, duplicate details and rejected-write readback have direct assertions. |
| TC-04 | PASS | Missing detail, valid PUT and DELETE return 404. Successful deletes return 204 and remove rows from the database and reads. |
| TC-05 | PASS | Assignment tests verify many-to-many pairings, reused class codes, explicit years and known rejection paths. Two writers produce one committed pairing. |
| TC-06 | PASS | Year, each filter and their intersection are tested alongside empty results, malformed selections and single-pair deletion. |
| TC-07 | PASS | Named FKs reject raw orphaning and deletion. Both lock orders are exercised for both parent types, with durable-state assertions and deletion after the last pair is removed. |
| TC-08 | FAIL | The privacy, OpenAPI, metadata, fresh migration, predecessor upgrade and restart checks passed. The technical data/error contract also requires precise SQL constraint recognition. CAC-R1-001 blocks that requirement. |

[Technical specification](spec.technical.en.md) · [HTTP contract tests](../../../tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs) · [Provider and migration tests](../../../tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs)

## Security and nonblocking evidence

- The scoped request logger takes the matched route template or the fixed unmatched value. The problem middleware uses fixed titles, stable field validation messages and trace correlation. The inherited bearer challenge suppresses error details. The log and problem tests exercise denials, unmatched routes, invalid writes and identifying-value omission. No user-data or backend-text disclosure was identified in the scoped changes.
- The additive migration creates only the three feature tables and their keys and index. Fresh and predecessor tests confirm the schema and preservation of existing rows and configuration. Source inspection confirms that Down drops the dependent assignment table before the person tables. Down removes feature data, and the approved recovery route uses a pre-upgrade database backup. Down was inspected in source. The test evidence covers upgrade and restart. [Migration](../../../src/EYMManagement.Infrastructure/Persistence/Migrations/20261213000000_AddChildrenAndCatechists.cs) · [Approved plan](plan.en.md)
- The earlier replacement run recorded `CS8631` in the locked log test at `HttpContractTests.cs:358`. It was absent from the final incremental run output. The earlier evidence establishes the warning on the unchanged locked test file. [Replacement evidence](test-replacement-evidence.md)

