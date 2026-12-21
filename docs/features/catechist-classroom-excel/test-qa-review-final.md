# Independent Stage 6 Test QA approval — final candidate

**APPROVE** the exact isolated Catechist and Classroom Excel Test Lock candidate `FAF6257ED5A5DC30A6D337F92E2E02B3F06093C5BFD1B6914A1FFD36C79B6FBC`, bound to `test-evidence.md` SHA-256 `7D896377109CDD31BC56DEA9795A5E7020F34C64ADC440036945A1A14156CFCE`. This is the Hard Stage 6 decision of independent QA context `/root/predecessor_qa`, separate from author `/root/test_author` and the fresh Checklist project chat. [Test evidence](test-evidence.md) · [Checklist](checklist-report.md)

## Exact candidate and observed results

- In the named isolated worktree at `d17d2bea2b97c97ebeb03c07d05c10e688de2995`, `CheckApprovals catechist-classroom-excel` passed and the saved PASS Checklist SHA-256 matched `F377E1540ECDB65BE5D17D208D4CC5A43D5FE506374B540182A82BBC6E8DA6D5`. The manifest equals the 61 authorized Tasks paths. The 14 actual differences are the six narrow predecessor test updates and eight new feature test files. All match the evidence hashes. Production files match the baseline.
- I reproduced the approved digest using `pwsh -NoProfile -File ./workflow/scripts/Verify-Workflow.ps1 PreviewTests catechist-classroom-excel -Evidence docs/features/catechist-classroom-excel/test-evidence.md`. The captured runner log matches `2F1D1BCF1D61C9E09E059B5DDB6AF79E4851812DAB38596E59A41B5B0724AC0B`. The selected run compiled the project and executed 42 feature cases. It exited 1 with 42 expected failures, zero passed and zero skipped. The baseline lacks the routes, grant vocabulary, and additive migration exercised by the tests. Subsequent assertions still require green execution. No predecessor class ran under this filter. I verified the captured run without rerunning API tests.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
```

## Return findings resolved for Test

| Finding | Executable controls in the approved version |
| --- | --- |
| TEST-01, AC-04 and TC-01 | A restricted deployment lists one allowed mode. An eligible workbook previews in that mode and gets the specified rejection for the other recognized mode, without writes. |
| TEST-02, AC-13 | Two deployments using the same template ID and shared Data Protection keys have different revisions. The previous proof fails while a proof for the current revision can confirm the same bytes. |
| TEST-03, AC-03, AC-12, AC-15, TC-03, and TC-08 | Kestrel fixed-length and chunked limits, mixed Child/Catechist admission, and export capacity, quota and lease faults exercise response and workspace recovery. |
| TEST-04, AC-14 and TC-07 | Both maintenance paths assert bounded oldest-first deletion, grace-row retention, and unchanged Child receipt state. A genuine committed new-screen create is replayed after pruning with the original counts, unchanged receipt count, intact remaining rows, and no duplicate entity. |
| TEST-05, TC-05 and TC-06 | The maximum-size case and stale-slot tests use long Unicode codes that share a prefix and differ by suffix, including same-year and cross-year controls and case normalization. The maximum-size case also observes one bounded read with a committed interleaving and verifies a stale confirmation without feature writes. |

The original and intermediate reviews retain their decisions against their respective candidate hashes. [Original review](test-qa-review.md) · [Intermediate review](test-qa-review-revised.md)

The coordinator may record this exact new-feature lock using this decision. After `CheckTestLock catechist-classroom-excel` passes, production-only implementation is authorized in the isolated worktree. Keep shared application and test files and every predecessor lock frozen, run only the exact feature command, and verify the new lock before and after. Further test changes return to Stage 6. This decision approves no predecessor successor or shared promotion. [Predecessor disposition](predecessor-lock-preparation.md)
