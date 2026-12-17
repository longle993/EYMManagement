# Stage 6 QA decision — Children and catechists, final recheck

**APPROVED for `LockTests`.** Approval applies to the exact canonical `PreviewTests` digest `7CEAC450024C4CF730A302A5FF8E6434F52AA42A8BF620567B8A2FB8DC892445` and `test-evidence.md` SHA-256 `5957A261CF265FE102A2A1D95AC39EBB019ECC7A0C82696A27EF44CB7ADD44DD`.

Independent reviewer context `/root/qa_lock_recheck` served as Codex `qa-test-engineer` on GPT-6.2 Sol Medium under the mixed profile. The author was a separate Cursor Claude Sonnet 5.5 context with Medium selected through T3.

## Criterion evidence

| ID | Criterion | Decision and evidence |
| --- | --- | --- |
| QA-T01 | TC-08 static route logging | **Verified.** `HttpContractTests.cs:350–360` now requires the named structured `Path` scalar to equal the exact canonical matched template or the exact string `unmatched`. `ScalarOf` checks the property exists and is scalar. A missing property, rendered-message-only mention, or a value such as `unmatched route` fails. The existing privacy and matched-route checks remain in place. The legacy Classroom route still exercises the old logger without calling a new feature route. |
| QA-T02 | TC-08 request privacy | **Verified in round 2.** The test checks the actual bearer value and fixture subject without emitting them on failure. |
| QA-T03 | TC-08 and T2 predecessor migration | **Verified in round 2.** The separate migration test uses an existing route to verify ordered history, schema and legacy row preservation independently of the new endpoints. |

The [round 2 report](test-baseline-qa-report-round-2.md) records the carried-forward verified findings and the canonical collection route note. The [round 1 report](test-baseline-qa-report-round-1.md) records the unaffected AC-01–15, TC-01–08, CL-01 and CL-02 decisions and test mapping.

## Exact command, scope and observed behavior

- Independently reproduced canonical `PreviewTests` with PowerShell 7.6.11, the current evidence path and exit 0. The revised `HttpContractTests.cs` SHA-256 is `62B34E7DB7066F179A3798C6D6B6082205577B90E4EA970F1409D8FEB4098C88`.
- The exact configured command is `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`. The lock candidate fingerprints 14 inputs across `global.json`, the test project and the full `Acceptance` directory, including fixtures and the token issuer. The seven authorized acceptance files are the only changes in the test tree. HEAD is `f19b34d2f78e91a850139d29157770e8a71e81cd`, with production source, SDK pin, and test project clean.
- The author’s recorded rerun built successfully and exited 1 on SQL Server LocalDB, with 267 expected failures, 194 passes and zero skips across 461 tests. The failure breakdown records 260 missing feature-route setup failures, four missing migration-history rows, two missing OpenAPI entries, and the already verified Classroom raw-path privacy failure. The unmatched case still stops in feature setup. QA verified the revised assertion statically and relied on the author’s rerun evidence for this candidate.

The coordinator can record `LockTests` for this exact approved candidate.
