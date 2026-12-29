# Impact analysis for retiring legacy Access login

| Criteria | Existing path | Change and dependency |
|---|---|---|
| AC-01, AC-02 | `AccessApi.MapAccess` → `AccessEndpoints.Login` → `SessionTokenIssuer.LoginAsync` → `IAccessSessionStore.CreateAsync` → `AccessSessionStore.CreateAsync` | Remove the route, standalone issuance, and associated endpoint validator and OpenAPI exceptions. `LoginRequest`, `LoginResponse`, and common OpenAPI helpers also serve session endpoints, so retain them. The checked-in Access generated operation and result type have no production frontend callers. |
| AC-03, AC-06 | `AccessJwtSettings` validates the JWT and calls `IAccessSessionStore.FindCurrentAccountAsync`. `AccessSessionStore` currently allows familyless rows. | Require a real family and the existing epoch, account, expiry and revocation predicates. Keep the database model and verify a historical row survives rejection. The independently signed valid standalone migration seed separates token-format validation from session eligibility. |
| AC-04 | `AccessSessionEndpoints.Login` → `IssueRenewableForVerifiedAccountAsync` → `OpenRenewablePreparedAsync`; refresh calls `RotateAsync`; logout uses cookie or verified bearer family. | Preserve the live protocol, the family-based bearer logout branch and its transaction and locks. Discard unused `LoginRenewableAsync` → `OpenRenewableAsync` forwarding, which no endpoint invokes. Preserve specialized prepared-attempt and replacement assertions. |
| AC-05 | `AccessRenewalSettings` and `AccessSessionEndpoints.HasTrustedOrigin` gate HTTPS renewal and sign-in. | Existing disabled state and partial-configuration startup failure need no new production branch. Current endpoint remains closed without settings. Documentation must replace the old fallback advice. |

## Affected test inputs

- `CatalogApiFactory.cs` supplies the shared authorization helper for the main acceptance project and is a linked compile input for Pagination, CatalogBulkDelete, LessonScheduling, SessionLifecycle, SessionReplacement and Cutover. Setting only shared defaults retains deliberately disabled and alternate-epoch fixtures. Real Kestrel request assertions cannot acquire renewable credentials against an HTTP-only endpoint.
- `IdentityAccessTests.cs`, `AccessMigrationTests.cs`, `HttpContractTests.cs` and `ChildExcelTransportTests.cs` call or assert the legacy route directly. Preserve response status, problem body, digest persistence and application-side transport coverage while switching callers.
- `JwtAuthenticationTests.cs` uses `IAccessSessionStore.CreateAsync` to seed claims and signature fixtures and implements it in a lookup-failure fake. Change fixture seeding to valid renewable records and the fake to the remaining lookup interface. That keeps trust-rule tests from passing due solely to missing family authorization.
- SessionLifecycle and SessionReplacement currently expect old credentials to work in selected compatibility cases. Preserve fixed-cookie, renewable bearer and targeted logout tests. Make historical persistence tests explicit about seeded old records and rejected authorization.
- `CutoverSessionTests.cs` and `CutoverFixture.cs` test legacy Access and catalog compatibility in the same suite. Change only the obsolete Access expectations and keep the catalog assertions. Frontend cutover transport stubs should admit only the current sign-in path.

## Active lock overlap

The following are the existing tracked Test Locks that cover the shared acceptance tree or the factory itself. Capture their original state and check them before editing. If their protected bytes change, route each through QA under its existing configured command and scope and record the replacement evidence.

| Feature | Overlap |
|---|---|
| `assign-catechist-to-account` | Explicit shared factory |
| `catalog-excel-openapi-followup` | Shared Acceptance input |
| `catechist-attendance` | Shared Acceptance input |
| `catechist-classroom-excel` | Shared Acceptance input and workbook fixture |
| `current-academic-year` | Shared API test project |
| `excel-import-export` | Shared Acceptance input and Kestrel workbook fixture |
| `jwt-identity` | Shared Acceptance input and JWT fixtures |
| `lesson-scheduling` | Explicit shared factory |
| `web-login-and-access` | Explicit shared factory |

Session lifecycle, safe replacement, catalog cutover, and catalog bulk-delete are in the checked-out test configuration and need regression coverage. Their feature directories do not currently carry active tracked locks here. Verify the saved state again before changes.

## Contract verification callers

- The frontend-foundation CI job signs in at the former route over HTTP and checks the live OpenAPI document. Migrate the isolated job to HTTPS and renewable login and verify the canonical snapshot against that job. The attendance contract already present in the runtime document is baseline drift and requires an explicit generated-only refresh.
- The project C# API skill reference still prescribes standalone login. Update its Access guidance alongside the API runbook.
