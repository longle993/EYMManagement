# Stage 6 test evidence for Identity and role permissions

## Candidate and scope

- Profile `spec-driven-workflow-mixed`. Codex `senior-dev` authored the tests in the `identity_tests` context using GPT-6.2 Sol Medium. The candidate is for independent QA review.
- The [Checklist report](checklist-report.md) records PASS. `CheckApprovals` also exited 0 on PowerShell 7.6.11 for this candidate.
- Tested revision `6a6369124625cf52ec6993b0f51e0885b71cba69` with the candidate changes to the ten authorized acceptance test files. The 47 production paths match the [before-state manifest](before-state.manifest.json). The approved runner, project file, and `global.json` retain their recorded fingerprints.
- Test authoring used the installed P-Stack `tdd` 0.3.3 skill and the .NET test guidance. The acceptance project uses .NET SDK 10.0.405, xUnit 2.9.3, VSTest, ASP.NET Core TestServer, and SQL Server LocalDB. Each test uses new `EYMCatalogTest_*` databases or explicitly shares one such database across its fixture hosts.
- The regression clients use live fixture account registration, the Administrator assignment where needed, and the first-party login route. Named accounts have stable Identity IDs. Legacy issuer configuration is supplied only when the pre-feature binary still requires it to start. A signed retired-issuer token is used only in the rejection test. The fixture uses real HTTP and SQL and has no authentication substitute.

## QA revisions

QA withheld the lock for the original candidate `E1DE69644E8399E6D107A8591AB7A3600CB43B5254513EB466AFD5C3390EE29A`. The revised candidate changes three authorized test files:

- `HttpContractTests.cs` tests the actual configured standard output and error streams for unexpected-error and rejected-request diagnostics. It scans all captured text and selects request and error entries only to check local correlation. A nonparallel xUnit collection isolates the process-wide capture. The existing structured catalog request probe also scans every captured event before selecting its request event. Development OpenAPI now verifies one opaque HTTP bearer scheme, the login exemption and exact protected requirements, request and response fields and types, required request members, path parameter types, and absence of bodies for the three bodyless administration operations.
- `IdentityAccessTests.cs` adds strict JSON cases for login, user registration and role creation. Each runs invalid JSON, wrong case, exact and case-variant duplicates, an unknown field, and an otherwise valid body with an unsupported media type. The inactive-account case starts with an authorized request and changes only account status. SQL confirms that the original bearer still has a committed, unexpired session with a matching stamp. The next protected request must return 401 with a Bearer challenge.
- `AuthorizationTests.cs` gives the academic-year PUT a different valid name and date range. The same request leaves catalog snapshots unchanged when denied and changes the persisted snapshot once the exact grant is present. The allowed-write snapshot assertion also applies to the other catalog mutations.

## Command and pre-implementation result

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

The exact command restored, built and ran the acceptance assembly. Exit code **1**. VSTest reported **Passed: 9, Failed: 456, Skipped: 0, Total: 465** in 3 m 9 s. The run reported no compiler errors or warnings. The Git revision and all 57 authorized path fingerprints matched before and after execution.

| Cases | Baseline observation | Interpretation |
| ---: | --- | --- |
| 435 | The live fixture login POST returned 404 where setup expects 200. | Feature login is absent. These cases were blocked before their catalog, permission, administration or persistence assertions. The revised candidate adds the two protected strict-JSON cases and the inactive-account case to this group. |
| 5 | Anonymous POST, PUT and DELETE requests to the five administration routes returned 404 where the tests expect a 401 challenge. | The administration routes and their authorization are absent. |
| 5 | The installed migration history or available EF migrations lacked `20261214000000_AddIdentityRolePermissions`. | The expected access migration is absent. Some checks could not progress to bootstrap rollback, collision or constraints. |
| 4 | Startup accepted missing or invalid bootstrap configuration where the tests expect it to fail. | The first-run bootstrap configuration guard is absent. |
| 2 | Direct login assertions in the session digest and concurrent-start scenarios received 404 where they expect 200. | The login route is absent. The digest and concurrent bootstrap state checks are pending implementation. |
| 1 | The direct malformed login JSON request returned 404 where the test expects 400. | The login route is absent. Its strict binding checks are pending implementation. |
| 1 | SQL Server could not find the `AccessSession` table when arming the fixture's session save failure. | The schema is absent. The test has yet to reach the HTTP rollback assertions. |
| 1 | Development OpenAPI omitted `/api/access/login`. | The access OpenAPI contract is absent. |
| 1 | The anonymous catalog challenge exposed the caller trace sentinel in the response or captured diagnostics. | The old pipeline still uses caller-influenced correlation. |
| 1 | The registered authentication schemes still included `JwtBearerHandler`. | External JWT trust is still registered. The test has yet to reach the signed-token rejection assertions. |

The successful baseline checks include the preserved catalog OpenAPI tests and invalid SQL connection tests. The 435 fixture-blocked cases provide no pre-implementation evidence for the assertions after login. All blocked and direct-red cases must execute successfully on the implementation.

The raw run log and before/after path record are in the local OS temporary directory:

| File | SHA-256 |
| --- | --- |
| `eym-identity-stage6-qa2.log` | `E24A030E6B4E18CD4FEE4C1DBA382C3EDC9E63CFF8C5FA5FABF09B9E58B032DD` |
| `eym-identity-stage6-qa2-state.json` | `DD7C1CD2335F59AF60A6B365A1BAFF63F6C2ABDAB29C7FEE86CFBD1B686B54A9` |

## Criterion mapping

| Approved criteria | Executable verification |
| --- | --- |
| AC-01 and TC-01 | `AccessMigrationTests.First_startup_provisions_all_exact_grants_and_an_account_that_can_administer_access` checks the migration history, one account/role/membership, all 23 exact keys, login, catalog read, and role creation. The same file checks the populated upgrade, RCSI concurrent bootstrap, a late SQL grant failure and retry, and real SQL uniqueness/FK enforcement. |
| AC-02 and TC-01 | `AccessMigrationTests.Completed_bootstrap_preserves_changed_credentials_memberships_and_grants_on_restart` changes credentials and grants, restarts with changed and partial settings, then compares users, roles, memberships and grants and signs in with the changed password. The separate collision test verifies an existing ordinary account, its original credential state, and existing membership survive the failed startup. `SqlServerConfigurationTests` verifies missing or invalid first-start bootstrap settings leave no access records. |
| AC-03 and AC-04, TC-02 and TC-06 | `IdentityAccessTests` checks registration status and no-store, exact response fields, case-insensitive sign-in, no new membership, denied catalog access, input bounds, rejected role/grant fields, and normalized duplicate behavior. It compares persisted access state and confirms the original credential still works. |
| AC-05 and AC-06, TC-02 and TC-06 | `IdentityAccessTests` checks login status and no-store, bearer format, the committed digest and expiry through a separate connection, and authentication only through the bearer header. Separate cases check failed session persistence, expired and stamp-invalid sessions, inactive accounts with otherwise valid sessions, generic rejection for unknown users and incorrect passwords, lockout at five attempts, and recovery after expiry. |
| AC-07 through AC-10 and TC-03 | `IdentityAccessTests` checks all five administration routes as anonymous and ordinary callers, before malformed input binds or valid unknown targets are read. It tests an empty new role, duplicate normalized role names, concurrent and repeated assignment/grant, repeat revocation, exact keys, and unchanged SQL state for unknown targets or rejected input. |
| AC-11 through AC-13 and TC-04 | `AuthorizationTests` checks all 28 method/path combinations with anonymous, wrong-grant and exact-grant clients, including valid catalog outcomes and unchanged catalog snapshots after denial. It preserves malformed and unknown-target probes before and after authorization. A test-host route group applies the real catalog policy to valid, missing, unknown and duplicate metadata. Separate cases check malformed and unissued application credentials and reject a genuinely signed token from the retired trust setup. |
| AC-14 through AC-16, TC-03 and TC-05 | `AuthorizationTests` reuses the same token across two hosts as overlapping role grants are revoked and restored. It checks that an Administrator with the relevant grant removed cannot perform that catalog operation and can still restore the grant through the administration API. |
| AC-17, TC-01 and TC-06 | `AccessMigrationTests` verifies historic SQL row and audit preservation through upgrade and checks a later authenticated update. `PersistenceTests` and `ChildrenAndCatechistsPersistenceTests` compare creation and update actors with the actual committed GUID accounts and retain existing audit timestamps, actor preservation, SQL barriers, and concurrency checks. |
| AC-18 and TC-06 | `HttpContractTests` captures all configured output during registration, credential and authorization rejections, an anonymous challenge, and an unexpected SQL save failure. It compares local GUID correlation across response and completion/error logs and checks for fixture credential, identity, path, payload, caller trace and exception leakage. `IdentityAccessTests` checks safe responses and no credential or cookie on failed session save. |
| Access OpenAPI and catalog regression, TC-02 through TC-06 | `HttpContractTests` verifies anonymous login and the five protected administration contracts, bearer security and request/response schemas. Existing catalog OpenAPI, problem, persistence, historical migration and connection tests remain in the configured suite. |

## Case-count reconciliation

The frozen Checklist run recorded 471 cases. The former `AuthorizationTests` contributed 51 cases. The two coarse catalog matrices and two early-denial groups accounted for 26 cases. Their coverage moved to the new six-group exact-key matrix and the expanded early-denial scenario test, with denied-state comparisons across all six catalog collections. The other 25 cases asserted retired JWT behavior. They covered issuer and audience claims, signing key and algorithm, timestamps, subjects, token types and lifetime, ordinal external grant claims, missing issuer configuration, and missing discovery keys. The replacement authorization file has 13 cases, including the signed retired-token rejection and first-party session and live-policy scenarios.

Four bootstrap configuration cases replace three external issuer configuration cases in `SqlServerConfigurationTests`, adding one case. `IdentityAccessTests` adds 19, `AccessMigrationTests` adds seven, and `HttpContractTests` adds five. The resulting total is `471 - 51 + 13 + 1 + 19 + 7 + 5 = 465`. The first candidate had 461. The three strict-JSON endpoint cases and the inactive-account case account for the additional four.
