# Independent Stage 6 Test QA review — revised candidate

**RETURN TO TEST.** Independent QA context `/root/predecessor_qa` withholds approval of exact candidate `1069C067BDF06ACE28FC7A252862B663B56F7AF1857A8FB7CFE6261255523CE2`, authored by `/root/test_author`. The original return remains recorded separately. [Original review](test-qa-review.md)

I independently reproduced the digest with `pwsh -NoProfile -File ./workflow/scripts/Verify-Workflow.ps1 PreviewTests catechist-classroom-excel -Evidence docs/features/catechist-classroom-excel/test-evidence.md`. The evidence hash is `3FC9BE90CCAB2AB1FFDE9310219F66DEA05EDBA0BF33BB4621F0FCC9D921406B`. The feature approvals passed and the PASS Checklist hash matched `F377E1540ECDB65BE5D17D208D4CC5A43D5FE506374B540182A82BBC6E8DA6D5`. The 61 manifest paths exactly equal Tasks scope. The isolated checkout differs from the manifest only on the 14 authorized test paths, and each exact hash matches the evidence. Production matches the baseline. [Evidence](test-evidence.md) · [Tasks](tasks.md) · [Checklist](checklist-report.md)

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
```

The captured runner log hashes to `CCAE946464113D6A2EC73043BCBF75C7E903759BAF12FD12A7DE00CFD9438C74`. It shows 42 executed, 42 failed, zero passed or skipped. The evidence records exit 1. The observed red failures are consistent with the frozen baseline's missing workbook routes, grants, vocabulary pairs, or migration. Later assertions remain unobserved. No API tests ran during independent review.

| Prior finding | Revised disposition |
| --- | --- |
| TEST-01 · AC-04, TC-01 | Executable coverage added. A host-local published bundle restricts the selected template to non-overwrite. The test uses an eligible workbook and distinguishes allowed preview from a recognized overwrite mode rejected as invalid, with no persisted catalog rows. |
| TEST-02 · AC-13 | Executable coverage added. Two hosts share identity, database and Data Protection keys while publishing different revisions of the same template. The old proof is rejected and current proof can confirm the same bytes. |
| TEST-03 · AC-03, AC-12, AC-15, TC-03, TC-08 | Executable coverage added. Kestrel checks bounded fixed-length and chunked reads and mixed Child/Catechist admission. Export capacity, staged quota and pre-transfer lease fault cases check error status, no attachment, cleared files and accounting, and both admission slots returned. |
| TEST-04 · AC-14, TC-07 | **Still open.** The new pruning cases verify bounded oldest-first deletion and retention of a synthetic grace row. Seed and assert preservation of a Child receipt through both maintenance paths and actually replay the genuine zero-count new-screen proof after cleanup, checking its counts and the absence of an additional receipt. The current fixture cannot detect cleanup crossing into Child receipts or verify retained response replay. |
| TEST-05 · TC-05, TC-06 | **Still open.** The committed interleaving and expanded SQL command probe are in place. The facts case uses only short ASCII codes. Add a real exact slot probe with long Unicode codes that share a long prefix and differ at the end, exercising one occupied code and one eligible code, plus the existing cross-year control. The approved Checklist requires this case because ASCII inputs cannot detect truncation or collation drift. |

Address the two remaining cases within the current test files, rerun only the exact configured filter, and submit the revised evidence and digest for independent approval. Report any expected baseline failure before the final assertion and retain all earlier test paths and controls.

The original permission for isolated production-only work still requires a revised exact feature lock approved by QA and a passing feature `CheckTestLock`. All five predecessor successor decisions and shared promotion remain pending. [Predecessor disposition](predecessor-lock-preparation.md)
