# Test candidate evidence for retiring legacy Access login

This is the Stage 6 candidate for independent QA. The production API, SQL model and migrations were held at their approved before-state. The project ran against disposable SQL Server LocalDB databases with `DOTNET_PROCESSOR_COUNT=4`.

## Lock command and expected baseline failures

```powershell
dotnet test tests/EYMManagement.Api.SessionLifecycle.Tests/EYMManagement.Api.SessionLifecycle.Tests.csproj --artifacts-path .artifacts
```

Exit 1 on the unchanged backend. Result: 26 passed, four failed, zero skipped.

| Criteria | Behavior | Evidence on unchanged backend |
|---|---|---|
| AC-01, TC-01 | `Retired_login_returns_not_found_without_issuing_credentials` tests configured and disabled renewal. It requires 404, no cookie, no bearer in the response and no new access session. | Both variants reached the retired route and failed with expected 404, actual 200. |
| AC-02, TC-02 | `Development_openapi_documents_the_session_routes_and_preserves_the_bearer_scheme` checks the live Development OpenAPI document and current session metadata. | The document returned 200. The retired path was present, so the absence assertion failed. |
| AC-03, AC-06, TC-03, TC-04, TC-06 | `Additive_migration_preserves_a_legacy_session_created_before_upgrade` signs in the same account successfully on the supported route, verifies its renewable bearer, tests historical bearer access and logout, then checks the active historical row remains familyless. | The same account's renewable control authorized successfully. The familyless historical bearer returned 200 on the protected endpoint instead of 401. |
| AC-04, TC-04 | Existing lifecycle tests cover trusted HTTPS login, fixed cookies, refresh rotation, deadline, epoch change, revocation, and transactional failure. Bearer logout specifically revokes the target family's access and refresh credentials and preserves an independent bearer. | Passed. |
| AC-05, TC-05 | `Renewable_login_without_configuration_fails_closed` checks startup and current sign-in with missing renewal settings. | Passed with 403 and no credentials. |
| AC-06, TC-06 | Existing down-migration check verifies that revocable families and active family-linked sessions are retired while a historical familyless record remains active. The historical fixture inserts the latter without using the retiring route. | Passed. |

The additional protected-path JWT controls use real renewable family records with the fixture's epoch and account stamp. Separately, the Kestrel JSON tests exercise both body limits, preserving actual TLS for login and the existing HTTP listener for the catalog cases. The test-only HTTPS client accepts only its locally created loopback certificate and verifies the name. Other Kestrel workbook tests continue to run their requests on the original Kestrel host, using a bearer acquired through the companion HTTPS TestServer.

## Supplementary baseline checks

| Command | Result |
|---|---|
| `dotnet test tests/EYMManagement.Api.SessionReplacement.Tests/EYMManagement.Api.SessionReplacement.Tests.csproj --artifacts-path .artifacts` | Exit 0, 17 passed. |
| `dotnet test tests/EYMManagement.Api.Cutover.Tests/EYMManagement.Api.Cutover.Tests.csproj --artifacts-path .artifacts` | Exit 1, 16 passed and one expected red for the historical path still advertised in OpenAPI. |
| `corepack pnpm@10.32.1 --dir src/EYMManagement.Web exec vitest run --config tests-cutover/vitest.config.ts` | Exit 0, 16 passed. |
| `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts/legacy-login-kestrel --filter 'FullyQualifiedName~Ordinary_Kestrel_JSON'` | Exit 0, four passed. |

The two obsolete methods in test doubles are compatibility shims for compilation against the pre-retirement interface used for red evidence. They call no legacy implementation and their removal is unnecessary for a passing implementation with the narrower interfaces.

The new lock and any affected replacement locks require independent QA approval. The existing lock commands and scopes are preserved. Verify every approved lock on the final implementation and rerun its command to record green evidence.
