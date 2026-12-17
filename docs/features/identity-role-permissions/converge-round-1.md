# Stage 8 Converge — Identity and role permissions, round 1

**Verdict** `FAIL`. Three blocking findings remain. The locked acceptance suite passed all 465 cases.

## Review scope and identity

Independent `reviewer` in a fresh Codex GPT-6.2 Sol Medium context using `spec-driven-workflow-mixed` and `thermo-nuclear-review`. The reviewer received the frozen handoff and had no role in authoring or fixing the inputs. Stage 7 was authored in [Implement Identity and role permissions](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A1fddd9a8-c4a6-40ea-9dc5-a2425d2dbdf0%3Adelegate-task%3A321bc847-b567-4fd5-ba43-cc24b48fbcb9) with Cursor Grok 4.7 Medium.

Reviewed the exact 57 paths listed in the [before manifest](before-state.manifest.json) and [after manifest](after-state-round-1.manifest.json) in `D:/LongLe/Code/EYMManagement`. The comparison covers 26 modifications, 29 additions and two deletions. The baseline was Git revision `6a6369124625cf52ec6993b0f51e0885b71cba69`. Verified 26 raw Git blobs, two reconstructed with the recorded checkout filters, and 29 explicit baseline absences. Reviewed the tracked path-limited Git diff and inspected the added files directly. The 55 present files in `.artifacts/identity-role-permissions/converge-round-1` matched the after manifest and checkout byte for byte. Both explicit deletions were absent in both locations. The tracked and unignored change inventory under `src` and `tests` matched the manifest path set. All 47 production entries in the implementation evidence matched the after manifest. A scoped Graphify query surfaced older catalog and fixture relationships, so current implementation paths were verified directly in the authorized diff.

## Fingerprints and test evidence

| Input | Verified SHA-256 |
| --- | --- |
| `handoff-converge.md` | `DF5063C38CF4DD2384EE7283CDEC75BA36E074DB853038813F72772A58778369` |
| `spec.business.en.md` | `79E3C98CDAA6429C25350F105C09869B4F88183A7DF413BA20D7E8241F09652E` |
| `spec.technical.en.md` | `869E1763BC586AD4FFC03A7791C7D75A9D3F286E3EDD2D7DC47D070F1DA24027` |
| `plan.en.md` | `9394EB8AD7BA7F618DBC1584492DE00B7E59AE17358C1304D9601FC3E807D2F6` |
| `analysis.md` | `158AF629D9520D5FBA2646BDDEBDFE520D9058F93EB8BEE1B3D94BEA17572470` |
| `tasks.md` | `A11859B152C6F711F9A66814B5C9E7447EF8737C78F01CCC0582370170F37909` |
| `approval-business.json` | `04558A14309EE79993745FAD4044F43A3AC9D6245A8039A471F3B49F30AD6D7C` |
| `approval-plan.json` | `C9A8211A0DADF99C8E0D5CC54BCCA46BFED3860F0C2632205E26E324D6B37BD9` |
| `checklist-report.md` | `6426AC007B6C590E25021AE947E8FF54FAC28038CC3B3747EB255A9F82B85FB6` |
| `test-lock.json` | `CFE295870876E78A9232F28D85222B434D2C915FE81A649FF40F72FDEE5FA431` |
| `test-evidence.md` | `FDD3A87AFD3E7AE22BE928AE607756C6D4C86785B8833B12E0E37AAE1096E959` |
| `implementation-evidence.md` | `F554D91516D3F3951FB5751A3FB6B64BB006A96C7EFC95F4E239D3D8899DD972` |
| `before-state.manifest.json` | `B3A0A4ECED46BF50A0DEF100510F825C026F11C90E795E8935152782B839B637` |
| `after-state-round-1.manifest.json` | `6B45A4B353ABF4C0B2F1B8EE8BF29D1291F9C08C371B38210614C0091D062327` |
| `C:/Users/Admin/.codex/skills/thermo-nuclear-review/SKILL.md` | `5091011C4490932D40658AE958FB55B9AACA8E2BBA5196860295AB945180E434` |

`workflow/scripts/Verify-Workflow.ps1 CheckApprovals identity-role-permissions` and `workflow/scripts/Verify-Workflow.ps1 CheckTestLock identity-role-permissions` each exited **0** before and after the suite under portable PowerShell **7.6.11**. The coordinator conversation records explicit user approval at position 43 following presentation of the English digest at positions 35 and 38. It also records the independent Plan approval and revised QA lock decision at positions 57 and 102. The verifier matched the saved approvals and the QA-approved test candidate digest `EC3001BA7BADAAE9872D694FE51D8C6A9F43DAF9086104803368AE4A0232669D`. [Check ASP.NET Core Identity](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/a96f8698-2546-49df-85a7-520651b4eeb5)

Executed the locked command from the project root on .NET SDK **10.0.405** using VSTest. It rebuilt the test target and ran the acceptance assembly.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

Exit **0**. **Passed: 465, Failed: 0, Skipped: 0**, total 465, duration **3 m 32 s** for `EYMManagement.Api.Tests.dll (net10.0)`. This independently confirms the result count in the implementation evidence. Before and after the run, HEAD, the authorized checkout paths, the frozen after snapshot and the handoff references matched the recorded fingerprints. The reviewer used the locked tests and static analysis for the findings below.

## Criteria

| Criterion | Result and evidence |
| --- | --- |
| AC-01 | Pass. `AccessMigrationTests` verifies fresh startup, all 23 exact grants, sign-in, an authorized catalog read and role creation. |
| AC-02 | Pass. `AccessMigrationTests` compares credentials, memberships and grants after restart with altered bootstrap settings. |
| AC-03 | Pass. `IdentityAccessTests` checks successful registration, sign-in, empty membership and catalog denial. |
| AC-04 | Gap. Tests verify invalid values, normalized duplicates, and rejection of role or grant fields. Missing or null fields can yield 500. See CONV-03. |
| AC-05 | Pass. `IdentityAccessTests` checks the committed digest, expiry, no-store header, usable bearer and failed-save rollback. |
| AC-06 | Gap. Unknown account, wrong password and lockout cases in the suite share the expected rejection. Missing or null credentials can yield 500. See CONV-03. |
| AC-07 | Gap. All five mapped administration operations challenge anonymous callers and deny ordinary accounts in the suite. The startup guard and inactive-session check have gaps. See CONV-01 and CONV-02. |
| AC-08 | Pass for valid and duplicate names. `IdentityAccessTests` checks case-insensitive uniqueness, empty role creation and explicit assignment. Invalid body handling is tracked under TC-03. |
| AC-09 | Pass. `IdentityAccessTests` verifies repeat and concurrent assignment and grant leave one effective row each, and repeated revocation is harmless. |
| AC-10 | Pass. `IdentityAccessTests` verifies generic rejection and unchanged persisted state for unknown targets and keys. |
| AC-11 | Pass. `AuthorizationTests` checks exact-key and wrong-key behavior for all 28 catalog method and route combinations. |
| AC-12 | Gap. The runtime policy denies absent, unknown and duplicate permission declarations in the locked test host. The approved startup check for anonymous metadata does not inspect the mapped routes. See CONV-01. |
| AC-13 | Pass for the specified anonymous and retired-JWT cases. `AuthorizationTests` and `IdentityAccessTests` verify bearer challenges for the protected routes. |
| AC-14 | Pass. `AuthorizationTests` reuses the session across revocation and restoration. |
| AC-15 | Pass. `AuthorizationTests` checks overlapping grants on two hosts sharing one database and denial after the last grant is revoked. |
| AC-16 | Pass. `AuthorizationTests` checks denial after revoking an Administrator's catalog grant and successful restoration through administration. |
| AC-17 | Pass. `AccessMigrationTests`, `PersistenceTests` and `ChildrenAndCatechistsPersistenceTests` verify legacy audit preservation and authenticated write attribution. |
| AC-18 | Pass for privacy. `HttpContractTests` verifies local response and log correlation, safe problem messages and configured output on rejected requests and unexpected SQL failure. `IdentityAccessTests` verifies failed persistence exposes no credential. |
| TC-01 | Pass. The migration adds access and Identity tables and indexes. `AccessMigrationTests` and `SqlServerConfigurationTests` verify populated upgrade, SQL constraints, repeated and concurrent RCSI bootstrap, failure, rollback and retry. |
| TC-02 | Gap. Identity normalization, credential verification, lockout and digest-backed issuance pass the locked cases. Missing or null JSON fields bypass intended classification. See CONV-03. |
| TC-03 | Gap. Tests verify present route gates and transactional, idempotent writes. The authorization guard, inactive-session condition and role request validation have gaps. See CONV-01, CONV-02 and CONV-03. |
| TC-04 | Gap. The route matrix, authorization order and old JWT rejection pass. The required registration guard is ineffective. See CONV-01. |
| TC-05 | Pass. `AccessPolicyReader` reads current committed grants in one query for each catalog decision. `AuthorizationTests` verifies changes across hosts, overlapping roles and the Administrator rule. |
| TC-06 | Pass for audit and privacy. The suite verifies request correlation and diagnostic sanitization, and source inspection confirms stable audit actors and fixed error text. |

## Blocking findings

### Security

- **CONV-01 · Medium · Return to Stage 7.** Startup authorization validation reads the DI-global `EndpointDataSource` before the mapped application data sources have been added to it. At [Program.cs](../../../src/EYMManagement.Api/Program.cs#L85), validation runs before `app.Run()`. ASP.NET Core 10.0.16 registers the app's data sources in the global collection through `UseEndpoints` during host pipeline construction. The loop in [AccessAuthorization.cs](../../../src/EYMManagement.Api/Security/AccessAuthorization.cs#L34) therefore sees none of the mapped feature routes to validate. Current route definitions apply the required policies, and the exercised metadata test checks runtime policy behavior. The startup guarantee in TC-04 remains missing. Validate the application route builder's actual sources during registration and verify that startup rejects forbidden anonymous metadata on protected routes. [ASP.NET Core pipeline construction](https://github.com/dotnet/aspnetcore/blob/v10.0.16/src/DefaultBuilder/src/WebApplicationBuilder.cs#L405-L413) · [Global data source registration](https://github.com/dotnet/aspnetcore/blob/v10.0.16/src/Http/Routing/src/Builder/EndpointRoutingApplicationBuilderExtensions.cs#L89-L103)
- **CONV-02 · Medium · Return to Stage 7.** The session lookup in [AccessSessionStore.cs](../../../src/EYMManagement.Infrastructure/Access/AccessSessionStore.cs#L31) filters the user's active status, the expiry and the security stamp. It omits the persisted session's own status from [AccessSession.cs](../../../src/EYMManagement.Infrastructure/Access/AccessSession.cs#L12). An inactive session is still treated as current when the other conditions match. U03 requires inactive sessions to fail, and TC-03 requires an active session. The locked [invalidation test](../../../tests/EYMManagement.Api.Tests/Acceptance/IdentityAccessTests.cs#L198) changes the account's status for its inactive case. Require active session status during authentication and verify that session status independently controls authentication.

### Correctness

- **CONV-03 · Medium · Return to Stage 7.** The access JSON records in [AccessRequests.cs](../../../src/EYMManagement.Api/Access/AccessRequests.cs#L13) rely on nonnullable positional string declarations. The JSON configuration in [Program.cs](../../../src/EYMManagement.Api/Program.cs#L32) does not enforce nonnull values or required constructor parameters. The shipped runtime configuration leaves the corresponding feature switches at their defaults. A missing or explicit null credential or role name can reach the unconditional length checks in [AccessUseCases.cs](../../../src/EYMManagement.Application/Access/AccessUseCases.cs#L36). The exception then becomes 500 `server_error` in [CatalogProblemHandler.cs](../../../src/EYMManagement.Api/Errors/CatalogProblemHandler.cs#L21), outside the input error contracts in TC-02 and TC-03. The locked JSON cases cover syntax, case, duplicates, unknown properties and media type. Enforce the access field requirements and verify the fixed client error classification for missing and null values while preserving the existing catalog binding contract. [ASP.NET Core HTTP JSON defaults](https://github.com/dotnet/aspnetcore/blob/v10.0.16/src/Http/Http.Extensions/src/JsonOptions.cs#L14-L30) · [.NET JSON feature switch defaults](https://github.com/dotnet/runtime/blob/v10.0.16/src/libraries/System.Text.Json/src/System/Text/Json/AppContextSwitchHelper.cs#L12-L21)

Round 1 has no prior Converge findings. No protected-value or raw backend disclosure was observed in the reviewed diff and locked diagnostic cases. The unresolved blockers are CONV-01, CONV-02 and CONV-03. Any changes to locked tests return to Stage 6 for QA approval.
