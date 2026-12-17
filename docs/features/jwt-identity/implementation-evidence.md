# Stage 7 implementation evidence

Mixed Hard profile. Cursor Grok 4.7 Medium implemented `jwt-identity` on base revision `4a45370bc2c23119a6cf62f9993ad8bc84384794`, then applied the pre-Converge dependency correction in the same implementation context. No Converge round has started. `pstack:poteto-mode` is not installed here; the coordinator required this context to author the correction.

## Scope

T2 and T3 changed the API project, bearer registration, issuer, OpenAPI bearer format, and API runbook. `SessionTokenAuthenticationHandler.cs` is removed. The QA lock still owns the five acceptance files. Approvals, the test lock, specs, routing, and workflow settings were not edited.

The correction adds a direct `Microsoft.Bcl.Cryptography` 10.0.16 reference in `src/EYMManagement.Api/EYMManagement.Api.csproj`. JwtBearer stays at 10.0.16. `Microsoft.IdentityModel.Tokens` 8.19.2, brought in by that JwtBearer package, still requests `Microsoft.Bcl.Cryptography` 10.0.2. The restored API and test graphs resolve 10.0.16. No other package was changed.

The previous tested manifest, evidence, and log are archived at `.artifacts/jwt-identity/archive-before-dependency-fix`. The previous source snapshot `.artifacts/jwt-identity/after-round-1` is unchanged. The corrected source snapshot is `.artifacts/jwt-identity/after-dependency-fix`. The manifest is `docs/features/jwt-identity/after-state-round-1.manifest.json`.

`CheckApprovals jwt-identity` and `CheckTestLock jwt-identity` passed before the dependency edit. Portable PowerShell 7.6.11 at `C:/Users/Admin/AppData/Local/Temp/eym-catalog-workflow-pwsh-7.6.11/pwsh.exe` ran both commands.

## Snapshot

```json workflow-closure
{
  "snapshot": [
    {"path": "src/EYMManagement.Api/EYMManagement.Api.csproj", "sha256": "B43DA4D1FB895159C16C04F1CDADEB1515A57E402FB458F59BF66FAFD36C2B57"},
    {"path": "src/EYMManagement.Api/Program.cs", "sha256": "85A4417E20E4F9AD7DCEBAF8D156DEB5B9F41A97FF32F3BDF07A7FF459DFBD82"},
    {"path": "src/EYMManagement.Api/Security/AccessAuthorization.cs", "sha256": "6503DA2A81C7B2F709D9E54CBE6A8930F5CFDC814F5EE03114A7BBF90A40237B"},
    {"path": "src/EYMManagement.Api/Security/AccessJwtSettings.cs", "sha256": "6C8B8F2920FDADE57930B466C4ABD129FE7C8A2AC41852A9C4A76976EB3A1DE0"},
    {"path": "src/EYMManagement.Api/Security/SessionTokenAuthenticationHandler.cs", "sha256": null},
    {"path": "src/EYMManagement.Api/Security/SessionTokenIssuer.cs", "sha256": "3E774277FF3DD92D4887996E6CEDEDF32EF3330FE2BDC2DF211274536EBE8689"},
    {"path": "src/EYMManagement.Api/Catalog/CatalogOpenApi.cs", "sha256": "FA79ACF7ABA16EFF8C8BDCF0F30F5D0EEBC259AE67D1EC4F11642D5845726362"},
    {"path": "src/EYMManagement.Api/README.md", "sha256": "837AE6B18628B730ADD35365595AF65D2382E9F3DCA74097F250BC1444C21227"},
    {"path": "tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs", "sha256": "AA81EBEAE1D8624A222183ECA4FCB7542834F2479AE01294C00C16EAE4BA5254"},
    {"path": "tests/EYMManagement.Api.Tests/Acceptance/IdentityAccessTests.cs", "sha256": "F50B7D5ACCAA43E840015BDB195BD273EF3B19B57631128CE5CD80A28C51C389"},
    {"path": "tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs", "sha256": "DE0C4659D4C56CA20E49575C4320489A55735D56A9B3213D6646269B9349A32B"},
    {"path": "tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs", "sha256": "9B554F6C768CA955B65E7022B7EED614F4A9BC13598C881887FB110066261AF0"},
    {"path": "tests/EYMManagement.Api.Tests/Acceptance/JwtAuthenticationTests.cs", "sha256": "8A0D6864F8EDF317AF9A5F0CC97A77B3DD661E1104920F392C6F374C9B8A7902"}
  ]
}
```

## Behavior

Login still verifies the account through the current Identity adapter and returns `tokenType`, `accessToken`, and `expiresIn` only after the session row commits. The access token is a compact `HS256` JWT with type `JWT`, the configured issuer and audience, canonical `sub`, random `jti`, and `iat`, `nbf`, and `exp` at second precision. The session stores the SHA-256 digest of that exact UTF-8 token and the same expiry. `AddJwtBearer` checks signature, type, issuer, audience, and lifetime with the DI `TimeProvider` and zero skew. A post-validation lookup uses the existing session store. Named bearer configuration cannot add metadata, signing trust, forwarding, or a challenge. Invalid `AccessJwt` settings stop startup before database initialization and the message does not include the supplied values. Development OpenAPI advertises bearer format `JWT`.

## Commands

`CheckApprovals jwt-identity` and `CheckTestLock jwt-identity` passed again after the runs. `PreviewSnapshot jwt-identity -Evidence docs/features/jwt-identity/implementation-evidence.md` returned `1A178E4A60A7CE033D1BEC89EDF24783E8BF3C81A6C224B882FA20696B9C5F08` before the runs and again after them. The same digest is the single marker at the start of `docs/features/jwt-identity/implementation-test-output.log`.

```text
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

Exit code 0. Failed 0, passed 481, skipped 0, total 481, duration 4 m 5 s. The captured output has no token, key, or password text. It does not include NU1903.

```text
dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts
```

Exit code 0. Failed 0, passed 18, skipped 0, total 18, duration 1 m 26 s. The captured output has no token, key, or password text and no NU1903 warning. The linked `CatalogApiFactory` still builds.

`dotnet restore` for the API project, the acceptance project, and the pagination project exited 0. `dotnet list <project> package --vulnerable --include-transitive` exited 0 for all three and reported no vulnerable packages. The restored libraries are `Microsoft.AspNetCore.Authentication.JwtBearer/10.0.16` and `Microsoft.Bcl.Cryptography/10.0.16` in both the default `obj` graphs and the `.artifacts/obj` graphs used by the test commands. `Microsoft.IdentityModel.Tokens` 8.19.2 still requests `Microsoft.Bcl.Cryptography` 10.0.2, and NuGet resolves the direct 10.0.16 pin.

`dotnet --info` reports host version 10.0.16. SDK 10.0.405 was already installed and was not changed. `Microsoft.NETCore.App` and `Microsoft.AspNetCore.App` 10.0.16 are installed. Older 10.0.12 and 10.0.15 runtimes remain side by side and were not removed. [GHSA-jhxf-6qff-p2jg](https://github.com/dotnet/runtime/security/advisories/GHSA-jhxf-6qff-p2jg) fixes the shared runtime and `Microsoft.Bcl.Cryptography` at 10.0.16. The active host is the patched runtime.

`git -c core.whitespace=cr-at-eol diff --check -- src tests` exited 0. `Program.cs` was not edited.

## Coverage

T2 covers TC-01 through TC-06. Login, digest, lifetime, trust rejection, session match, and invalid startup settings are in the locked suite. T3 covers TC-06 and TC-07. The runbook describes shared issuer, audience, and signing-key setup, coordinated cutover, rejection of opaque and external credentials, and key replacement. OpenAPI bearer format is `JWT`.

The five locked acceptance paths were not edited. Their hashes still match `test-lock.json`. No schema migration was added.

## Blockers

Converge is not run here. The NU1903 warning for `Microsoft.Bcl.Cryptography` 10.0.2 is cleared in the restored API and test graphs. No other source, test, lock, or approval file was edited.
