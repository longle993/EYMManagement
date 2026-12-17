# Stage 6 QA replacement decision — Children and catechists

**APPROVED.** Independent Codex QA `/root/qa_converge_candidate` approves candidate `6282543524CF1B70CF14798EECBB6AC11B89F06DD6C2AB84C66484007B15316A` with evidence SHA-256 `98BEBF46364F175BB4F473882A415CFD94F14F5B5E96D368CE6FCED0A84980E1` for CAC-R1-001 and CAC-R2-001 under the mixed workflow. QA reviewed the candidate separately from the Cursor test author. [Round 2 findings](converge-round-2.md) · [Candidate evidence](test-converge-round-3-evidence.md)

## Verified inputs

| Input | SHA-256 |
| --- | --- |
| Candidate persistence test file | `5ABC67C24E3CCE12A209BA352261F4275E9562E0EFCDA93D19C9D35F870529C5` |
| Round 2 manifest | `0451A903ED01409158F7B3E3BCD816C40D823C62C0B77642A7EF9F4E41B388A1` |
| Round 2 report | `CF1BC2EFAA399F778433EED56371EF82E8EC0D7D07701E34D9957CA44F371495` |
| Previous lock | `FE3E9406A15484A02C55155BE80CB709378AADC6C49156B0CB5E8948EE8F0C4E` |

Canonical `PreviewTests` exited 0 under PowerShell 7.6.11 and reproduced the approved digest. All 45 Round 2 snapshot files match the manifest. The live checkout matches 44 of those 45 files and 13 of the 14 locked inputs. The sole difference in both comparisons is the candidate test file, which adds nine cases and drops its UTF-8 byte-order mark. The configured command, scope and 12 Acceptance files are unchanged. [Round 2 manifest](after-state-round-2.manifest.json) · [Prior lock](test-lock.json)

## Recorded run and test discrimination

The Cursor execution for the full SQL Server LocalDB command `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` exited 1 with 9 failed, 462 passed, and 0 skipped out of 471 in 3 m 6 s. The nine failures reached the HTTP status assertion. The coordinator independently inspected Cursor activity item `turn-item:provider:cursor:native-item:toolu_01RgHy2YMHVjJdh6ymyYmBVi` after QA's direct activity lookup failed. QA independently verified the exact evidence hash, candidate content, and matching test and source fingerprints. [RED evidence](test-converge-round-3-evidence.md) · [Make the French SQL test verify configured language and behavior](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3Adc9af83b-99af-4147-9212-0e5a4f58d048%3Adelegate-task%3A894ff64d-8fa3-49d2-8f53-46f3a7158b0e)

| Finding and criteria | Test discrimination | RED outcome |
| --- | --- | --- |
| CAC-R1-001 · TC-05 / AC-11 and TC-08 | A real 2627 on an unrelated unique constraint and a real 547 on an unrelated FK use bracket-delimited names that contain the real identifier followed by framing punctuation. Both assert a generic response with no diagnostic or ID leakage and check durable state. | Expected 500 for both. Observed 409 on the unique constraint and 400 on the FK. Existing plain-suffix and genuine-constraint cases passed. |
| CAC-R2-001 · TC-05 / AC-11, TC-07 / AC-14, and TC-08 | The fixture passes `Current Language=French` to the host and independently establishes French as the initial language with a separate connection using the same configured string. The save hook runs the competing write, leaving application save-time language unconstrained. The seven cases exercise the actual pair key, both assignment insert FKs, both assignment parent-delete FKs, and the preexisting year and division delete mappings. | Expected four 409 cases from parent deletes, one 409 from duplicate insertion, and two 400 field errors. All seven returned 500. |

Stage 6 approval covers the expected RED baseline. The coordinator records the new lock with this fresh QA reference, then verifies it before Stage 7 changes source. Stage 7 runs the full command under the saved lock to verify problem details, provider numbers, and durable-state assertions that follow the failed status checks. Final Converge verifies both findings against the corrected source and passing run. The closing sentence in the author evidence places lock replacement after green. The canonical workflow places replacement before implementation. [Technical contract](spec.technical.en.md#data-and-transaction-contracts) · [Canonical test lock procedure](../../../workflow/WORKFLOW.en.md#test-lock)
