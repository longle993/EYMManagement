# Independent Stage 6 QA decision — replacement Test Lock

**APPROVE** exact isolated replacement candidate `4CB94E3A0D3EEC4D94ABD886752D5BE5A5D9A032F744D5CC1D202474ADA3C2F0` bound to `test-evidence-replacement.md` SHA-256 `DA64FA81603F05C42D759C0E1FD0E437F960BCDAD635DAD44336DCB86A2CFD61`. Independent QA context `/root/predecessor_qa` reviewed the candidate authored by `/root/test_author`. The coordinator may record this replacement and archive its predecessor, `FAF6257ED5A5DC30A6D337F92E2E02B3F06093C5BFD1B6914A1FFD36C79B6FBC`. [Replacement evidence](test-evidence-replacement.md) · [Original QA decision](test-qa-review-final.md)

**Replacement reason.** Correct the invalid fully blank-row fixture and refresh the bearer for the post-expiry state check. The two populated invalid rows preserve the valid sibling and the expected 422 response. Reauthentication uses the same fixture actor, occurs after the verified 409 response and preserves both no-write assertions. I reversed only these edits in memory and reproduced both original test pins exactly. Every other saved lock input matched.

The verifier passed feature approvals and reproduced the exact replacement digest using `PreviewTests catechist-classroom-excel -Evidence docs/features/catechist-classroom-excel/test-evidence-replacement.md`. All 61 authorized source and test hashes match the replacement evidence, current checkout and protected round-1 snapshot. The author attests to unchanged production during the correction. The first integrated-run log remains intact, but it does not provide an independent byte inventory for that earlier production state. The original red evidence and log still match the prior approval.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
```

The captured replacement log SHA-256 `4CCEA19F15FE3F93AA24841F59A1E8F020D4FA47E18C18849E46665534ABB829` shows compilation and 43 passed, zero failed or skipped. The evidence records exit 0. The earlier integrated log SHA-256 `2FF35336D72D5EB4DDB7873FADF8B142520EB82749EE66DF2D5D4B4A2B1981CC` shows 40 passed and exactly the two corrected fixture failures. I reviewed saved output and executed no API tests.

Record the replacement and complete the separate Stage 7 checks with the recorded lock and exact scoped command. The original isolation permission applies. All five predecessor successor decisions and shared promotion remain pending. The predecessor suites compiled with the project where included and their unfiltered locked commands were outside the execution scope. [Predecessor disposition](predecessor-lock-preparation.md)
