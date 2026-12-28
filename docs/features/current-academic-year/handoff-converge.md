# Converge handoff — current-academic-year

**Stage 8** · **Mode** Hard · **Role** `reviewer` · **Output** `docs/features/current-academic-year/converge-report.md` (and archive copy `docs/features/current-academic-year/converge-round-1.md`)

## Review Metadata

- Feature ID: `current-academic-year`
- Checkout: `D:/LongLe/Code/EYMManagement-current-academic-year` (branch `codex/current-academic-year`)
- Mode / Profile: `Hard` · `codex`
- Round: `1` (of max 3)
- Selected review skill: `thermo-nuclear-review` (required by Hard mode for migrations and public API changes)
- Criteria: `AC-01` through `AC-12`, `TC-01` through `TC-08`
- Git target: `{"kind": "uncommitted", "revision": "a6de67cedb2175291df9cd06d2c9d40e0928b12f"}`
- Tested snapshot SHA-256: `13288938168F1775C82077BF2184635D1018940D928ACC14CC933BF2F4E5164D`
- Checklist chat reference: `mcp:launch:273802ec3a33cfae75659498e60034473e1b89cc3d15e209f650087a18d317b7`
- Coordinator chat reference: `73efad05-630a-4152-9c4e-863347107bfd`
- Author context reference: `a00f701c-a686-475a-8325-8d345adb0549` (Senior Backend Developer subagent, Gemini Neon Medium)
- Converge chat reference: record your actual fresh project chat thread ID in `convergeChat`

## Workflow Artifacts (English Only)

| Artifact | SHA-256 |
| --- | --- |
| `docs/features/current-academic-year/spec.business.en.md` | `FE00747B3CD4A867FC43E388FC2AC9CF6FDC3D2C9A0FD96C5CD346C68E93BF70` |
| `docs/features/current-academic-year/spec.technical.en.md` | `9193D14BEC4F284232F4A8B75618D80D1BE4F573C7051BB0BF42B1BE936561BC` |
| `docs/features/current-academic-year/plan.en.md` | `01836D8117FFEFCE90B303B4BA691F4A80C729519AB512A02D75CABDD2FE6A08` |
| `docs/features/current-academic-year/analysis.md` | `F457177F9FB54EE5381D2BC1732FD60BF50C9616F944DAA5AC39449CDE1AB755` |
| `docs/features/current-academic-year/tasks.md` | `F2DC169E78EF4D1A321063F043BE42C7ABAE60ECF0815FBDE5DDCF840B08DA67` |
| `docs/features/current-academic-year/handoff-checklist.md` | `4E4500CB98AD05CA497BD81BC9D229514706517C57741DF4570DDC406A634632` |
| `docs/features/current-academic-year/checklist-report.md` | `9E1950D4A0A4FEF902FC83FA6305A99D4A69FC22B245C7F5D7B01D479A9C4D6C` |
| `docs/features/current-academic-year/approval-business.json` | `16CB42D8147E4BD9660E70C014997BDB4652DE0367142B6AFA4E01FD134F075C` |
| `docs/features/current-academic-year/approval-plan.json` | `F1550B141D226084CA2B118E8AAAE980E9D05AB24DE3F344937531F911F59783` |
| `docs/features/current-academic-year/test-evidence.md` | `5BCCE7BF34574EA1D82605FDF12DD3852DD353F5C1A3C5C80E8F9CB1589E3963` |
| `docs/features/current-academic-year/test-lock.json` | `461A5FA0584F6EB07339A690B4EBC99F9DFACCB685ABFD643015365A1620946C` |
| `docs/features/current-academic-year/implementation-evidence.md` | `C9E69BB3DC9F94C228D2D001747A2BFC310EC2EB0B2FD9A1EC856F526B6B97FD` |
| `docs/features/current-academic-year/test-output.log` | `0A08EB72127B79B003C1D9D14769622FAE11FA67B1651F828347198E206530EB` |

## Authorized Feature Paths (Before vs After)

| Path | Before SHA-256 (`baseline.json`) | After SHA-256 (Tested) |
| --- | --- | --- |
| `src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearEndpoints.cs` | `absent` | `6AC9D276EFFB16A3D9DE2B94ABCF8D499C9407759D1BD5D64FD22999185AAD74` |
| `src/EYMManagement.Api/Catalog/AcademicYears/AcademicYearRequests.cs` | `absent` | `32E05D819DAD348A92B760895FC65929369ACF5D07C78717CA50C158270442AC` |
| `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs` | `absent` | `B002FAEEA16BD257180EAB36D0E1118768DBFBBDD20D9D99EB7C78A7E08BF42D` |
| `src/EYMManagement.Application/Catalog/AcademicYears/AcademicYearDto.cs` | `absent` | `49BF7D258F41223EB5D2351271EFA86F3CE716FEF46A142C2F92EFAA3AE566BC` |
| `src/EYMManagement.Application/Catalog/AcademicYears/AcademicYearRules.cs` | `absent` | `70598E78E0AC5C554ECFCA304E3A35D1C920418CB741192C01D6C79502DE0DB8` |
| `src/EYMManagement.Application/Catalog/AcademicYears/CreateAcademicYear.cs` | `absent` | `A42896948541141D9C377D91A6D798C9373F8BE69C20D7AE3F29322E4F6CA8F9` |
| `src/EYMManagement.Application/Catalog/AcademicYears/DeleteAcademicYear.cs` | `absent` | `155F9D95DD5BF8DF02A7CB053DA8F3A8878E2A68A00B9F057AA6794D5A37B3FE` |
| `src/EYMManagement.Application/Catalog/AcademicYears/GetAcademicYear.cs` | `absent` | `FA4AE74B59888B7B9C4AFE5CB2F966F4E9591D4551624C22FFFDF406B328081A` |
| `src/EYMManagement.Application/Catalog/AcademicYears/GetCurrentAcademicYear.cs` | `absent` | `5EEB3FD0D5527F52FE9F3AC9F8EA353260C65FB7E70EB66156206C2333823A12` |
| `src/EYMManagement.Application/Catalog/AcademicYears/ListAcademicYears.cs` | `absent` | `9A6368C48C618F3EC37144AE44C7E10AF53B3FBC6E1043248D2BC5524BAE6014` |
| `src/EYMManagement.Application/Catalog/AcademicYears/UpdateAcademicYear.cs` | `absent` | `12E04A73B3CD77D8C2BE50C4E0867F26BF0633C937BBA4DFC8655FE731021CFF` |
| `src/EYMManagement.Domain/Catalog/AcademicYears/AcademicYear.cs` | `absent` | `CA7332B0E82A311D2B7FFBD8D43772AD5AFC62A910B8C164273815139208EB50` |
| `src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs` | `absent` | `8F88107267D49837674022134431A5B60566203017F5CEC9DAB455EE7E221F98` |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddCurrentAcademicYear.cs` | `absent` | `B17EA58761E2E1DF56AFB3A9FEC05C3D9CFAB10812EADE5729DCED5736CC1C48` |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddCurrentAcademicYear.Designer.cs` | `absent` | `FF6D0862AF4E45B91F058E4D0732C201A442C61CC7FAA0E7706AF0DCF4FAE3CA` |
| `src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs` | `absent` | `5F12DD5A633B1BD0BF1A5A981B1794528CEE656703C552843DD8CE773517D4C1` |
| `tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearTests.cs` | `absent` | `1A4E6A3E61F5ECE738164BEE1D595AD2D99334F73CCB32D21CA70B82433DEA17` |
| `tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearConcurrencyTests.cs` | `absent` | `142F2AD1769F83AFA7A286B192F80E337E4A93320BF7FE0DCF50D364AD09C19C` |
| `tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearMigrationTests.cs` | `absent` | `E69651224E6546308DDED9F47B352A8C6AD9D9750D5A2B219496F8C305573400` |
| `tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs` | `absent` | `DB21DDFDD7C14F4D18D52E55B4807F975FDDF98812755C111A43DACE2A771773` |
| `tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs` | `absent` | `4C9D7FA38C7E62CFC935EB00CFB6A1A6262777BA987FBD31FC804D99C2FEBF47` |
| `workflow.project.json` | `absent` | `51F181F523AFF2B8E58B5385A7D361E737197835D2A46DD3F9EB1A6C5A02514E` |

## Test Command and Evidence

- Locked command: `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts`
- Exit code: `0` (`Passed: 762, Failed: 0, Skipped: 0, Total: 762`)
- Test evidence log: `docs/features/current-academic-year/test-output.log` (contains `Workflow-Snapshot-SHA256: 13288938168F1775C82077BF2184635D1018940D928ACC14CC933BF2F4E5164D`)
- Separate verification runs:
  - `dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api` -> exit `0`
  - `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts` -> exit `0` (18/18)
  - `dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts` -> exit `0` (19/19)
- `CheckTestLock` passed before and after for `current-academic-year` and all 5 co-locked historical features.

## Instructions for Independent Reviewer

1. Work exclusively in `D:/LongLe/Code/EYMManagement-current-academic-year`. Read ONLY English project artifacts. Do NOT edit source, tests, or Git history.
2. Verify approvals, all 6 `CheckTestLock` records, `CheckMode`, and the exact hashes of all artifacts and authorized paths above.
3. Review the full diff of the 22 authorized paths against `a6de67cedb2175291df9cd06d2c9d40e0928b12f` applying `thermo-nuclear-review` (security red flags, concurrency/atomicity, SQL Server filtered index & migration safety, permission rechecks under writer gate, error handling, OpenAPI, and test coverage).
4. Write `docs/features/current-academic-year/converge-report.md` starting with `Status: PASS` or `Status: FAIL`, including the `json workflow-closure` block (required by `Verify-Workflow.ps1 CheckClosure`). Include `handoff-converge.md` and its exact SHA-256 in the `artifacts` array!
5. Save an identical byte-for-byte copy to `docs/features/current-academic-year/converge-round-1.md`.
6. Run `pwsh -NoProfile -File workflow/scripts/Verify-Workflow.ps1 CheckClosure current-academic-year` (using `C:/Users/Admin/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/powershell/pwsh.exe`) if Status is PASS, and confirm exit 0.
