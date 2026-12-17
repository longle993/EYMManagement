# Excel remediation release verification

This file records the Stage 7 release checks that were actually run. The original [release-verification.md](release-verification.md) is unchanged. Published Excel open/save, the previous-JWT database upgrade, and the 100,001-row working-set measurement were not repeated in this session.

## Completed checks

| Check | Exit | Result |
| --- | ---: | --- |
| CheckApprovals, `excel-import-export` | 0 | Passed after implementation. |
| CheckTestLock, `excel-import-export` | 0 | Passed after the drifted export test was restored to the locked bytes. |
| EF `migrations has-pending-model-changes` | 0 | No pending model changes. Local EF tooling built the current Infrastructure and API projects. |
| Infrastructure package advisory, including transitive packages | 0 | No vulnerable packages reported from the configured NuGet sources. |
| Pagination suite | 0 | Passed 18, failed 0, skipped 0. |

The runbook in `src/EYMManagement.Api/README.md` now records the import interpretation prefix `EYM/child-import/2`, the private root variable `EYM_WORKBOOK_ROOT`, the 5 MiB / 512 MiB / 1 GiB / 64-file quotas, the 16-deletion and 24-hour recovery limits, and the difference between `excel_busy` and `storage_busy`.

## Not repeated

The published host was not started from an unrelated directory. Desktop Excel did not open the new blanks. The authorized roster download of 100,001 rows was not measured, so there is no new working-set delta to compare with 134,217,728 bytes. Those R07 steps still have to be run against this source before a release claim.

## Suite context for the release gate

The exact locked command, before the export-test restore, reported passed 651, failed 5, skipped 0, total 656. Four of those failures passed when run again by themselves (122 cases, exit 0). The remaining failure is the locked pre-start export case, which already returns `503 excel_busy` and then reads the unbuffered response body a second time. Details are in [implementation-evidence-remediation.md](implementation-evidence-remediation.md).
