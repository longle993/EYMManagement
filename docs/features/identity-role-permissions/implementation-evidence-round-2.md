# Implementation evidence for identity and role permissions, round 2

[Business specification](spec.business.en.md) · [Technical specification](spec.technical.en.md) · [Plan](plan.en.md) · [Tasks](tasks.md) · [Test lock](test-lock.json) · [Round 1 evidence](implementation-evidence.md) · [Converge round 1](converge-round-1.md)

Profile `spec-driven-workflow-mixed`. Stage 7 corrections in the shared checkout. Cursor Grok 4.7. Git HEAD `6a6369124625cf52ec6993b0f51e0885b71cba69`. No commit, no push, and no pull request.

**Status.** Green for another Converge pass. The locked command exits 0 with 465 passed, 0 failed, and 0 skipped. Round 1 evidence, approvals, and the test lock were not edited.

## Corrections

Only CONV-01, CONV-02, and CONV-03.

- **CONV-01.** `Program` now validates `((IEndpointRouteBuilder)app).DataSources` after `MapAccess` and `MapCatalog`. The DI `EndpointDataSource` is still empty at that point because ASP.NET Core adds the mapped sources when the host builds the pipeline. `ValidateEndpoints` rejects a protected anonymous route, a catalog route without exactly one permission, and login without anonymous metadata. It also rejects a source set that does not contain login, one protected access route, and one catalog route, so an empty composite cannot pass.
- **CONV-02.** `AccessSessionStore.FindCurrentAccountAsync` requires `AccessSession.Status` to be `Active` together with the existing account status, expiry, and security-stamp checks. An inactive session no longer authenticates while the account remains active. Restoring that session status authenticates again.
- **CONV-03.** `AccessRules` treats a missing or null username, password, or role name as `validation_failed` before any length use. That is the same client classification catalog uses for missing and null JSON fields. Global JSON null and required-parameter switches stay off, so catalog bodies still bind those values and the locked catalog cases stay on `validation_failed`. Malformed access JSON, including a mismatched property name, stays `binding_failed`.

## Checks

PowerShell 7.6.11 at `C:\Users\Admin\AppData\Local\Temp\eym-catalog-workflow-pwsh-7.6.11\pwsh.exe`. .NET SDK **10.0.405**.

| Check | When | Exit |
| --- | --- | --- |
| `Verify-Workflow.ps1 CheckApprovals identity-role-permissions` | Before production edits | 0. `CheckApprovals passed for identity-role-permissions.` |
| `Verify-Workflow.ps1 CheckTestLock identity-role-permissions` | Before production edits | 0. `CheckTestLock passed for identity-role-permissions.` |
| Temporary defensive host under `.artifacts/identity-role-permissions/defensive-round-2` | After the production edits, before the locked suite | 0. Results below. The fixture database was dropped. |
| `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | After the production edits | 0. `Passed! - Failed: 0, Passed: 465, Skipped: 0, Total: 465, Duration: 3 m 53 s` |
| `Verify-Workflow.ps1 CheckTestLock identity-role-permissions` | After the green suite | 0. `CheckTestLock passed for identity-role-permissions.` |
| `Verify-Workflow.ps1 CheckApprovals identity-role-permissions` | After the green suite | 0. `CheckApprovals passed for identity-role-permissions.` |

The EF model and migration files were not modified, so `has-pending-model-changes` was not re-run.

Wall time of the locked command, including the up-to-date restore and build, was about 4 minutes 3 seconds. The command ran against the hashes below.

## Defensive verification

The temporary program is outside `src` and `tests`. It calls the production `ValidateEndpoints` method and the production host. It does not change locked tests. Output below omits credentials.

```text
CONV-01 di-feature-routes=0 route-builder-feature-routes=34 catalog=28 access=6
PASS route builder sources
PASS DI composite
PASS anonymous catalog
PASS catalog without permission
PASS login without anonymous
PASS minimal valid sources
PASS 400 validation_failed POST /api/access/login
PASS 400 validation_failed POST /api/access/login
PASS 400 validation_failed POST /api/access/login
PASS 400 validation_failed POST /api/access/login
PASS 400 binding_failed POST /api/access/login
PASS 400 validation_failed POST /api/access/users
PASS 400 validation_failed POST /api/access/users
PASS 400 validation_failed POST /api/access/roles
PASS 400 validation_failed POST /api/access/roles
PASS 400 validation_failed POST /api/catalog/children
CONV-02 account|session=Active|Inactive
PASS 401 unauthenticated GET /api/catalog/academic-years
CONV fixture database dropped.
```

The four login `validation_failed` cases were an empty object, two null credentials, a missing username, and a null password. The `binding_failed` case was a mismatched extra property. Empty and null catalog JSON still deserialized, and an authorized empty child body remained `validation_failed`. A valid login and the catalog read before the session update returned 200. After `AccessSession.Status` was set back to `Active`, the same catalog read returned 200.

## Test-lock revision

The current lock does not execute these cases, so removing either guard could leave the locked suite green:

- Missing or null access JSON for login, registration, and role creation, with the expected `400 validation_failed`, beside the existing malformed-JSON `binding_failed` cases.
- An `AccessSession` row set to `Inactive` while its account stays `Active`, expecting `401 unauthenticated`, then the same row set back to `Active`.

Those additions belong to Stage 6 and need a new QA lock. This round did not edit locked tests or approval records. Their hashes still match round 1: test lock `CFE295870876E78A9232F28D85222B434D2C915FE81A649FF40F72FDEE5FA431`, business approval `04558A14309EE79993745FAD4044F43A3AC9D6245A8039A471F3B49F30AD6D7C`, plan approval `C9A8211A0DADF99C8E0D5CC54BCCA46BFED3860F0C2632205E26E324D6B37BD9`, and round 1 evidence `F554D91516D3F3951FB5751A3FB6B64BB006A96C7EFC95F4E239D3D8899DD972`.

Host startup now fails if validation sees no feature routes, so the locked suite covers that empty-source failure. It does not cover a hand-built anonymous catalog route.

## Changed production hashes

SHA-256 of the file bytes after the green run. No other production file was edited in this round.

```text
A5979EBDB433384887E74F361EFABB48F334BD97FDEE9CDA999B72DA8C27F818  src/EYMManagement.Api/Program.cs
BC56CDE5582B2A9643F82B784F2BB88DCFFF822A1B7615047830182BCB78D37E  src/EYMManagement.Api/Security/AccessAuthorization.cs
3136C5C1D2AD0F8B8BC70DAAF575605108DEFF2ABE5500E6DF96E992309CB927  src/EYMManagement.Application/Access/AccessUseCases.cs
63412FB49EC110B329A3A866B318B8DD10D221C6207C8BF33DF5FB2EB4C0EE42  src/EYMManagement.Infrastructure/Access/AccessSessionStore.cs
```
