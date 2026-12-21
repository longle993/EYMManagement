Status: FAIL

# Hard Converge round 2 | Catechist and Classroom Excel

Both round-one findings are verified fixed. One new correctness finding blocks TC-03 for the isolated candidate. The locked feature run passed all 43 cases.

## Independence and review target

- Codex `spec-driven-workflow` Hard reviewer in fresh project chat `01a29296-b545-7311-aa19-2e8912ec3a93`. Checklist chat `01a29210-205d-7ef1-a1e9-d014f50d92a5`, coordinator chat `01a291f7-4bd0-7d42-8867-a2481cd9f257`, prior reviewer chat `01a29271-74c3-7f40-a16d-c6288d4e23ba`, fixing context `/root/test_author`, and replacement Test Lock approver `/root/predecessor_qa`.
- Reviewed the protected snapshots with the `thermo-nuclear-review` skill. Used scoped source inspection for dependencies because the isolated checkout has no current Graphify graph. Checkout `C:/Users/Admin/AppData/Local/EYMManagement/catechist-classroom-excel-worktree`, Git HEAD `d17d2bea2b97c97ebeb03c07d05c10e688de2995`.
- Verified handoff SHA-256 `B7DA3569D1A280387DCA96114B35865D5709D3FFD32CA58F0853A7480334C35E` and all 26 input fingerprints declared in its table, including the canonical and round-two implementation evidence. The archived round-one report SHA-256 is `1643155A6C268E08AC38EE34F9A35A36E7A5614F6BFC6C88261647417A643735`. [Frozen handoff](handoff-converge.md) · [Round-one report](converge-round-1.md)
- Before copy `C:/Users/Admin/AppData/Local/EYMManagement/catechist-classroom-excel-review-snapshots/round-1`, identified as the after state in the archived round-one report. Manifest SHA-256 `A9CF119B9289F4D34BE52D248C4F9A6B1DFE48D4EA41C78784E031725A6441D2`. [Before manifest](after-state-round-1.manifest.json)
- After copy `C:/Users/Admin/AppData/Local/EYMManagement/catechist-classroom-excel-review-snapshots/round-2`. Manifest SHA-256 `920B7258092053FB3467C558F590620C78CAF979C405F2F75AC8914180AB299B`. Verified all 61 hashes in each copy and all 61 round-two hashes in the live isolate. Both manifests cover the exact approved Tasks scope. The round-two manifest also matches the test snapshot path for path and hash for hash. [After manifest](after-state-round-2.manifest.json) · [Tasks](tasks.md)
- The protected file comparison identified four changed paths. The other 57 scope entries are byte-identical. [CatalogWorkbookImportEndpoints.cs](../../../src/EYMManagement.Api/Catalog/Workbook/CatalogWorkbookImportEndpoints.cs#L24) · [WorkbookTemplates.cs](../../../src/EYMManagement.Application/Catalog/Workbook/WorkbookTemplates.cs#L30) · [WorkbookSheetReader.cs](../../../src/EYMManagement.Infrastructure/Catalog/Workbook/WorkbookSheetReader.cs#L194) · [WorkbookSheetWriter.cs](../../../src/EYMManagement.Infrastructure/Catalog/Workbook/WorkbookSheetWriter.cs#L12)

## New finding

**CCE-R2-01 · Correctness · Low · Open and blocking · TC-03 · Return to Stage 7.** Blank downloads now defer response copying to a result that runs after the endpoint has returned. If the linked workbook budget expires after the result's initial cancellation check and the copy observes that cancellation before response headers start, the result lets the cancellation exception escape. The endpoint's catch covers result creation and handoff only. With the request still connected, the catalog handler maps the exception to HTTP 500 `server_error`. The workbook transport contract specifies HTTP 503 `excel_busy` for pre-header timeouts. Apply that mapping at result execution for the expired operation budget before headers, preserving request-abort handling, post-header abort behavior, and lease release. This is a new behavior for both blank routes through the changed call site. The finding is based on control-flow inspection. [Changed call site](../../../src/EYMManagement.Api/Catalog/Workbook/CatalogWorkbookImportEndpoints.cs#L86) · [Result copy](../../../src/EYMManagement.Api/Catalog/Children/Export/ExportEndpoints.cs#L77) · [Error mapping](../../../src/EYMManagement.Api/Errors/CatalogProblemHandler.cs#L17) · [Transport contract](../../../src/EYMManagement.Api/README.md#L98)

No new security red flag was identified in the scoped changes.

## Prior findings

| Finding | Status | Verified correction |
| --- | --- | --- |
| CCE-R1-01 | Verified fixed | Both blank routes enter the singleton workbook workspace before generation. The two-slot gate and linked operation lifetime cover generation and the returned file copy. Local cleanup covers a failed handoff. After transfer, the idempotent result lease releases the stream and operation on execution or response disposal. Children still uses the existing blank writer call with the default token. The response status edge case introduced by the new call site is tracked separately as CCE-R2-01. [Admission and handoff](../../../src/EYMManagement.Api/Catalog/Workbook/CatalogWorkbookImportEndpoints.cs#L75) · [Lease](../../../src/EYMManagement.Api/Catalog/Children/Export/ExportEndpoints.cs#L111) |
| CCE-R1-02 | Verified fixed | The column accumulator starts at zero and cannot enter a subsequent iteration above 16,384. The maximum next accumulation is 426,010, within the integer range. Out-of-range references are rejected without overflowing, while the existing row and canonical-reference checks still apply. Invalid cell references and unparseable merge bounds take the fixed invalid-package path. Catalog preview returns the 422 report with no confirmation data. The package issue has no cell coordinates. [Column bound](../../../src/EYMManagement.Infrastructure/Catalog/Workbook/WorkbookSheetReader.cs#L194) · [Preview mapping](../../../src/EYMManagement.Application/Catalog/Workbook/Import/CatalogWorkbookImport.cs#L39) |

## Criterion evidence

| Criteria | Result | Evidence |
| --- | --- | --- |
| AC-03 | Verified | Both screens' blank templates and populated round trips passed. Invalid workbook transport remains covered. The reader correction was verified in source. |
| AC-12 | Verified | Existing preview coverage checks summary, detailed locations, and absence of writes. Source inspection verifies the corrected package failure retains workbook-level reporting and omits confirmation data. |
| TC-03 | Open | The admission, ownership and coordinate fixes are verified. The newly reachable pre-header timeout path conflicts with the required 503 response. CCE-R2-01 remains open. |
| AC-01, AC-02, AC-04–AC-11, AC-13–AC-15, TC-01, TC-02, TC-04–TC-08 | Verified, carried forward | The new diff does not invalidate the round-one decisions. The exact feature run passed on the round-two state. [Round-one criterion table](converge-round-1.md#criterion-evidence) |

The locked suite covers both screens' blank layout delivery and selected invalid-workbook cases. It does not directly exercise blank admission under contention, the coordinate overflow boundary, or budget cancellation before blank response headers. The findings above distinguish the locked runner result from source verification.

## Approvals and test evidence

- Independent `CheckApprovals` and `CheckTestLock` both passed. `CheckMode` returned Hard, Converge. The passing Checklist and the original round-one Test Lock SHA-256 `DBBFFE39F4032A46EEE32390F0AD82C347123DFB746C5535ACCECC21A6054B2C` match the frozen inputs. The replacement QA decision binding that saved lock remains applicable to the isolated candidate. [Business approval](approval-business.json) · [Plan approval](approval-plan.json) · [Checklist](checklist-report.md) · [Test lock](test-lock.json) · [Isolated QA decision](test-qa-review-replacement.md)
- Independent `PreviewSnapshot` resolved the same digest as the authoritative run. The test snapshot document SHA-256 is `63450001B13C86C6A1CFFFAB535DCC4FC78CFA7F6A559A0295CE028C19B1398B`. [Frozen test snapshot](closure-test-snapshot-round-2.md)
- The recorded command exactly matches the saved QA lock. It ran on .NET 10 against the isolated checkout at the matching HEAD and snapshot. Result was **43 passed, zero failed, zero skipped, exit 0**. Independently verified the captured evidence without repeating the run. Runner log SHA-256 `E781D664515508D6DFEDC3170445956C116F09A18C02DD1E9A9954E7C9F88DBB`. [Runner log](implementation-test-output-round-2.log) · [Round-two implementation evidence](implementation-evidence-round-2.md)

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
```

Workflow-Snapshot-SHA256: 46C45DFAC7EF429ACD9F9B20276BC367698400B6260D9D161101937B9262972C

The open blocker makes this candidate ineligible for a Hard closure block. The independent verdict applies to the isolated implementation. Shared promotion remains blocked by the predecessor approvals. [Predecessor decision](predecessor-promotion-decision.md)
