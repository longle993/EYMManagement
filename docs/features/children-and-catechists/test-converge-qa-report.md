# Stage 6 QA replacement decision — Children and catechists

**APPROVED.** Independent QA `/root/qa_converge_candidate` approves candidate `6172CEBC2AD03D6BBE6457B292A072B5277B7A02E96D85E14CF49FB0E0E415DF` under the mixed profile. Replace the lock to cover the near-match SQL constraint cases identified by CAC-R1-001. QA reviewed the candidate in a separate Codex GPT-6.2 Sol Medium context from the Cursor test author. [Converge Round 1](converge-round-1.md) · [Candidate evidence](test-converge-candidate-evidence.md) · [Reproduce the SQL constraint-name collision in the locked-suite candi...](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Af1089e4e-d97b-403e-9029-9f32a7ef4078%3Adelegate-task%3A0b568503-9262-4c31-8b26-80688e00a434)

## Fingerprints and scope

| Input | SHA-256 |
| --- | --- |
| `test-converge-candidate-evidence.md` | `02D2E9A5366C0B4B2A52BB5ED3946CDC763C2095149291A05B6FAB3CA5AAA128` |
| `ChildrenAndCatechistsPersistenceTests.cs` candidate | `7CB93DEDEBFCF58812D1B83792CE54216BC3FE63AB0E47C04CC0AAA2BC120317` |
| Same file in the reviewed Round 1 snapshot | `F5D53DA8E7C71D75F015726A0B323BDF0456B596895DC84E0633F5465C6497CC` |
| Previous `test-lock.json` | `7BF2CCA26E97F4BBD3C5A0AF08E2D6F683C074B8227B09C626105F797A8260A1` |
| `after-state-round-1.manifest.json` | `C94D93FE9B30B71A6F0A167EDCC38585955EBBA6350728BCD993FF2EE78A71B5` |

QA executed `PreviewTests children-and-catechists -Evidence docs/features/children-and-catechists/test-converge-candidate-evidence.md` through the canonical verifier under PowerShell 7.6.11. It returned the approved digest and exited 0. `CheckApprovals` also exited 0.

All 45 Round 1 snapshot hashes match the manifest. The live checkout differs from that manifest only in the candidate test file. The configured command and three input scopes match the prior lock, covering the SDK selector, test project, and the Acceptance directory. The Acceptance directory contains the same 12 files. Of the 14 locked fingerprints, only the candidate test file differs. The independent live aggregate for the 106 files under `src` and `tests` excluding `bin` and `obj` is `1CACB805F175CA8C43751B0F9AD557B66FD3044EE64EBC42B054C55B2BAC18A8`, matching both author-recorded run boundaries. [Round 1 manifest](after-state-round-1.manifest.json) · [Previous lock](test-lock.json)

## Executed evidence and coverage

QA independently inspected the Cursor command execution for `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` on SQL Server LocalDB. The full net10.0 suite exited 1 with 2 failed, 460 passed, and 0 skipped out of 462. Both failures reached the HTTP status assertion. [Cursor execution record](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Af1089e4e-d97b-403e-9029-9f32a7ef4078%3Adelegate-task%3A0b568503-9262-4c31-8b26-80688e00a434)

| Contract | Test discrimination | Observed outcome |
| --- | --- | --- |
| TC-05 / AC-11 and TC-08. SQL 2627 must map only the actual assignment pair key to a duplicate assignment. | A different valid pair reuses a catechist with a fixture-only unique constraint whose name starts with the pair-key name. The test checks the generic, safe error contract and unchanged assignment rows. | Expected 500, observed 409. The unchanged actual pair-key test passed. |
| TC-05 / AC-11 and TC-08. SQL 547 on assignment insert must map only a named assignment FK to field validation. | A fixture FK with the classroom FK name as a prefix targets an empty fixture table. The authorized POST uses real parents and reaches the database. The test checks the generic, safe error contract, no assignment row, and both parents still present. | Expected 500, observed 400. The unchanged actual-FK insert cases passed. |
| TC-07 / AC-14. Actual parent-delete FK conflicts must retain the documented mapping. | The existing real-provider cases verify both parent types and their retained rows. The mismatch between FK and deleted entity remains a source-verification requirement for CAC-R1-001. | Existing positive cases passed. The replacement delta adds executable negative coverage for assignment inserts. |

The status assertion fires before the provider signal, response-body, and durable-state assertions in both RED cases. Stage 7 must rerun the complete locked command with the corrected mapper to verify those assertions, and Stage 8 must confirm exact constraint identity and matching operation and parent type in the reviewed correction. [Technical contract](spec.technical.en.md#data-and-transaction-contracts) · [Provider tests](../../../tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs#L623)

The coordinator may record this decision with `LockTests`, using the approved digest, bound evidence, a fresh reference to this QA decision, and CAC-R1-001 as the replacement reason. Verify the new lock before resuming Stage 7.
