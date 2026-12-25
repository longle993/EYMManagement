# Implementation evidence

Stage 7 · Hard · Codex · `/root/lesson_dev`, `/root/lesson_domain_api`, `/root/lesson_sql`.

The exact locked command exited **0**. All 19 dedicated acceptance cases passed in 26 seconds, with zero failures and zero skipped. The runner verified business and Plan approvals and the QA-replaced lock before execution. It rechecked the lock and the identical source snapshot after execution. The approved QA test candidate is `794006797496F22E1D1DAA1CFDF4488C9B2C39C143470E149C4A7089595FC199`. [QA lock](test-lock.json) · [Replacement fixture evidence](test-evidence-fixture-fixes.md)

```powershell
dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts
dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api
```

EF built successfully and reported no model changes since the latest migration. `CheckTestLock` also passed for `catalog-excel-openapi-followup`, `catechist-classroom-excel`, `excel-import-export`, and `jwt-identity`. No predecessor application suites ran.

- Tested source snapshot `B5C8D9DBB4732CFD1210B2DCF905D94993A5FC4D3FBA3F2C8CA84B911A2A9A37`.
- [Test output](test-output.log) SHA-256 `7559DAE574943EB8B53B2B9F70635E9013831C0588B9441F6E22B6059A554B73`.
- [Before manifest](before-state.manifest.json) SHA-256 `C53830F8DFB0E01BA8D1A0AAA9569EB47A2093A5BA9B419DEBCD0BEC042E73ED`.
- [After manifest](after-state.manifest.json) SHA-256 `7340B4E2D7D32CA75CE677C0119C3CE91C19F383DEB62DF2E921C53949DFE7F6`.
- Base Git revision `49b0117995018aa88fd7ccf42d583bd6f462d0c9`. The before and after manifests refer to the preserved bytes for the 32 paths authorized in Tasks. The after manifest and snapshot below contain identical path hashes.

## Changed paths

- Scheduling recurrence, lifecycle, application contracts and handlers, API routing and binding, and SQL persistence live under the respective `Catalog/LessonSchedules` directories in Domain, Application, API, and Infrastructure.
- Shared changes cover Catalog route registration and problems, permission vocabulary, Vietnam time validation, infrastructure registration, the Catalog model and SQL unit of work. The new additive migration is `20261221000000_AddLessonSchedules` with its designer and the updated Catalog model snapshot.
- The dedicated suite lives in `tests/EYMManagement.Api.LessonScheduling.Tests`. The feature-specific workflow selection spans `workflow.project.json`, `workflow/scripts/Verify-Workflow.ps1`, and `workflow/README.md`. The complete authorized paths are in [Tasks](tasks.md#candidate-implementation-and-new-test-paths) and the snapshot below.

## Criterion evidence

| Criteria | Verified result |
|---|---|
| AC-01 | All five routes require their own explicit grants across accounts and respect revocation. Fresh and upgraded startups provision exactly four scheduling pairs and no implicit scheduling grants. |
| AC-02, AC-03 | Creates assign a UUID, expose the Location and commit a complete recurrence. Example December dates, inclusivity, weekday set normalization, the last SQL date, 2,101 occurrences and invalid rules passed. |
| AC-04, AC-05 | Same-day ordering, SQL precision to one tick, zero defaults, reset, preservation, bigint maximum and invalid values passed. |
| AC-06 | Active and cancelled schedules have ordered paging with a stable count. Independent-host detail and list requests observed committed versions during paused writes. |
| AC-07, AC-08 | Existing and proposed schedule boundaries passed at Vietnam midnight and fractional precision. Tests crossed the boundary during lock waits and after writes and verified rollback. |
| AC-09, AC-10 | Cross-account overlaps, containment, equality, adjacency, other weekdays, ignored allowances, self-exclusion and earliest conflict passed. Rejected writes left committed data intact, including after induced SQL timeout. |
| AC-11 | Independent hosts waited on the same SQL writer lock. The create/create and create/update races produced a single committed reservation with a conflict for the loser. A queued update observed a prior cancellation. |
| AC-12, AC-13 | Changes preserved schedule UUID and audit history, retained lesson rows for metadata-only updates, and replaced recurrence details when required. Cancellation preserved the schedule and lessons, freed the interval, and rejected later writes. |

The additive migration changes the expected current migration head. The global vocabulary totals change to 7 functions, 7 actions and 33 pairs, while seeded grants remain 23. Existing predecessor tests still assert positional migration heads or the earlier totals and may fail when later executed against this source. The authorized suite verifies fresh and upgraded startup and the exact scheduling vocabulary. [Existing assertions affected](analysis.md#existing-assertions-affected-by-the-additive-migration-and-vocabulary)

```json workflow-closure
{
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
  ]
}
```
