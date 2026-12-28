Status: PASS

# Hard Converge Review — current-academic-year (Round 1)

**Stage 8** · **Mode** Hard · **Profile** `codex` · **Role** `reviewer` · **Review Skill** `thermo-nuclear-review`

- Fresh Converge chat reference: `191fdc02-2cd7-4ba8-9e88-f5da98c60f28`
- Coordinator chat reference: `73efad05-630a-4152-9c4e-863347107bfd`
- Checklist chat reference: `mcp:launch:273802ec3a33cfae75659498e60034473e1b89cc3d15e209f650087a18d317b7`
- Author context reference: `a00f701c-a686-475a-8325-8d345adb0549`
- Checkout: `D:/LongLe/Code/EYMManagement-current-academic-year` (branch `codex/current-academic-year`, base `a6de67cedb2175291df9cd06d2c9d40e0928b12f`)
- Handoff opened first: `docs/features/current-academic-year/handoff-converge.md` (`AFA734F590FBD2DC1A4284B2E0965DDA60EC9AD5D7BA5757EF75D884485D470C`)
- Tested snapshot SHA-256: `13288938168F1775C82077BF2184635D1018940D928ACC14CC933BF2F4E5164D`

## Gate, Fingerprint, and Evidence Verification

- `Verify-Workflow.ps1 CheckMode current-academic-year` -> exit `0` (`mode=hard`, `phase=converge`, `legacy=False`).
- `Verify-Workflow.ps1 CheckApprovals current-academic-year` -> exit `0` (`CheckApprovals passed for current-academic-year.`).
- `Verify-Workflow.ps1 CheckTestLock` -> exit `0` for all 6 locked features (`current-academic-year`, `jwt-identity`, `excel-import-export`, `catechist-classroom-excel`, `catalog-excel-openapi-followup`, `lesson-scheduling`).
- All 14 workflow artifacts listed in `handoff-converge.md` (including `handoff-converge.md` itself) and all 22 authorized feature paths matched their expected uppercase SHA-256 fingerprints (`36/36`, `0` mismatches).
- `docs/features/current-academic-year/test-output.log` (`0A08EB72127B79B003C1D9D14769622FAE11FA67B1651F828347198E206530EB`) records `Workflow-Snapshot-SHA256: 13288938168F1775C82077BF2184635D1018940D928ACC14CC933BF2F4E5164D`, exact locked command `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`, and `Passed! - Failed: 0, Passed: 762, Skipped: 0, Total: 762`.
- Non-authorized working-tree changes outside `docs/features/` (`Directory.Build.props`, `global.json`, and historical acceptance/lesson-scheduling test files) were verified with `git diff --ignore-cr-at-eol` to be LF-normalization only (zero content diff) from the historical lock reconciliation.

## Criterion Verification Matrix (AC-01..AC-12, TC-01..TC-08)

| ID | Result | Evidence |
| --- | --- | --- |
| AC-01 | PASS | `20261227000000_AddCurrentAcademicYear.cs` adds non-null `bit` column `IsCurrent` with default `0` and filtered unique index `UX_AcademicYears_IsCurrent`; verified on fresh and pre-upgrade LocalDB in `CurrentAcademicYearMigrationTests` preserving existing years, classrooms, assignments, and audit fields. |
| AC-02 | PASS | `CreateAcademicYearHandler`, `UpdateAcademicYearHandler`, `GetCurrentAcademicYearHandler`, `GetAcademicYearHandler`, `ListAcademicYearsHandler`, and `PageAcademicYearsHandler` project `AcademicYearDto` with `isCurrent` everywhere; verified in `CurrentAcademicYearTests`. |
| AC-03 | PASS | `POST` omitted/`null`/`false` creates ordinary years; `PUT` omitted/`null` maps to `Keep` and `true` on already-current succeeds; manual designation persists across clock rollover and host restart (`CurrentAcademicYearTests`). |
| AC-04 | PASS | `CreateAcademicYearHandler` and `UpdateAcademicYearHandler` run under `EYMManagement.Catalog.Write`, clear any different current row in flush 1 before marking/inserting target in flush 2, and commit atomically; competing selections serialize and pre-commit failures roll back completely (`CurrentAcademicYearConcurrencyTests`). |
| AC-05 | PASS | `UpdateAcademicYearHandler` (`RequireNonCurrent && year.IsCurrent`) and `DeleteAcademicYearHandler` (`year.IsCurrent`) return 409 `current_academic_year_requires_replacement`; post-replacement deletion applies existing `resource_in_use` and eligible-delete paths (`CurrentAcademicYearTests`, `CurrentAcademicYearConcurrencyTests`). |
| AC-06 | PASS | Classroom list, paged list, and workbook export verified with current lookup ID and empty year ID (`CurrentAcademicYearTests`). |
| AC-07 | PASS | Catechist assignment list and paged list verified with current and non-current year IDs and combined classroom/catechist filters before totals (`CurrentAcademicYearTests`). |
| AC-08 | PASS | Explicit-year and omitted classroom filter reads verified before selection and after switches, along with established invalid/unknown ID handling (`CurrentAcademicYearTests`). |
| AC-09 | PASS | `GetCurrentAcademicYearHandler` throws `current_academic_year_not_selected` (404, `"Select a current academic year first."`) while full year catalog remains accessible (`CurrentAcademicYearTests`, `CurrentAcademicYearMigrationTests`). |
| AC-10 | PASS | Permission matrix covers anonymous (401), no grants (403), `VIEW` only, `CREATE` only, `UPDATE` only, `CREATE+UPDATE`, independent related read/export grants, no Administrator bypass, and post-route-auth grant revocation under writer gate (`CurrentAcademicYearTests`, `CurrentAcademicYearConcurrencyTests`). |
| AC-11 | PASS | Switching current year preserves global reads (children, catechists, divisions), date-based lesson schedules, and earlier-year classroom/assignment ownership (`CurrentAcademicYearTests`, full 762-test API suite, 19-test lesson suite, 18-test pagination suite). |
| AC-12 | PASS | Previously fetched current year ID A continues reading year A classrooms and assignments after switching current year to B, while a fresh `/current` lookup returns B (`CurrentAcademicYearTests`). |
| TC-01 | PASS | `GET /api/catalog/academic-years/current` has single `[Permission(CatalogFunctions.AcademicYear, CatalogActions.View)]`, `.CatalogProblems(404, 503)`, 200 DTO with `isCurrent: true`, 404 `current_academic_year_not_selected`, and verified OpenAPI contract (`AcademicYearEndpoints.cs`, `CatalogProblemHandler.cs`, `CurrentAcademicYearTests`). |
| TC-02 | PASS | `AcademicYearCreateBody` binds nullable `bool? IsCurrent = null`; `AcademicYearEndpoints` maps `== true` to `SelectAsCurrent`; `CreateAcademicYearHandler` enforces `CREATE+UPDATE` under gate when true and returns 201 with DTO and Location. |
| TC-03 | PASS | `AcademicYearUpdateBody` binds nullable `bool? IsCurrent = null`; `AcademicYearEndpoints` maps `null -> Keep`, `true -> Select`, `false -> RequireNonCurrent`; `UpdateAcademicYearHandler` enforces `UPDATE` under gate for `Select`, rejects `RequireNonCurrent` on current with 409 `current_academic_year_requires_replacement`, returns 200 DTO. |
| TC-04 | PASS | `DeleteAcademicYearHandler` runs under writer gate, checks `year.IsCurrent` (409 `current_academic_year_requires_replacement` with title `"Select a replacement current academic year first."`) before `classrooms.AnyAsync` (`resource_in_use`). |
| TC-05 | PASS | Existing related read routes retain their parameters, grants, filtering, paging, workbook export, and error behavior across switches (`CurrentAcademicYearTests`). |
| TC-06 | PASS | `CatalogModel.cs`, `20261227000000_AddCurrentAcademicYear.cs`, Designer, and `CatalogDbContextModelSnapshot.cs` define `bit` `IsCurrent` default `0` and unique filtered index `UX_AcademicYears_IsCurrent` (`[IsCurrent] = 1`); `Down` drops index before column; SQL Server error 2601 enforcement, triggers, check constraints, FKs, and RCSI verified (`CurrentAcademicYearMigrationTests`, `PersistenceTests`, `LessonSchedulePersistenceTests`). |
| TC-07 | PASS | Single `[Permission]` attribute per route preserved; `AcademicYearRules.RequireGrantsAsync` rechecks effective grants via `ICurrentActor` + `IAccessPolicyReader` inside `EYMManagement.Catalog.Write` before reads/mutations on `POST`/`PUT` selection; serialized with `AccessRoleStore` grant revocation (`CurrentAcademicYearConcurrencyTests`). |
| TC-08 | PASS | Two-flush replacement keeps create target unattached and update target unmodified during flush 1; `AuditSaveChangesInterceptor` stamps both changed rows while preserving creation audit; RCSI readers see old committed selection between flushes; rollback on flush 2 or commit failure verified; select-vs-delete ordering verified in both directions (`CurrentAcademicYearConcurrencyTests`). |

## Thermo-Nuclear Review Findings

- **Security Red Flags**: None. Authorization cannot be bypassed on create-as-current, update-as-current, or post-route revocation races; `AcademicYearRules.RequireGrantsAsync` validates actor GUID and active grant chain inside the writer transaction; no SQL injection or error leakage.
- **Correctness / Edge Cases**: None. All nullable/malformed JSON bindings, validation/conflict checks, idempotent re-selection, direct-clear/direct-delete conflicts, and related-read semantics match the approved business and technical specs.
- **Concurrency & Atomicity**: None. Exclusive `EYMManagement.Catalog.Write` lock serializes academic-year writers and access grant mutations; two-flush switch avoids filtered-index self-conflict while remaining atomic under one transaction; RCSI prevents dirty reads.
- **Migration & Schema Safety**: None. Additive migration after `20261221000000_AddLessonSchedules`, reversible `Down` order (drop index then column), zero pending EF model changes, and preserved triggers/constraints/FKs/RCSI.
- **Test Coverage & Regression**: None. All 20 criteria (AC-01..AC-12, TC-01..TC-08) have direct executable acceptance, concurrency, and SQL Server migration coverage; locked API suite (`762/762`) and supplemental suites (`18/18`, `19/19`) pass.

## Closure Record

```json workflow-closure
{
  "status": "pass",
  "blockers": [],
  "round": 1,
  "checklistChat": "mcp:launch:273802ec3a33cfae75659498e60034473e1b89cc3d15e209f650087a18d317b7",
  "convergeChat": "191fdc02-2cd7-4ba8-9e88-f5da98c60f28",
  "coordinatorChat": "73efad05-630a-4152-9c4e-863347107bfd",
  "authorChat": "a00f701c-a686-475a-8325-8d345adb0549",
  "reviewTarget": {
    "kind": "uncommitted",
    "revision": "a6de67cedb2175291df9cd06d2c9d40e0928b12f"
  },
  "snapshot": [
    {
      "path": "src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearEndpoints.cs",
      "sha256": "6AC9D276EFFB16A3D9DE2B94ABCF8D499C9407759D1BD5D64FD22999185AAD74"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearRequests.cs",
      "sha256": "32E05D819DAD348A92B760895FC65929369ACF5D07C78717CA50C158270442AC"
    },
    {
      "path": "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
      "sha256": "B002FAEEA16BD257180EAB36D0E1118768DBFBBDD20D9D99EB7C78A7E08BF42D"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/AcademicYears/AcademicYearDto.cs",
      "sha256": "49BF7D258F41223EB5D2351271EFA86F3CE716FEF46A142C2F92EFAA3AE566BC"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/AcademicYears/AcademicYearRules.cs",
      "sha256": "70598E78E0AC5C554ECFCA304E3A35D1C920418CB741192C01D6C79502DE0DB8"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/AcademicYears/CreateAcademicYear.cs",
      "sha256": "A42896948541141D9C377D91A6D798C9373F8BE69C20D7AE3F29322E4F6CA8F9"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/AcademicYears/DeleteAcademicYear.cs",
      "sha256": "155F9D95DD5BF8DF02A7CB053DA8F3A8878E2A68A00B9F057AA6794D5A37B3FE"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/AcademicYears/GetAcademicYear.cs",
      "sha256": "FA4AE74B59888B7B9C4AFE5CB2F966F4E9591D4551624C22FFFDF406B328081A"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/AcademicYears/GetCurrentAcademicYear.cs",
      "sha256": "5EEB3FD0D5527F52FE9F3AC9F8EA353260C65FB7E70EB66156206C2333823A12"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/AcademicYears/ListAcademicYears.cs",
      "sha256": "9A6368C48C618F3EC37144AE44C7E10AF53B3FBC6E1043248D2BC5524BAE6014"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/AcademicYears/UpdateAcademicYear.cs",
      "sha256": "12E04A73B3CD77D8C2BE50C4E0867F26BF0633C937BBA4DFC8655FE731021CFF"
    },
    {
      "path": "src/EYMManagement.Domain/Catalog/AcademicYears/AcademicYear.cs",
      "sha256": "CA7332B0E82A311D2B7FFBD8D43772AD5AFC62A910B8C164273815139208EB50"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs",
      "sha256": "8F88107267D49837674022134431A5B60566203017F5CEC9DAB455EE7E221F98"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddCurrentAcademicYear.cs",
      "sha256": "B17EA58761E2E1DF56AFB3A9FEC05C3D9CFAB10812EADE5729DCED5736CC1C48"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddCurrentAcademicYear.Designer.cs",
      "sha256": "FF6D0862AF4E45B91F058E4D0732C201A442C61CC7FAA0E7706AF0DCF4FAE3CA"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
      "sha256": "5F12DD5A633B1BD0BF1A5A981B1794528CEE656703C552843DD8CE773517D4C1"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearTests.cs",
      "sha256": "1A4E6A3E61F5ECE738164BEE1D595AD2D99334F73CCB32D21CA70B82433DEA17"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearConcurrencyTests.cs",
      "sha256": "142F2AD1769F83AFA7A286B192F80E337E4A93320BF7FE0DCF50D364AD09C19C"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearMigrationTests.cs",
      "sha256": "E69651224E6546308DDED9F47B352A8C6AD9D9750D5A2B219496F8C305573400"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
      "sha256": "DB21DDFDD7C14F4D18D52E55B4807F975FDDF98812755C111A43DACE2A771773"
    },
    {
      "path": "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
      "sha256": "4C9D7FA38C7E62CFC935EB00CFB6A1A6262777BA987FBD31FC804D99C2FEBF47"
    },
    {
      "path": "workflow.project.json",
      "sha256": "51F181F523AFF2B8E58B5385A7D361E737197835D2A46DD3F9EB1A6C5A02514E"
    }
  ],
  "artifacts": [
    {
      "path": "docs/features/current-academic-year/spec.business.en.md",
      "sha256": "FE00747B3CD4A867FC43E388FC2AC9CF6FDC3D2C9A0FD96C5CD346C68E93BF70"
    },
    {
      "path": "docs/features/current-academic-year/spec.technical.en.md",
      "sha256": "9193D14BEC4F284232F4A8B75618D80D1BE4F573C7051BB0BF42B1BE936561BC"
    },
    {
      "path": "docs/features/current-academic-year/plan.en.md",
      "sha256": "01836D8117FFEFCE90B303B4BA691F4A80C729519AB512A02D75CABDD2FE6A08"
    },
    {
      "path": "docs/features/current-academic-year/analysis.md",
      "sha256": "F457177F9FB54EE5381D2BC1732FD60BF50C9616F944DAA5AC39449CDE1AB755"
    },
    {
      "path": "docs/features/current-academic-year/tasks.md",
      "sha256": "F2DC169E78EF4D1A321063F043BE42C7ABAE60ECF0815FBDE5DDCF840B08DA67"
    },
    {
      "path": "docs/features/current-academic-year/handoff-checklist.md",
      "sha256": "4E4500CB98AD05CA497BD81BC9D229514706517C57741DF4570DDC406A634632"
    },
    {
      "path": "docs/features/current-academic-year/checklist-report.md",
      "sha256": "9E1950D4A0A4FEF902FC83FA6305A99D4A69FC22B245C7F5D7B01D479A9C4D6C"
    },
    {
      "path": "docs/features/current-academic-year/handoff-converge.md",
      "sha256": "AFA734F590FBD2DC1A4284B2E0965DDA60EC9AD5D7BA5757EF75D884485D470C"
    },
    {
      "path": "docs/features/current-academic-year/implementation-evidence.md",
      "sha256": "C9E69BB3DC9F94C228D2D001747A2BFC310EC2EB0B2FD9A1EC856F526B6B97FD"
    }
  ],
  "test": {
    "command": "dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts",
    "exitCode": 0,
    "evidence": {
      "path": "docs/features/current-academic-year/test-output.log",
      "sha256": "0A08EB72127B79B003C1D9D14769622FAE11FA67B1651F828347198E206530EB"
    }
  }
}
```
