# Stage 7 implementation evidence, round 2

Mixed Hard profile. Cursor Grok 4.7 Medium corrected `jwt-identity` on base revision `4a45370bc2c23119a6cf62f9993ad8bc84384794`. This round fixes the open Stage 7 findings from [converge round 1](converge-round-1.md). No commit.

The unchanged before state for this round is `docs/features/jwt-identity/after-state-round-1.manifest.json` and `.artifacts/jwt-identity/after-dependency-fix`. Round 1 evidence, the round 1 manifest, the test lock, approvals, specs, and the reviewer report were not edited.

## Corrections

- **JWT-CV-01.** Invalid `AccessJwt` settings still print one generic diagnostic and now return exit code 1 before catalog initialization. The process does not throw.
- **JWT-CV-02.** `AddAccessAuthorization` removes only the framework `JwtBearerConfigureOptions` registration after `AddJwtBearer`. Named Bearer options are no longer parsed from `Authentication:Schemes:Bearer` before local trust is applied. `JwtBearerHandler` and `JwtBearerPostConfigureOptions` stay registered. Startup still resolves the named Bearer options before SQL initialization, and any exception from that resolution returns the same generic diagnostic and exit code 1.
- **JWT-CV-03.** The run example states that `AccessJwt__Issuer`, `AccessJwt__Audience`, and `AccessJwt__SigningKey` must already be set in the shell. The example does not assign a signing key.

## Scope

Production edits are `src/EYMManagement.Api/Program.cs`, `src/EYMManagement.Api/Security/AccessAuthorization.cs`, and `src/EYMManagement.Api/README.md`. The other ten scoped paths are unchanged from the round 1 after state. `SessionTokenAuthenticationHandler.cs` stays absent. Locked acceptance tests were not edited.

The tested source snapshot is `.artifacts/jwt-identity/after-round-2`. The manifest is `docs/features/jwt-identity/after-state-round-2.manifest.json`.

`CheckApprovals jwt-identity` and `CheckTestLock jwt-identity` passed before the production edits. Portable PowerShell 7.6.11 at `C:/Users/Admin/AppData/Local/Temp/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe` ran both commands.

## Snapshot

```json workflow-closure
{
  "snapshot": [
    {"path": "src/EYMManagement.Api/EYMManagement.Api.csproj", "sha256": "B43DA4D1FB895159C16C04F1CDADEB1515A57E402FB458F59BF66FAFD36C2B57"},
    {"path": "src/EYMManagement.Api/Program.cs", "sha256": "D890EBF649777DEBDAF92F1B7C3D4C219E21CA162C791FDB919E0317B931BCC8"},
    {"path": "src/EYMManagement.Api/Security/AccessAuthorization.cs", "sha256": "2ED38F9CBCEE99ECD3240D2CD2914CBF620A23260158AA32E4ADDAECF07371F8"},
    {"path": "src/EYMManagement.Api/Security/AccessJwtSettings.cs", "sha256": "6C8B8F2920FDADE57930B466C4ABD129FE7C8A2AC41852A9C4A76976EB3A1DE0"},
    {"path": "src/EYMManagement.Api/Security/SessionTokenAuthenticationHandler.cs", "sha256": null},
    {"path": "src/EYMManagement.Api/Security/SessionTokenIssuer.cs", "sha256": "3E774277FF3DD92D4887996E6CEDEDF32EF3330FE2BDC2DF211274536EBE8689"},
    {"path": "src/EYMManagement.Api/Catalog/CatalogOpenApi.cs", "sha256": "FA79ACF7ABA16EFF8C8BDCF0F30F5D0EEBC259AE67D1EC4F11642D5845726362"},
    {"path": "src/EYMManagement.Api/README.md", "sha256": "2E74D3CF976F2CD1859212D8104C00CA785C491BD6A1FF2711291D386E06050D"},
    {"path": "tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs", "sha256": "AA81EBEAE1D8624A222183ECA4FCB7542834F2479AE01294C00C16EAE4BA5254"},
    {"path": "tests/EYMManagement.Api.Tests/Acceptance/IdentityAccessTests.cs", "sha256": "F50B7D5ACCAA43E840015BDB195BD273EF3B19B57631128CE5CD80A28C51C389"},
    {"path": "tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs", "sha256": "DE0C4659D4C56CA20E49575C4320489A55735D56A9B3213D6646269B9349A32B"},
    {"path": "tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs", "sha256": "9B554F6C768CA955B65E7022B7EED614F4A9BC13598C881887FB110066261AF0"},
    {"path": "tests/EYMManagement.Api.Tests/Acceptance/JwtAuthenticationTests.cs", "sha256": "8A0D6864F8EDF317AF9A5F0CC97A77B3DD661E1104920F392C6F374C9B8A7902"}
  ]
}
```

## Standalone process

The built API at `.artifacts/bin/EYMManagement.Api/debug/EYMManagement.Api.dll` was started with `dotnet` in Production. Each invalid case set `ConnectionStrings__Catalog` to a LocalDB name that startup must not create. Output was captured from the process and checked before redaction. The signing key, bootstrap password, and obsolete timeout text are omitted here.

| Case | Exit | Unhandled exception or stack | Diagnostic |
| --- | ---: | --- | --- |
| Missing issuer, audience, and signing key | 1 | No | Generic JWT configuration message only |
| Blank signing key | 1 | No | Generic JWT configuration message only. Issuer text was absent |
| Malformed signing key | 1 | No | Generic JWT configuration message only. The supplied key text was absent |

A fourth process used a generated 32-byte signing key, fixture bootstrap credentials, and a disposable LocalDB database named `EYMCatalogTest_` plus a GUID. `Authentication:Schemes:Bearer:BackchannelTimeout` was a non-timespan marker and `IncludeErrorDetails` was `true`. The process stayed running. `POST /api/access/login` returned 200. Captured output had no unhandled exception, no stack, no signing key, and no timeout marker. The request log used the static route `POST /api/access/login`. The fixture database existed after login and was dropped. A follow-up existence check returned 0.

The six locked startup cases in `Invalid_access_jwt_settings_stop_startup_before_database_initialization` passed in `WebApplicationFactory` before the full suite. Returning before `app.Run` still surfaced a startup exception to `Record.Exception`. `Legacy_named_bearer_settings_do_not_expand_trust_or_forward_requests` passed in the same run: 7 passed, 0 failed.

## Commands

`CheckApprovals jwt-identity` and `CheckTestLock jwt-identity` passed again after the runs. `PreviewSnapshot jwt-identity -Evidence docs/features/jwt-identity/implementation-evidence-round-2.md` returned `82C0C07EE086B7961C43D01AA07616538E949337FE8663803ACDA867F621E853` before the runs and again after them. The same digest is the single marker at the start of `docs/features/jwt-identity/implementation-test-output-round-2.log`.

```text
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

Exit code 0. Failed 0, passed 481, skipped 0, total 481, duration 7 m 57 s. The captured output has no token, key, or password text.

```text
dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts
```

Exit code 0. Failed 0, passed 18, skipped 0, total 18, duration 1 m 7 s. The captured output has no token, key, or password text. The linked `CatalogApiFactory` still builds.

`git -c core.whitespace=cr-at-eol diff --check -- src tests` exited 0. Git printed existing LF-to-CRLF working-tree notices for files this round did not introduce. No whitespace errors were reported.

## Blockers

Converge is not run here. Locked tests, specs, approvals, workflow state, and the round 1 reviewer report were not edited.
