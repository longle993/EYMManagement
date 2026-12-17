# Stage 6 JWT acceptance test evidence

Mixed Hard profile. Codex GPT-6.2 Sol Medium test author context `jwt_test_author`. Independent QA owns candidate approval. The Stage 5 Checklist report preserves the prior Identity lock as historical evidence and authorizes test authoring for the superseding JWT credential contract.

## Executed baseline

The production source is the unmodified original at `4a45370bc2c23119a6cf62f9993ad8bc84384794` on .NET SDK `10.0.405` and SQL Server LocalDB. The eight authorized production paths match `before-state.manifest.json`, including the planned settings file's absence. The original solution already passed 465 API and 18 pagination cases before any test edits, as recorded in `baseline-evidence.md`.

The executable candidate uses the configured command from `workflow.project.json` without a filter.

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

The exact command compiled and executed the final test bytes. It exited `1` in 4 m 15 s with 13 expected failures, 468 passed, and 0 skipped across 481 cases. The failures match the cases and reasons below. The passed cases include the existing lockout, session invalidation, audit, migration and permission coverage, and the new live Administrator, inactive session, header, diagnostics, and unavailable session store coverage.

The local command output is `.artifacts/jwt-identity/test-baseline/locked-command.log`, SHA-256 `941A2A4229F88D672196AA05D3A7FE559D84BDB5A78DDEA6731949ED4D0FED45`. The before and after acceptance input manifests match at `FCCABD0966A25CA695124CADFA68679ABF7055A6DDA7ECD7B4C1531745FE44D6`. All eight authorized production paths still matched the original baseline after the run. `CheckApprovals jwt-identity` and `git diff --check -- tests` exited `0`.

## Expected red cases on the original application

| Test | Expected reason |
| --- | --- |
| `Login_commits_only_a_digest_and_accepts_the_live_credential_only_in_the_bearer_header` | Successful sign-in still issues the original opaque credential. Its response and commit checks now require the signed JWT and an exact UTF-8 digest. |
| `Signed_jwt_trust_rules_reject_each_invalid_token_even_with_a_live_session` | The correctly signed and current control with a real matching row cannot authenticate under the opaque handler. The valid-token control makes the isolated negative cases meaningful after implementation. |
| `Jwt_not_before_is_inclusive_and_expiration_is_exclusive_with_a_current_session` | The original handler rejects the signed token at its exact not-before instant despite an independently live session. |
| `Trusted_jwt_requires_an_exact_session_digest_and_a_single_canonical_matching_subject` | The original handler rejects the signed control after its matching session is committed. The no-row rejection before this check already applies. |
| `Legacy_opaque_credential_with_a_live_session_is_retired_and_existing_account_can_sign_in` | The retired format is still accepted with its historical digest and active account. |
| `Legacy_named_bearer_settings_do_not_expand_trust_or_forward_requests` | The original handler rejects the local valid JWT control. The full case verifies HTTP results under populated obsolete trust, forwarding and challenge settings after implementation. |
| `Development_openapi_documents_anonymous_login_and_all_protected_access_operations` | Existing OpenAPI advertises `opaque`; the test requires `JWT`. |
| `Invalid_access_jwt_settings_stop_startup_before_database_initialization` | Six fixture cases currently start despite a missing, malformed, undersized or noncanonical signing key, blank issuer, or padded audience. The case also guards database initialization ordering and safe diagnostics. |

## Criterion evidence

| Requirement | Executable evidence and observable outcome |
| --- | --- |
| AC-01 / TC-01, TC-02, TC-04 | `Login_commits_only_a_digest_and_accepts_the_live_credential_only_in_the_bearer_header` verifies the unchanged login body, no-store header, signed JWT, minimal claims, signature against the configured key, digest and exact database expiry, and same-second issuance of two distinct usable credentials. |
| AC-02 / TC-01 | `Credential_rejection_is_generic_and_lockout_ends_after_expiry` compares public rejection for unknown, inactive, incorrect and locked credentials, checks lockout storage, and verifies recovery. |
| AC-03 / TC-01, TC-04 | `Failed_session_save_returns_safe_error_without_committing_or_issuing_a_credential` forces an actual SQL failure and verifies no committed session or revealed credential. `Unexpected_session_lookup_failure_returns_safe_service_error_without_a_write` verifies existing exception handling when the protected request cannot validate the session. |
| AC-04 / TC-02, TC-03, TC-07 | `Signed_jwt_trust_rules_reject_each_invalid_token_even_with_a_live_session` seeds the exact digest of each variant and includes a trusted matching control. It exercises wrong key, tampering, unsigned, disallowed algorithm, wrong type, wrong issuer and audience (including trailing slash), missing expiry or not-before, expiry, and future not-before on an operation that would write when authenticated. `Valid_jwt_requires_one_bearer_authorization_header` checks duplicate headers and a wrong scheme against an actually issued credential. `Login_commits_only_a_digest_and_accepts_the_live_credential_only_in_the_bearer_header` also checks query and cookie rejection. |
| AC-05 / TC-03, TC-04 | `Jwt_not_before_is_inclusive_and_expiration_is_exclusive_with_a_current_session` controls the application clock with an independently longer-lived SQL session. `Invalidated_session_no_longer_authenticates` keeps the same credential during expiry, stamp change, inactive account and inactive session changes. `Trusted_jwt_requires_an_exact_session_digest_and_a_single_canonical_matching_subject` isolates missing session and mismatching, missing, noncanonical and multiple subject claims. |
| AC-06 / TC-04, TC-05 | `Existing_session_tracks_committed_administrator_membership_changes`, `Same_session_on_two_hosts_sees_overlapping_grants_and_current_revocation`, `Every_catalog_operation_requires_its_exact_key_and_preserves_denied_targets`, and `Feature_rows_carry_creation_and_update_audit_for_the_authenticated_actor` exercise live membership, grants, denied state and actor auditing. |
| AC-07 / TC-02, TC-03, TC-04, TC-06 | `Legacy_opaque_credential_with_a_live_session_is_retired_and_existing_account_can_sign_in`, `Retired_signed_bearer_gets_no_protected_data_or_access`, and `Completed_bootstrap_preserves_changed_credentials_memberships_and_grants_on_restart` exercise rejection and continuity. `Same_session_on_two_hosts_sees_overlapping_grants_and_current_revocation` also verifies cross-host behavior. |
| AC-08 / TC-01, TC-02, TC-04, TC-07 | The login digest case checks allowed claims and raw JWT omission from the session row. `Access_rejections_preserve_safe_response_and_request_log_correlation` and `Request_logs_keep_static_route_metadata_and_exclude_identifiers_and_values` protect diagnostics under actual HTTP calls. The failure and challenge cases require generic public errors and omit credential values. |
| TC-06 | `Invalid_access_jwt_settings_stop_startup_before_database_initialization` checks failure, no database creation or observed open, and generic redacted startup output. `Legacy_named_bearer_settings_do_not_expand_trust_or_forward_requests` checks usable local JWT, rejection of an alternate JWT with a matching live session, bare challenges, and live forbidden decisions with populated obsolete settings. |
| TC-07 | `Development_openapi_documents_anonymous_login_and_all_protected_access_operations` verifies published bearer format, anonymous login and protected access schemas. `Access_rejections_preserve_safe_response_and_request_log_correlation` and `Request_logs_keep_static_route_metadata_and_exclude_identifiers_and_values` verify safe envelopes and request diagnostics. |

The pinned app clock continues to be exercised by `Birth_date_cutoff_follows_the_Vietnam_calendar_day`. The pagination project links `CatalogApiFactory.cs` and remains companion verification during implementation. Startup documentation and a schema-free application diff remain review evidence in later gates.

## Candidate bytes

| Project-relative path | SHA-256 |
| --- | --- |
| `global.json` | `03F3CF557E31930EDED970CB9DB2562C493970255CA800D8C9AA4630F7027BDD` |
| `tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj` | `CC09C836109825D2A241D2EEE98AB8DE19F7A382CE7B17F89252911865A86AEA` |
| `tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs` | `AA81EBEAE1D8624A222183ECA4FCB7542834F2479AE01294C00C16EAE4BA5254` |
| `tests/EYMManagement.Api.Tests/Acceptance/IdentityAccessTests.cs` | `F50B7D5ACCAA43E840015BDB195BD273EF3B19B57631128CE5CD80A28C51C389` |
| `tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs` | `DE0C4659D4C56CA20E49575C4320489A55735D56A9B3213D6646269B9349A32B` |
| `tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs` | `9B554F6C768CA955B65E7022B7EED614F4A9BC13598C881887FB110066261AF0` |
| `tests/EYMManagement.Api.Tests/Acceptance/JwtAuthenticationTests.cs` | `8A0D6864F8EDF317AF9A5F0CC97A77B3DD661E1104920F392C6F374C9B8A7902` |
