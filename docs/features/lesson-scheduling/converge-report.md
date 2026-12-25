Status: PASS

# Independent Converge review

Hard mode, Stage 8, round 1. Reviewer project chat `01a29963-447d-7260-b17a-f9e3a852a0e0`. Coordinator chat `01a29930-20c1-74e0-aadf-7ec210615553`. Independent Checklist chat `01a2994d-1e4f-7ad3-80a0-3e14d902d6e7`. Source authors were `/root/lesson_domain_api` and `/root/lesson_sql`, with `/root/lesson_dev` responsible for the locked tests and implementation verification. Independent QA lock owner was `/root/lesson_test_qa`.

## Review target and method

Applied thermo-nuclear-review to the authorized before/after diff with source inspection for surrounding authentication, startup, data access and logging. The protected baseline is `.artifacts/lesson-scheduling/before` at Git base `49b0117995018aa88fd7ccf42d583bd6f462d0c9`. The tested result is `.artifacts/lesson-scheduling/implementation/20261221T161355147Z/after`. Both 32-path inventories match Tasks. The baseline has 12 preserved files and 20 explicit absences. All 32 after files match the recorded SHA-256 and the live checkout. The two baseline Git blob comparisons that differed at the byte level matched by line content. Review used the exact preserved bytes and excluded unrelated checkout changes.

All 20 frozen handoff fingerprints matched. The table below also records this handoff's fingerprint. The English Checklist has a passing verdict. `CheckMode` identified Hard Converge, `CheckApprovals lesson-scheduling` passed and `CheckTestLock lesson-scheduling` passed. The locked QA replacement is candidate `794006797496F22E1D1DAA1CFDF4488C9B2C39C143470E149C4A7089595FC199`.

## Criterion reconciliation

| Criteria | Verified outcome and evidence |
|---|---|
| AC-01, TC-01 | Catalog policy applies to all five routes using one independent action each. Contract tests cover anonymous, Administrator-only, unrelated and exact grants, cross-account access, revocation and authorization before binding. The two startup theory cases exercise empty and predecessor databases, the four exact pairs, no automatic scheduling grants, retention of legacy role/grant and Catalog data, and restart reconciliation. |
| AC-02, AC-03 | Contract tests check UUID and Location, optional note, committed parent and complete lessons, December Sundays, inclusive endpoints, canonical weekday duplicates, invalid rules, the last SQL date and 2,101 occurrences. The shared recurrence maps day numbers to Monday-first masks and finishes after the final valid day. |
| AC-04, AC-05, TC-02 | Contract and persistence tests cover strict same-day time ordering, fractional times at SQL tick precision, allowance omission, preservation, reset, invalid inputs and bigint limits. The migration adds exactly the parent and detail tables, date/time and allowance types, required FK, composite detail key, checks and named indexes. The implementation evidence records the successful EF pending-model check. |
| AC-06, TC-03 | Verified one SQL statement per read by source inspection. Detail uses `AsSingleQuery` with the correlated date-ordered lesson projection. List issues one SQL query with `COUNT_BIG`, `OUTER APPLY` and ordered paging, retaining the total for an empty page. Startup requires RCSI. Lifecycle and paused-write concurrency tests cover both statuses, page boundaries and whole committed versions from a second host. |
| AC-07, AC-08, TC-04 | The writer checks the existing and proposed first lesson as applicable, after acquiring the gate and immediately before commit. Vietnam time conversion retains full precision and follows the shared zone convention. Lifecycle and concurrency cases exercise midnight, strict equality, an ineligible replacement, lock-wait cutoff and post-write rollback. |
| AC-09, AC-10, TC-05 | SQL joins active parents, filters the inclusive date window and exact weekday mask, excludes the current UUID, and uses strict half-open overlap predicates. Its ordered single result reports only date and hours. Tests cover cross-account conflicts, containment, equality, adjacent windows, differing weekdays, allowances, a late conflict, and preservation of committed state on 409 and induced SQL lock timeout on 503. |
| AC-11, TC-05 | The transaction-owned scheduling lock covers the conflict check and all mutations under one Read Committed transaction. Details are flushed in bounded batches within that transaction. The independent-host create/create and create/update cases observe the shared SQL lock and verify one winner and a conflict for the other request. |
| AC-12, AC-13, TC-06 | Lifecycle tests verify stable UUID and audit history, full replacement on recurrence changes, and untouched detail rows on metadata changes. Cancel retains data for list and detail, releases reserved times at commit and rejects later writes. The queued update case observes a prior cancellation after the gate. |

## Test provenance

The recorded runner command was `dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts`. The sanitized output reports exit code 0, 19 passed, zero failed and zero skipped in 26 seconds. Its SHA-256 matches the preserved run's sanitized log. I independently recomputed the digest with `PreviewSnapshot` over the implementation evidence and reconciled its path hashes with the after manifest, the protected copy and the live files. The original test execution evidence supports the verdict.

Workflow-Snapshot-SHA256: B5C8D9DBB4732CFD1210B2DCF905D94993A5FC4D3FBA3F2C8CA84B911A2A9A37

## Findings and evidence limits

No blocking findings or security red flags. Scheduling problems use fixed text and the existing trace identifier. The overlap payload contains the approved date and interval only. Request logs use static route templates, and the configured log allowlist excludes SQL and framework exception logging. The application logger records a fixed failure message and trace identifier.

The user's test scope was the dedicated feature command. Predecessor suites were outside that run. Their positional current-head checks and fixed vocabulary totals can fail against the new additive migration and totals of seven functions, seven actions and 33 pairs. The 23 bootstrap grants are preserved. See the [existing assertions listed in Analysis](analysis.md#existing-assertions-affected-by-the-additive-migration-and-vocabulary). The locked suite covers the new migration and startup behavior with both fresh and predecessor data. The read statement shape and the date-leading conflict index were reviewed in source. The supplied run provides no representative-volume SQL query plan or deployment-time latency measurements.

## Verified SHA-256 inputs

| Path | SHA-256 |
|---|---|
| `docs/features/lesson-scheduling/spec.business.en.md` | `62A04C6924E4047FCB77F36A61B8477E7943D987F2077324BE047CA7664C7145` |
| `docs/features/lesson-scheduling/spec.technical.en.md` | `FBF31AC753DD7E9677514F1523CB80053F7023134E508A2F5DBD6045B2BE9765` |
| `docs/features/lesson-scheduling/plan.en.md` | `64975681A13071F8944AABA2F27A163DED944164DA832D51506F319ECC202E95` |
| `docs/features/lesson-scheduling/analysis.md` | `E5184D1755352D663675B69E0877C03EE49581EF235C31380AAD912620EF44AF` |
| `docs/features/lesson-scheduling/tasks.md` | `D2BC17A8A82ED7692668EA8FC43EC16879F7939C0A9938C3730591EDC5276311` |
| `docs/features/lesson-scheduling/approval-business.json` | `9D866826D4F04BF193822E7A66E7476860FDADB7A2F95EE8266B3D29F69A1D61` |
| `docs/features/lesson-scheduling/approval-plan.json` | `C6C56D482313A82671AAA859621BF45FD2C932C3BCBB2C986E53C55CEBFC4755` |
| `docs/features/lesson-scheduling/handoff-checklist.md` | `063A3D3D87960AD8F2CF9788A07AB90B99358071AB3B03606ECC3BAFAB0D9827` |
| `docs/features/lesson-scheduling/checklist-report.md` | `BC91AA04EF307D7AD4F696E8E055FDCFD08B4F400709064B903D7757DE37BB10` |
| `docs/features/lesson-scheduling/test-lock.json` | `FF9CDC83E711345DFD38B4F516C0995DEA5DCF3A3AD8BDAE32E842A0F4DF1B56` |
| `docs/features/lesson-scheduling/test-evidence-fixture-fixes.md` | `1172D48DA370F1BE89E18C43C8D07E566369FA7DC32BBD4A7938C8F6F9DBC102` |
| `docs/features/lesson-scheduling/implementation-evidence.md` | `E42A04169548B028F97FEECA18F26A3D1506C97A3C13C0931ABA805458B9FBCC` |
| `docs/features/lesson-scheduling/before-state.manifest.json` | `C53830F8DFB0E01BA8D1A0AAA9569EB47A2093A5BA9B419DEBCD0BEC042E73ED` |
| `docs/features/lesson-scheduling/after-state.manifest.json` | `7340B4E2D7D32CA75CE677C0119C3CE91C19F383DEB62DF2E921C53949DFE7F6` |
| `docs/features/lesson-scheduling/test-output.log` | `7559DAE574943EB8B53B2B9F70635E9013831C0588B9441F6E22B6059A554B73` |
| `workflow/WORKFLOW.en.md` | `47C86CBF75B6FAA8246B76C1B6C7B42ADE0D40EAB9C6A7716E625FAB6A09FC7E` |
| `workflow/modes/HARD.en.md` | `1A0DA52DCB08AAACC6506839259638A90CE882C53B881AD107F0FA6779999C73` |
| `workflow/README.md` | `05C1E680735153322CDC05733834FE8CDE1F288E3EA5171AFCC334F9DFE7D4FA` |
| `workflow/templates/handoff-converge.md` | `F142E120638B55BB59518B2E361F859414D0DB080ED484A1FCB2311933D5094E` |
| `C:/Users/Admin/.codex/skills/thermo-nuclear-review/SKILL.md` | `5091011C4490932D40658AE958FB55B9AACA8E2BBA5196860295AB945180E434` |
| `docs/features/lesson-scheduling/handoff-converge.md` | `72A97CE18C9FD7E7FDEE6867DF7FE127F319616C582663DEAF77CD7772B96D90` |

```json workflow-closure
{
  "status": "pass",
  "blockers": [],
  "round": 1,
  "checklistChat": "01a2994d-1e4f-7ad3-80a0-3e14d902d6e7",
  "convergeChat": "01a29963-447d-7260-b17a-f9e3a852a0e0",
  "coordinatorChat": "01a29930-20c1-74e0-aadf-7ec210615553",
  "authorChat": "/root/lesson_dev",
  "reviewTarget": {
    "kind": "snapshot",
    "before": {
      "path": "docs/features/lesson-scheduling/before-state.manifest.json",
      "sha256": "C53830F8DFB0E01BA8D1A0AAA9569EB47A2093A5BA9B419DEBCD0BEC042E73ED"
    },
    "after": {
      "path": "docs/features/lesson-scheduling/after-state.manifest.json",
      "sha256": "7340B4E2D7D32CA75CE677C0119C3CE91C19F383DEB62DF2E921C53949DFE7F6"
    }
  },
  "snapshot": [
    {
      "path": "workflow.project.json",
      "sha256": "3D6FE921E921B1F502D2C396AEB179777EACF1FEB575ADD365E3D7A9FBC141BF"
    },
    {
      "path": "workflow/scripts/Verify-Workflow.ps1",
      "sha256": "640614B3B1753D32638F91C54993B78670C183ECED91D80C88546A3CFE373F79"
    },
    {
      "path": "workflow/README.md",
      "sha256": "05C1E680735153322CDC05733834FE8CDE1F288E3EA5171AFCC334F9DFE7D4FA"
    },
    {
      "path": "tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj",
      "sha256": "E60216E7816022EC4CFCD9B43489E5EBDB4294B060396C8ED1833A9340AB8A2F"
    },
    {
      "path": "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulingFixture.cs",
      "sha256": "27839B22C3AC39FDD534D9F236A071379538F9C0B42D7AB450994B653CC6DF9C"
    },
    {
      "path": "tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleContractTests.cs",
      "sha256": "25646F6E299C140396756E7A458C695D598FE5BD51F63925C27D70ADE82A52BA"
    },
    {
      "path": "tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleLifecycleTests.cs",
      "sha256": "A511302CF889E144872F84404866523E89123D445D70E921438D661869A18015"
    },
    {
      "path": "tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleConcurrencyTests.cs",
      "sha256": "01D3F3D8F8243FC2B9D7726A05354E53502E2EB969D4D426702D171B1ABAC7FF"
    },
    {
      "path": "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
      "sha256": "B1B52EE61470BC4787CEF512AB5B04483EEE40368FBC0E546C7F018D5D5242BE"
    },
    {
      "path": "src/EYMManagement.Domain/Catalog/LessonSchedules/LessonRecurrence.cs",
      "sha256": "9F0A1F14E62E50AF718A430356CC74D4E763C44552DC489D0571D9046B249045"
    },
    {
      "path": "src/EYMManagement.Domain/Catalog/LessonSchedules/LessonSchedule.cs",
      "sha256": "782DB46EA8BA1BD15A8EB398399F51A7DDE719C6722E15D61290641672112DA3"
    },
    {
      "path": "src/EYMManagement.Domain/Catalog/LessonSchedules/LessonScheduleLesson.cs",
      "sha256": "0CAE4C79C7E7B9F0EDEDC2E2561EC8B9CC03ECBC47271ED17F0DE1E6B1F0E37B"
    },
    {
      "path": "src/EYMManagement.Application/Access/CatalogPermissionKeys.cs",
      "sha256": "7B3F57134EA1B38BF0ABF42564BC55ADA5C631C5D078BEAA2E34B99C994ED8E4"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/CatalogVietnamTime.cs",
      "sha256": "C88D107FF615FD2582908A361D3CC88E3ECC3CFB43F81EFD0B1D7B2B94881EBE"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/PersonValidationRules.cs",
      "sha256": "81110EF91611C464E2C2C9E2FDFEE7F9E4FFF9CB60098EEE21DB15540EF57968"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Contracts/CatalogErrors.cs",
      "sha256": "D1ED2A1C5AC0444ABA945C934E23FDF18EC5B543AD645EAC288347BDEE0DA62F"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
      "sha256": "49AC5D3AF844DA6C8B45D590F31698E956BFAEFB952092851199DF20F53E3343"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleQueries.cs",
      "sha256": "FE8C6AAF96AFDFE44B80177AF3249B1605E588AF7D5CCB4115EA86DAE0516257"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleCommands.cs",
      "sha256": "BCB9CC900521D5C50BF87D401341E3742B6B68B4519B82757305EC47B8D38B6A"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs",
      "sha256": "5482FF6F1C5717959162D6BCB7B0EB1D253C8EB459509390A4FE30BA6641634C"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/CatalogEndpoints.cs",
      "sha256": "1DD68D8B1E7C9E712C444414C8F0189C339B7E68BDCD31C3E3B528E2F50684AF"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleEndpoints.cs",
      "sha256": "D4F8D1C659297C216EEBC3E859B03C5A0EBD3C0B18994DA2CAC38A8429F60FF2"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleRequests.cs",
      "sha256": "86D0B203DB49DC06648E39D125A618DE949B2CBF489611E6D14FF62002470A50"
    },
    {
      "path": "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
      "sha256": "F46AEF310F0606082D81326CFB0076375F5C0EF6F13DA5E3ED4BD95AE247C387"
    },
    {
      "path": "src/EYMManagement.Infrastructure/DependencyInjection.cs",
      "sha256": "5AA43A90E21B663075BE8ABA0BF8D96533CC08A90C9E9396B3364EC626DADE1B"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/LessonScheduleModel.cs",
      "sha256": "63B84A1CC7769A0412FCD4DB8D83E51B687E0D5E53C4CD00E136EC97D6411766"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
      "sha256": "6EAAE92DE1D107001AD47D38DD5E03F8D31D7A9A35349C60A56C30E02DCB4AC8"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs",
      "sha256": "D3F8BE82125149FF71251D79F8A077CF963FD36E37BDE24C61F3FA45753CB3F6"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs",
      "sha256": "CF62B4F788986AB7627226D6C41636732E5A3CE7EDD3B2D545098403868CB712"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20261221000000_AddLessonSchedules.cs",
      "sha256": "EE6CB6F79D40C4597DD876A61AED4162E097A882150F99DE61F5E2EA25F2D7CA"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20261221000000_AddLessonSchedules.Designer.cs",
      "sha256": "187D551145422F7BADB2AD1DC72516439561243BA3DF2C39B910A7B2B4E236C4"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
      "sha256": "4D95278D4F8332A16659DB12F14C56D0B0F732E2978032C0EA30D1903DF4C013"
    }
  ],
  "artifacts": [
    {
      "path": "docs/features/lesson-scheduling/spec.business.en.md",
      "sha256": "62A04C6924E4047FCB77F36A61B8477E7943D987F2077324BE047CA7664C7145"
    },
    {
      "path": "docs/features/lesson-scheduling/spec.technical.en.md",
      "sha256": "FBF31AC753DD7E9677514F1523CB80053F7023134E508A2F5DBD6045B2BE9765"
    },
    {
      "path": "docs/features/lesson-scheduling/plan.en.md",
      "sha256": "64975681A13071F8944AABA2F27A163DED944164DA832D51506F319ECC202E95"
    },
    {
      "path": "docs/features/lesson-scheduling/analysis.md",
      "sha256": "E5184D1755352D663675B69E0877C03EE49581EF235C31380AAD912620EF44AF"
    },
    {
      "path": "docs/features/lesson-scheduling/tasks.md",
      "sha256": "D2BC17A8A82ED7692668EA8FC43EC16879F7939C0A9938C3730591EDC5276311"
    },
    {
      "path": "docs/features/lesson-scheduling/approval-business.json",
      "sha256": "9D866826D4F04BF193822E7A66E7476860FDADB7A2F95EE8266B3D29F69A1D61"
    },
    {
      "path": "docs/features/lesson-scheduling/approval-plan.json",
      "sha256": "C6C56D482313A82671AAA859621BF45FD2C932C3BCBB2C986E53C55CEBFC4755"
    },
    {
      "path": "docs/features/lesson-scheduling/handoff-checklist.md",
      "sha256": "063A3D3D87960AD8F2CF9788A07AB90B99358071AB3B03606ECC3BAFAB0D9827"
    },
    {
      "path": "docs/features/lesson-scheduling/checklist-report.md",
      "sha256": "BC91AA04EF307D7AD4F696E8E055FDCFD08B4F400709064B903D7757DE37BB10"
    },
    {
      "path": "docs/features/lesson-scheduling/test-lock.json",
      "sha256": "FF9CDC83E711345DFD38B4F516C0995DEA5DCF3A3AD8BDAE32E842A0F4DF1B56"
    },
    {
      "path": "docs/features/lesson-scheduling/test-evidence-fixture-fixes.md",
      "sha256": "1172D48DA370F1BE89E18C43C8D07E566369FA7DC32BBD4A7938C8F6F9DBC102"
    },
    {
      "path": "docs/features/lesson-scheduling/implementation-evidence.md",
      "sha256": "E42A04169548B028F97FEECA18F26A3D1506C97A3C13C0931ABA805458B9FBCC"
    },
    {
      "path": "docs/features/lesson-scheduling/before-state.manifest.json",
      "sha256": "C53830F8DFB0E01BA8D1A0AAA9569EB47A2093A5BA9B419DEBCD0BEC042E73ED"
    },
    {
      "path": "docs/features/lesson-scheduling/after-state.manifest.json",
      "sha256": "7340B4E2D7D32CA75CE677C0119C3CE91C19F383DEB62DF2E921C53949DFE7F6"
    },
    {
      "path": "docs/features/lesson-scheduling/handoff-converge.md",
      "sha256": "72A97CE18C9FD7E7FDEE6867DF7FE127F319616C582663DEAF77CD7772B96D90"
    }
  ],
  "test": {
    "command": "dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts",
    "exitCode": 0,
    "evidence": {
      "path": "docs/features/lesson-scheduling/test-output.log",
      "sha256": "7559DAE574943EB8B53B2B9F70635E9013831C0588B9441F6E22B6059A554B73"
    }
  }
}
```
