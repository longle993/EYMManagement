Status: FAIL

# JWT Identity independent Converge

Hard · Mixed profile · Stage 8 · Round 1. This fresh Codex reviewer context resumed the same frozen handoff after the prior context stopped before issuing a verdict. Review method was `thermo-nuclear-review` applied to the protected file snapshots, with source tracing and independent verification of the captured test output. No prior Converge findings were carried into round 1.

- Reviewer: [JWT Identity Independent Converge](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:f160627fb23e34819791a4cca2d546005c0683396684c567629e757b61343b30)
- Coordinator: [Replace Custom Bearer with JWT Identity](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/3ceaf972-fb23-494e-a1d3-8e0ed6b265a2)
- Checklist: [JWT Identity Checklist](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:c59c3d812efba359e178f8785dd5b19aea12cdde5897bee17d6d6cc11076d8cb)
- Production author: [Implement JWT with Identity](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A1f3da276-6ca7-413e-8341-29f65df41d66%3Adelegate-task%3A9f500922-4bf9-4ebb-9f19-ed4498b736fc)
- Current fixing author: [Patch JWT cryptography dependency](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/thread:delegated-task:command%3Amcp%3A0ed0d403-d50e-43bb-98b1-69122d04b495%3Adelegate-task%3A2c21ea82-8c51-4f71-add8-1f7cb8f3b900)

## Security findings

- **JWT-CV-01 · Medium · RED FLAG · Open · Return to Stage 7.** On invalid required JWT settings, [Program.cs:44](../../../src/EYMManagement.Api/Program.cs#L44) catches the configuration failure, emits a generic diagnostic, and throws a new unhandled exception. I launched the built API in Production with the JWT configuration absent and the signing key explicitly blank. The process exited with `-532462766`. Its output contained the generic diagnostic, one unhandled-exception line, two stack frames, and a source file location. This violates the startup diagnostics requirement in TC-07 and the diagnostic privacy requirement in AC-08. Exit through the application's controlled startup failure path after the generic message. Verify the emitted output from a standalone process before resubmission.
- **JWT-CV-02 · Medium · RED FLAG · Open · Return to Stage 7.** [Program.cs:53](../../../src/EYMManagement.Api/Program.cs#L53) eagerly resolves the Bearer options. The framework reads legacy named settings before the application replaces the trust options in [AccessJwtSettings.cs:83](../../../src/EYMManagement.Api/Security/AccessJwtSettings.cs#L83). I launched the built API with valid local JWT settings and a malformed obsolete Bearer timeout. The process exited with `-532462766` and emitted one unhandled format exception containing the supplied value, plus 15 stack frames. This can block a deployment with otherwise valid `AccessJwt` settings and violates TC-06 and TC-07. Isolate local Bearer startup from obsolete scheme configuration and verify both startup and sanitized output. [ASP.NET Core 10.0.16 named Bearer configuration](https://raw.githubusercontent.com/dotnet/aspnetcore/v10.0.16/src/Security/Authentication/JwtBearer/src/JwtBearerConfigureOptions.cs)

The locked test at [HttpContractTests.cs:442](../../../tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs#L442) catches a host startup exception in process and checks its message and captured diagnostics. It does not exercise the standalone process's unhandled-exception output. The obsolete settings test covers parseable values. If standalone coverage is added to the locked suite, return to Stage 6 for independent QA review and an approved replacement lock before implementation.

## Developer documentation finding

- **JWT-CV-03 · Low · Open · Return to Stage 7.** The launch example in [README.md:23](../../../src/EYMManagement.Api/README.md#L23) sets the bootstrap credentials and immediately launches the API. A fresh shell following that example needs the required JWT settings from the preceding paragraph to start successfully. Make the prerequisite explicit in the example while keeping key material out of the runbook.

## Acceptance and technical criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| AC-01 | Pass | `IdentityAccessTests` verifies the existing login shape, no-store response, and an issued credential on a permitted operation. |
| AC-02 | Pass | `Credential_rejection_is_generic_and_lockout_ends_after_expiry` checks equivalent rejection, lockout, and recovery through Identity. |
| AC-03 | Pass | `Failed_session_save_returns_safe_error_without_committing_or_issuing_a_credential` covers the SQL write failure and generic error. Issuance awaits session persistence. |
| AC-04 | Pass | `JwtAuthenticationTests` checks trust and lifetime rejections even when the candidate digest has a live session, an accepted control, one Bearer header, generic challenge, and no denied write. `IdentityAccessTests` checks query and cookie rejection. |
| AC-05 | Pass | `Invalidated_session_no_longer_authenticates` tests an expired or inactive session, inactive account, and security stamp change with the same JWT. |
| AC-06 | Pass | `AuthorizationTests` exercises changed Administrator memberships, exact grants, overlap, revocation across hosts, and denied state. The catalog audit coverage uses the stable Identity actor. |
| AC-07 | Pass | The suite checks rejection of both retired formats and successful sign-in with an existing account. Restart and cross-host coverage exercise persisted Identity and grants. The diff leaves SQL schema and catalog storage intact. |
| AC-08 | **Fail** | JWT claims, login failure and request diagnostics are covered by the green suite. Standalone startup emits exception details and echoes an invalid supplied setting. JWT-CV-01 and JWT-CV-02. |
| TC-01 | Pass | `SessionTokenIssuer` calls the existing Identity verification path and awaits session creation before returning; `IdentityAccessTests` verifies success, lockout, and failure behavior. |
| TC-02 | Pass | Issuer emits signed HS256 JWTs with the configured names, canonical subject, random token ID, and whole-second timestamps. Login test checks signature, allowed claims, expiry, stored digest, and distinct same-second tokens. |
| TC-03 | Pass for request behavior | The standard Bearer handler validates local trust and exact issuer and audience. Clock tests check the inclusive start and exclusive expiry, and HTTP tests check duplicate headers and bare challenge. Malformed obsolete startup settings are covered by JWT-CV-02. |
| TC-04 | Pass | The event hashes the compact transport string after token validation, requires one canonical matching subject, and projects the stored account as the actor. `JwtAuthenticationTests` covers absent and wrong sessions, subject binding, and safe lookup failure. |
| TC-05 | Pass | Existing policy handlers read live membership and grants through the unchanged adapters. Authorization and audit tests cover denied and successful operations. |
| TC-06 | **Fail** | Canonical key and name requirements, startup precedence, and cross-host trust were inspected. Obsolete Bearer configuration can abort startup and emit supplied text despite valid local settings. JWT-CV-02. |
| TC-07 | **Fail** | Development OpenAPI and HTTP challenge, error, and request diagnostics checks pass. Standalone startup emits raw exception diagnostics. JWT-CV-01 and JWT-CV-02. |

## Test and dependency evidence

I reran `CheckApprovals`, `CheckTestLock` and `PreviewSnapshot` with portable PowerShell 7.6.11. Each exited 0. I read the actual [implementation test output](implementation-test-output.log) and independently matched its single snapshot marker to `PreviewSnapshot`, the implementation evidence snapshot, the preserved after-state bytes and the current checkout. The two suite summaries come from the recorded implementation run. The matching command lines and exit codes are recorded in [implementation evidence](implementation-evidence.md).

| Command | Recorded exit | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: | ---: |
| `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts` | 0 | 481 | 0 | 0 |
| `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts` | 0 | 18 | 0 | 0 |

Workflow-Snapshot-SHA256: 1A178E4A60A7CE033D1BEC89EDF24783E8BF3C81A6C224B882FA20696B9C5F08

I separately verified the project dependency correction. The pre-correction snapshot differs from the tested snapshot only in the API project reference for `Microsoft.Bcl.Cryptography` and its accompanying comment. All three test-time restore graphs and the built API dependency manifest show `Microsoft.Bcl.Cryptography` and JwtBearer at 10.0.16. The local host and installed .NET 10 shared runtime are 10.0.16. Fresh `dotnet list <project> package --vulnerable --include-transitive --no-restore` checks for the API and both test projects each exited 0 and reported no vulnerable packages. The original NU1903 issue is verified resolved for this checkout. [Microsoft advisory GHSA-jhxf-6qff-p2jg](https://github.com/dotnet/runtime/security/advisories/GHSA-jhxf-6qff-p2jg)

## Reviewed state and verified fingerprints

Git base and current HEAD are `4a45370bc2c23119a6cf62f9993ad8bc84384794`. I compared the original bytes under `.artifacts/jwt-identity/before` and the tested bytes under `.artifacts/jwt-identity/after-dependency-fix`, verified all present bytes and explicit absences against both manifests, and verified the same after state in the checkout. The two manifests match the Tasks scope in order. Scoped Graphify results located the problem handler and were checked against source. I inspected the new authentication path directly.

| Authorized path | Before to tested state |
| --- | --- |
| `src/EYMManagement.Api/EYMManagement.Api.csproj` | Modified |
| `src/EYMManagement.Api/Program.cs` | Modified |
| `src/EYMManagement.Api/Security/AccessAuthorization.cs` | Modified |
| `src/EYMManagement.Api/Security/AccessJwtSettings.cs` | Added |
| `src/EYMManagement.Api/Security/SessionTokenAuthenticationHandler.cs` | Removed |
| `src/EYMManagement.Api/Security/SessionTokenIssuer.cs` | Modified |
| `src/EYMManagement.Api/Catalog/CatalogOpenApi.cs` | Modified |
| `src/EYMManagement.Api/README.md` | Modified |
| `tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs` | Modified |
| `tests/EYMManagement.Api.Tests/Acceptance/IdentityAccessTests.cs` | Modified |
| `tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs` | Modified |
| `tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs` | Modified |
| `tests/EYMManagement.Api.Tests/Acceptance/JwtAuthenticationTests.cs` | Added |

| Verified input | SHA-256 |
| --- | --- |
| `docs/features/jwt-identity/spec.business.en.md` | `54600B8AA6EAEAE0BC47B9C291BDB36ABA7BB32B69326314D5DCDF951C3EEFD8` |
| `docs/features/jwt-identity/spec.technical.en.md` | `721594845D0EA9D7087E8ADE6C90EE06C9486497FFC1488C0A566A59F4464E67` |
| `docs/features/jwt-identity/plan.en.md` | `54FCFD921387F52C1AE4955DF3D0744361C846E294CDDAA0ED5865A1CB3E644B` |
| `docs/features/jwt-identity/approval-business.json` | `CDB56E8F9DDB61D291623C3185750EFC3E6EBE3CDBD2F6CCE986891B8F236079` |
| `docs/features/jwt-identity/approval-plan.json` | `DD23D572DF1318568C7CEA5E7525E141ED53ECEB9658F745079FBAA745C1CC92` |
| `docs/features/jwt-identity/analysis.md` | `2A65268FDA15FB89D865A11F28FC3911665570B12647978C9281DDFA29598A95` |
| `docs/features/jwt-identity/tasks.md` | `094B5BAAF83AA98C16FBF8C8CC5ABA1D7D6C33A964EA236DF478B82088279A80` |
| `docs/features/jwt-identity/handoff-checklist.md` | `4E7CD499C525E7659D42F7E2DCBB059421DD3BCFA1D427B255EC637915F8ACA5` |
| `docs/features/jwt-identity/checklist-report.md` | `AC45AD29C720639A4DEE57256E3E1AA391C5F92F4DD24DBB1AC7452A61B83C33` |
| `docs/features/jwt-identity/test-evidence.md` | `E9BBB4DF01F9C67235C127223AC991C6511E2FA213208B9DEEA8A7A9B4C3C79C` |
| `docs/features/jwt-identity/test-lock.json` | `3D563154C2AC18F0497184B0D3BB3032A418CC970200B2196DF1D2D55C8301D9` |
| `docs/features/jwt-identity/before-state.manifest.json` | `12B3460A05BA875DD019155AF92448CBE737034E9C9799740C0AC1DCA0DCD973` |
| `docs/features/jwt-identity/after-state-round-1.manifest.json` | `4B20D2D48B9153C8F2CA3B144B86329D281E2F9C3FE26E5D9841AFEB5B894B9A` |
| `docs/features/jwt-identity/implementation-evidence.md` | `A85CEF2AAEAFCDC28895FAABEC678B5B44FCAE3FFD2590FF0C3C9040573EC5AF` |
| `docs/features/jwt-identity/implementation-test-output.log` | `0D0D7C8CC5A65AD31349616C997F4A8DC38EF056B5E5B4BEF6476162AA9B0F9F` |
| `docs/features/jwt-identity/handoff-converge.md` | `7A3C5112253D68C5B2373F6EF1AA2060A3E92F4F70DA1D9114142C6166941505` |
