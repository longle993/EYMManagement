# Stage 8 implementation evidence — Academic years, classrooms, and divisions

## Result

The four production projects implement the catalog and all 15 routes using SQLite, MediatR, FluentValidation, the configured OIDC issuer, ProblemDetails, and Development OpenAPI. Test sources were unchanged from QA lock.

| Check | Command or evidence | Actual result |
| --- | --- | --- |
| Approval and test integrity | `./workflow/scripts/Verify-Workflow.ps1 CheckTests academic-years-classrooms` | Exit 0 before and after implementation. |
| Locked HTTP suite | `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | Exit 0. Passed: 172, Failed: 0, Skipped: 0. SDK 10.0.405 and both runtimes 10.0.16. |
| Workflow suite | `pwsh -NoProfile -File workflow/tests/Test-Workflow.ps1` | Exit 0. All workflow verification tests passed. |
| Migration drift | `dotnet tool run dotnet-ef -- migrations has-pending-model-changes --project src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj --startup-project src/EYMManagement.Api/EYMManagement.Api.csproj` | Exit 0. No changes since InitialCatalog. Fresh migration verified by locked persistence tests. |
| Dependency audit | `dotnet list EYMManagement.sln package --vulnerable --include-transitive` | Exit 0. No vulnerable packages reported for the five projects by configured sources. |
| Storage contention and cancel | Isolated SQLite provider probe `.artifacts/storage-probe/Smoke.csproj` and HTTP probe `.artifacts/workflow-evidence/manual/CatalogVerification.csproj` | Competing writers returned `503 storage_busy` after about five seconds and added no rows. Canceling before commit rolled back a staged write. Canceling an HTTP write under contention added no rows. |
| Request logging | `.artifacts/workflow-evidence/manual-runtime.txt` | Confirmed method, path, status, duration and trace ID. Captured lines contained no sample request names, bearer credentials, database paths or SQL. Canceled in-flight request logged 499. |
| Production identity provider | See the API README | Configuration and validation paths verified with real JWT Bearer handling and test OIDC discovery. Live issuer provisioning and smoke testing remain deployment prerequisites. |

Test output is in `.artifacts/workflow-evidence/green.txt`. The SDK is installed under ignored `.dotnet/`, and the project selects it through `global.json`.

## Criterion evidence

| Contract | Criteria | Code and exercised tests |
| --- | --- | --- |
| TC-01 | AC-01, AC-26 | Catalog group authorization, bearer issuer/key/claims/lifetime validation, and all-operation enforcement through AuthorizationTests. |
| TC-02, TC-03 | AC-02–AC-08 | AcademicYear and AcademicYearUseCases, normalized index and checked dates. AcademicYearTests and PersistenceTests cover CRUD, endpoint/date boundaries and overlapping writes. |
| TC-04, TC-05 | AC-09–AC-13, AC-18–AC-21, AC-25, AC-32 | Classroom and ClassroomUseCases, scoped unique code and immutable identity, established references, filtering and updates. ClassroomTests exercise reads, writes and failed attempts. |
| TC-06 | AC-14–AC-17 | Delete handlers, restrict constraint and missing-resource mapping. AcademicYearTests, ClassroomTests and PersistenceTests verify related records and physical deletion. |
| TC-07 | AC-22–AC-24, AC-27–AC-31, AC-33 | Division and DivisionUseCases, normalized unique names, shared associations and restricted delete. DivisionTests and ClassroomTests cover ID, rename, deletion, and both reads after deletion. |
| TC-08 | AC-01, AC-07, AC-15, AC-26, AC-30 | SqliteUnitOfWork, CatalogModel, auditing and configured API startup. PersistenceTests and AuthorizationTests verify real migration, races, authorization and recorded audit. |

## Changed production files

- `src/EYMManagement.Api/Catalog/AcademicYearEndpoints.cs`
- `src/EYMManagement.Api/Catalog/AcademicYearRequests.cs`
- `src/EYMManagement.Api/Catalog/CatalogEndpoints.cs`
- `src/EYMManagement.Api/Catalog/CatalogOpenApi.cs`
- `src/EYMManagement.Api/Catalog/ClassroomEndpoints.cs`
- `src/EYMManagement.Api/Catalog/ClassroomRequests.cs`
- `src/EYMManagement.Api/Catalog/DivisionEndpoints.cs`
- `src/EYMManagement.Api/Catalog/DivisionRequests.cs`
- `src/EYMManagement.Api/Errors/CatalogProblemHandler.cs`
- `src/EYMManagement.Api/Program.cs`
- `src/EYMManagement.Api/README.md`
- `src/EYMManagement.Api/Security/CatalogAuthOptions.cs`
- `src/EYMManagement.Api/Security/CatalogAuthorization.cs`
- `src/EYMManagement.Api/Security/CurrentActor.cs`
- `src/EYMManagement.Application/Catalog/AcademicYearUseCases.cs`
- `src/EYMManagement.Application/Catalog/CatalogValidationBehavior.cs`
- `src/EYMManagement.Application/Catalog/ClassroomUseCases.cs`
- `src/EYMManagement.Application/Catalog/Contracts/CatalogDtos.cs`
- `src/EYMManagement.Application/Catalog/Contracts/CatalogErrors.cs`
- `src/EYMManagement.Application/Catalog/Contracts/ICatalogRepository.cs`
- `src/EYMManagement.Application/Catalog/Contracts/ICurrentActor.cs`
- `src/EYMManagement.Application/Catalog/Contracts/IUnitOfWork.cs`
- `src/EYMManagement.Application/Catalog/DivisionUseCases.cs`
- `src/EYMManagement.Application/DependencyInjection.cs`
- `src/EYMManagement.Domain/Catalog/AcademicYear.cs`
- `src/EYMManagement.Domain/Catalog/CatalogText.cs`
- `src/EYMManagement.Domain/Catalog/Classroom.cs`
- `src/EYMManagement.Domain/Catalog/Division.cs`
- `src/EYMManagement.Domain/Catalog/IAuditedRecord.cs`
- `src/EYMManagement.Infrastructure/DependencyInjection.cs`
- `src/EYMManagement.Infrastructure/Persistence/AuditSaveChangesInterceptor.cs`
- `src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs`
- `src/EYMManagement.Infrastructure/Persistence/CatalogDbContextFactory.cs`
- `src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs`
- `src/EYMManagement.Infrastructure/Persistence/CatalogRepository.cs`
- `src/EYMManagement.Infrastructure/Persistence/Migrations/20261210170719_InitialCatalog.Designer.cs`
- `src/EYMManagement.Infrastructure/Persistence/Migrations/20261210170719_InitialCatalog.cs`
- `src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs`
- `src/EYMManagement.Infrastructure/Persistence/SqliteUnitOfWork.cs`

## Round 1 corrections and verification

Round 1 findings CV-01 through CV-04 were corrected in the dedicated fix commit listed in the Converge handoff. The locked test suite reran successfully with 172 passed, zero failed, and zero skipped.

| Finding | Change | Observed verification |
| --- | --- | --- |
| CV-01 | Initialize SQLite in WAL mode with private caches; keep checking cancellation at the commit boundary. | With a read transaction open, a writer committed in under 3 seconds, and the reader retained its snapshot. Cancellation before commit rolled back; an HTTP write canceled while waiting for a different writer left no row. |
| CV-02 | Reject nonpersistent and read-only connection options before applying migrations. | Startup rejected three nonpersistent configurations including empty data source and in-memory mode. |
| CV-03 | Bind the raw query values, reject a count greater than one, and parse only the individual value. | Two individually invalid filter values that concatenate into a GUID returned 400 binding_failed. |
| CV-04 | Advertise the storage-busy ProblemDetails response on reads. | The Development OpenAPI document describes a 503 response with application/problem+json on all six list/detail operations. |

The independent check can rerun the local probe in `.artifacts/workflow-evidence/manual/CatalogVerification.csproj`. Observed logs are in `.artifacts/workflow-evidence/manual-round2.txt` and `.artifacts/workflow-evidence/green-round2.txt`.

## Round 2 correction and verification

CV-05 was corrected by validating the opened SQLite handle and using its resolved persistent filename for EF migration existence checks. The runtime still accepts the original writable file URI for requests. The isolated HTTP probe verified reads from persisted file URIs in both rw and rwc modes, migration and use of a new file URI, and startup rejection for read-only and memory URI modes. The same probe repeated CV-01 through CV-04 successfully. The full locked suite reran with 172 passed, zero failed, and zero skipped. See `.artifacts/workflow-evidence/manual-round3.txt` and `.artifacts/workflow-evidence/green-round3.txt`.
