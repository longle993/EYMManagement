# Verifiable tasks for Identity-backed JWT access

The approved business and technical criteria apply throughout. Production changes start only after the Checklist and QA test lock. Capture the baseline for every authorized path before changing a test or production file. Any expansion returns to Tasks and Checklist as applicable.

| Task | Dependency and owner | Files and result |
| --- | --- | --- |
| T1. Lock executable coverage | Checklist PASS, then Codex senior developer and independent QA. Obtain the Checklist QA disposition for the prior Identity lock before edits. | Update tests and their linked fixture. Adjust assertions tied to the old format or handler while keeping existing behavioral protections. Add new boundary tests in `JwtAuthenticationTests.cs`. Record expected baseline failures and already-passing behavior with the actual configured test command. Lock the result. Covers AC-01–AC-08 and TC-01–TC-07. |
| T2. Register local JWT trust and issue credentials | T1. Grok 4.7 Medium. | Modify API project, composition, auth registration, issuer, and credential settings. Replace the custom authentication handler with framework validation and the existing store check. Preserve Identity, policies, and database schema. Verify approved startup, validation, expiry, digest, error, and privacy checks. Covers TC-01–TC-06. |
| T3. Update external contract description | T2. Grok 4.7 Medium. | Change OpenAPI Bearer format and update the API runbook for configuration and rollout. Verify the existing HTTP result shape and metadata. Covers TC-06–TC-07. |
| T4. Verify and converge | T2 and T3. Grok implementation evidence, coordinator, fresh independent reviewer. | Verify the lock before and after, run the exact locked API suite and the companion pagination suite, freeze the tested state, compare it to the original scoped snapshot, then pass independent Converge. |

Authorized test, implementation, and deployment documentation paths follow. Workflow records are coordination artifacts outside the application diff.

```json workflow-scope
[
  "src/EYMManagement.Api/EYMManagement.Api.csproj",
  "src/EYMManagement.Api/Program.cs",
  "src/EYMManagement.Api/Security/AccessAuthorization.cs",
  "src/EYMManagement.Api/Security/AccessJwtSettings.cs",
  "src/EYMManagement.Api/Security/SessionTokenAuthenticationHandler.cs",
  "src/EYMManagement.Api/Security/SessionTokenIssuer.cs",
  "src/EYMManagement.Api/Catalog/CatalogOpenApi.cs",
  "src/EYMManagement.Api/README.md",
  "tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/IdentityAccessTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/JwtAuthenticationTests.cs"
]
```
