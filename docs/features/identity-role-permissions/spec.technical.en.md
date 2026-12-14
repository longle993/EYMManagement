# Technical spec for Identity and role permissions

[Approved business spec](spec.business.en.md) · [Business approval record](approval-business.json) · [Implementation plan](plan.en.md)

## Contracts and verification

| ID | Business criteria | Contract | Verification |
| --- | --- | --- | --- |
| TC-01 | AC-01, AC-02, AC-17 | Startup applies an additive SQL Server migration and provisions the first Administrator atomically when needed. A completed bootstrap makes later starts read-only for access setup. | Upgrade a catalog database with rows, provision twice, and compare the legacy rows, credentials, memberships, and changed grants. Verify concurrent first bootstrap against an existing RCSI-enabled database and rollback of a failed setup. |
| TC-02 | AC-03, AC-04, AC-05, AC-06 | Identity owns username normalization, credential validation, storage, and password verification. The access API creates empty accounts and issues application sessions. | Register, authenticate case-insensitively, reject invalid inputs and duplicates, then exercise the session against the API. Verify that the lockout threshold blocks login with the correct password until expiry, and compare unknown-user, wrong-password and lockout errors. |
| TC-03 | AC-07, AC-08, AC-09, AC-10, AC-16 | Access administration requires an active session and current membership in the built-in role. SQL constraints and transactional writes enforce exact targets and idempotency. | Exercise the full administration route set anonymously, as an ordinary account, and as an Administrator whose catalog grant was revoked. Check persisted memberships and grants after repeat, concurrent, and invalid requests. |
| TC-04 | AC-11, AC-12, AC-13 | All existing catalog routes require the application session and exactly one recognized permission declaration. Authorization runs before endpoint input binding and data access. | Assert the method/route matrix, including missing and unknown metadata, exact-key isolation, malformed inputs, nonexistent targets, and retirement of issuer-signed external JWTs. |
| TC-05 | AC-14, AC-15, AC-16 | Authorization checks current memberships and grants in SQL Server. At least one exact active grant is sufficient, including for an Administrator. | Reuse the original bearer token across revocation and restore, including grant overlap through two roles and requests to a second host sharing the database. |
| TC-06 | AC-17, AC-18 | Catalog audit uses the authenticated Identity account ID. Errors and diagnostics use fixed messages and values safe to disclose. | Compare persisted create/update attribution and legacy audit values. Capture response bodies and logs for rejected registration, login, authorization and unexpected errors. |

## HTTP contracts

Access endpoints accept JSON, use the existing strict property casing, unknown-member and duplicate-member rules, and publish their request and response contracts in Development OpenAPI. All routes except login require the built-in Administrator policy. Login is explicitly anonymous and accepts credentials only in its JSON body. Access API responses that contain user IDs or session credentials carry `Cache-Control: no-store`.

| Method and path | Request | Success |
| --- | --- | --- |
| `POST /api/access/login` | `username`, `password` | `200` with `{ "tokenType": "Bearer", "accessToken": "…", "expiresIn": 900 }`. Send the token as `Authorization: Bearer <accessToken>`. Reauthenticate after expiry. |
| `POST /api/access/users` | `username`, `password` | `201` with `{ "id": "…", "username": "…" }`. No role or grant fields are accepted. |
| `POST /api/access/roles` | `name` | `201` with `{ "id": "…", "name": "…" }`. Creation leaves the role empty. |
| `PUT /api/access/users/{userId}/roles/{roleId}` | Route IDs | `204`, including a repeated assignment. |
| `PUT /api/access/roles/{roleId}/permissions/{function}/{action}` | Route ID and exact catalog codes | `204`, including a repeated grant. |
| `DELETE /api/access/roles/{roleId}/permissions/{function}/{action}` | Route ID and exact catalog codes | `204`, including a grant already absent for a known role and pair. |

- Bind access route IDs as strings and validate GUID shape after authorization so malformed values reaching a known route receive the same challenge or denial as valid ones. A syntactically valid unknown user/role ID or well-formed unknown permission pair receives generic `404 resource_not_found`. Malformed fields receive `400 validation_failed`. Binding failures and unsupported body media types use the existing `400 binding_failed` and `415 unsupported_media_type` contracts.
- Registration, bootstrap and login use 3–64 ASCII characters from `A–Z`, `a–z`, `0–9`, `.`, `_` and `-` for usernames. Role names use 1–64 characters from the same alphabet plus interior ASCII spaces. Reject leading and trailing spaces and use Identity normalization for case-insensitive lookup and uniqueness. Passwords have 15–128 UTF-16 code units and are verified exactly as submitted. Use Identity's configured length validator and enforce the upper bound before hashing. Duplicate usernames and role names use `409 duplicate_username` and `409 duplicate_role_name` respectively. Errors name fields or codes using fixed strings.
- Unknown username, wrong password, a locked account, and otherwise invalid credentials use the same `401 invalid_credentials` problem on login. A syntactically invalid JSON request keeps the existing safe binding contract. Missing, invalid, and expired application sessions receive `401 unauthenticated` with a Bearer challenge on protected routes. A current session lacking Administrator membership or the exact catalog grant receives `403 forbidden`. Use the existing `503 storage_busy` for recognized lock contention and `500 server_error` for unexpected failures.
- Existing catalog paths, methods, body contracts, success statuses and business errors are preserved. `[Permission(...)]` uses the exact business codes below. Permission lookup uses ordinal catalog keys, with a matching SQL Server binary collation for stored codes. An absent, unknown or duplicate declaration fails closed.

| Catalog group | GET list and detail | POST | PUT | DELETE |
| --- | --- | --- | --- | --- |
| `/api/catalog/academic-years` | `ACADEMIC_YEAR:VIEW` | `ACADEMIC_YEAR:CREATE` | `ACADEMIC_YEAR:UPDATE` | `ACADEMIC_YEAR:DELETE` |
| `/api/catalog/classrooms` | `CLASS:VIEW` | `CLASS:CREATE` | `CLASS:UPDATE` | `CLASS:DELETE` |
| `/api/catalog/divisions` | `DIVISION:VIEW` | `DIVISION:CREATE` | `DIVISION:UPDATE` | `DIVISION:DELETE` |
| `/api/catalog/children` | `CHILD:VIEW` | `CHILD:CREATE` | `CHILD:UPDATE` | `CHILD:DELETE` |
| `/api/catalog/catechists` | `CATECHIST:VIEW` | `CATECHIST:CREATE` | `CATECHIST:UPDATE` | `CATECHIST:DELETE` |
| `/api/catalog/academic-years/{academicYearId}/catechist-assignments` | `CATECHIST_ASSIGNMENT:VIEW` (list) | `CATECHIST_ASSIGNMENT:CREATE` | | `CATECHIST_ASSIGNMENT:DELETE` |

## Usage and boundaries

```csharp
group.MapGet("/{id:guid}",
    [Permission(CatalogFunctions.Class, CatalogActions.View)]
    ([AsParameters] CatalogIdRequest request, ClassroomEndpoints handler, CancellationToken ct)
        => handler.Handler(request, ct));
```

`PermissionAttribute` is method-targeted endpoint metadata. `MapCatalog` applies one mandatory catalog policy to the group. Its scoped handler uses the matched `HttpContext` endpoint's metadata, requires exactly one declaration, confirms the exact pair in the application registry, and asks the access query whether that account has the grant. The group policy supplies the requirement even when metadata is absent. Endpoint registration validation rejects anonymous access metadata on catalog and administration routes so it cannot bypass the mandatory policy. Only login is explicitly anonymous. Route handlers keep their existing binding and MediatR calls. Authorization uses ASP.NET Core authorization middleware before Minimal API binding. [ASP.NET Core authorization policies](https://learn.microsoft.com/aspnet/core/security/authorization/policies?view=aspnetcore-10.0)

The application access module owns the permission registry, input rules and use cases. Its persistence contracts are operation-oriented and expose application values and outcomes. The API receives or issues bearer credentials and calls access use cases. Infrastructure owns Identity types, normalized indexes, SQL transactions, and queries. The key sketches are:

```text
PermissionKey(Function, Action)
AccessPolicyReader.IsAdministratorAsync(accountId, ct) -> bool
AccessPolicyReader.HasGrantAsync(accountId, PermissionKey, ct) -> bool
SessionStore.FindCurrentAccountAsync(tokenDigest, now, ct) -> accountId?
SessionStore.CreateAsync(tokenDigest, verifiedAccount, expiresAt, ct) -> committed session
AccessAccountStore.RegisterAsync(username, password, ct) -> created account or fixed error
AccessAccountStore.VerifyPasswordAsync(username, password, ct) -> verified account or rejection
AccessRoleStore.CreateAsync(name, ct) -> created role or fixed error
AccessRoleStore.AssignAsync(userId, roleId, ct) -> completed or fixed error
AccessRoleStore.SetGrantAsync(roleId, PermissionKey, enabled, ct) -> completed or fixed error
```

The authentication handler accepts exactly one syntactically valid application bearer credential. The token is `eym1_` plus unpadded base64url encoding of 32 cryptographically random bytes. The stored value is a SHA-256 digest of those bytes. The prefix and fixed canonical encoding distinguish application bearer credentials; only a digest present in SQL authorizes a token. The session query validates expiry using the injected UTC clock and matches the session's account to an active Identity user with the same security stamp, then sets a single account-ID claim (`ClaimTypes.NameIdentifier`). Credentials arrive in a header, never a query or cookie. Retire the external authority, discovery, scheme, and claims policy. The bearer carries no role or permission snapshot. Login returns the credential only after its session row commits. Use HTTPS for deployment, and describe the opaque bearer in OpenAPI.

`UserManager` and `SignInManager.CheckPasswordSignInAsync` verify passwords and enforce Identity lockout (five attempts, 15 minutes). Use Identity's supported password hasher. Set its minimum to 15, allow one unique character, and disable character-class requirements so Identity and the API accept the same passwords. Do a dummy Identity password-hash check for an unknown, disabled or locked username so the generic failure avoids the immediate no-hash path. Keep lockout and rehash updates within Identity. The authenticated catalog actor comes exclusively from the validated application principal and is stored in its canonical GUID string form. The audit interceptor preserves original creation attribution.

## SQL Server model and consistency

Extend the existing `CatalogDbContext` from the role-enabled Identity EF context with `Guid` keys, custom `AccessUser`, `Roles`, and `AccessUserRole` membership types. Call Identity's model configuration before mapping the custom tables and the existing catalog entities. Keep the existing catalog connection, design-time factory, migration history, audit interceptor and `READ_COMMITTED_SNAPSHOT` check. Identity's EF stores and catalog/permission writes use the same scoped context. [Identity EF Core model customization](https://learn.microsoft.com/aspnet/core/security/authentication/customize-identity-model?view=aspnetcore-10.0)

| Entity | Keys and write rules |
| --- | --- |
| `AccessUser` | Identity user with GUID key, unique normalized username, password hash, security stamp, and Identity lockout and concurrency fields. |
| `Roles` | Identity role with GUID key and unique normalized name. The application reserves one fixed Administrator ID and the name `Administrator`. Only bootstrap may create that role. |
| `AccessUserRole` | Identity membership with unique composite key `(UserId, RoleId)` and foreign keys to users and roles. |
| `Function`, `SystemAction` | GUID keys and distinct, unique codes. |
| `ActionInFunction` | GUID key with FKs to `Function` and `SystemAction`; unique `(FunctionId, SystemActionId)`. The application registry supplies only the 23 supported pairs. |
| `Permission` | Composite `(RoleId, ActionInFunctionId)` key with FKs to `Roles` and `ActionInFunction`. Grant inserts a row. Revoke deletes it. |
| `AccessSession` | Fixed 32-byte digest key, account FK, account stamp, UTC expiry, and an index on `(UserId, ExpiresAt)` for pruning. Multiple current sessions per account are supported. A successful login prunes expired sessions for that account. |

Map `Status`, `CreatedAt`, `UpdatedAt`, `CreatedBy` and `UpdatedBy` for project-managed access rows. Begin new rows active. Framework-owned auxiliary Identity tables retain their framework mappings. The audit interceptor uses the authenticated actor for catalog and administration writes. For bootstrap, use the fixed internal actor `system:access-bootstrap`. For Identity changes caused by anonymous credential verification and successful session creation, use the internal login process actor `system:access-login`. Keep both explicit internal actor scopes confined to that operation and unavailable from request input. Preserve the existing catalog audit column types and values, including old non-Identity subjects. Do not add catalog audit FKs or rewrite catalog data.

The permission query uses current committed rows with an exact function–action pair, active user, active membership, active role and active grant. Determine Administrator membership using the fixed role ID. Use first-party `NameIdentifier` only, with database facts for membership and grants. Query membership and grants together in a single SQL statement per policy decision, with no cross-request caching. A new request beginning after commit sees the new grants. An already-authorized request may finish using its earlier decision.

All administration mutations and first-run setup take the existing database-scoped writer gate before decision reads. The gate holds until commit or rollback. Identity managers' internal saves join the same database transaction. Validate all supplied targets before writing. Use the existing composite keys and foreign keys as storage constraints, re-read membership/grant under the gate before insert, and treat an already-present/absent valid target as a no-op as appropriate. Translate only known conflicts to fixed errors. Unsuccessful setup or mutation rolls back all its changes. Preserve the existing cancellation and safe busy-error handling.

## Provisioning and cutover

After `CatalogDbContext.InitializeAsync`, in an explicit bootstrap transaction, check the reserved role ID under the writer gate. Its presence marks a fully committed bootstrap, because it is only inserted by that transaction and no API deletes roles. If present, complete without modifying credentials, memberships, keys, or grants. Otherwise require `AccessBootstrap__Username` and `AccessBootstrap__Password` from deployment secret configuration, validate with the registration rules, and atomically create the built-in role, account, membership, all six functions and four actions, 23 pairs and 23 explicit grants. Reuse of an existing username without a bootstrap marker fails safely instead of taking over an existing account. Any startup failure emits a fixed message and stops before listening. Remove the bootstrap secrets from subsequent deployment configuration after success. Rerunning setup with changed or partial settings after success has no effect.

The migration adds access tables, keys, indexes and mappings. The application applies initialization using the existing startup migration path. Concurrent first bootstrap is supported on an existing SQL Server database with `READ_COMMITTED_SNAPSHOT` already enabled. If the application creates the database or enables RCSI, start the first instance alone and wait for initialization and bootstrap to succeed before starting more instances. EF creates the database before taking the migration lock, and the existing initialization migration enables RCSI with `WITH NO_WAIT`. Use a backed-up database and quiesce old API instances during cutover. After provisioning, verify a known Administrator session and an authorized catalog read, then route traffic to the new release. Every old external token is rejected by the new binary. Retain additive access schema on application rollback. An old-binary rollback restores its external-token authorization contract and requires an explicit deployment decision.

## Privacy and diagnostics

Reuse the safe problem middleware with first-party access error codes and static public messages. At the start of the request pipeline, generate a fresh local correlation ID from `Guid.NewGuid()` and preserve it in request state. Use that same ID for the request completion log in `Program.cs`, the response `traceId` field in `ProblemDetails`, and the error log in `CatalogProblemHandler`. All three use the local ID independently of `Activity.Current.Id`, `traceparent`, and other caller headers. Verify with a caller-supplied valid `traceparent` containing a sentinel trace ID. The response and log correlation IDs agree for the same request, and the sentinel appears in neither. Request logs also include method, route template and status. Never emit request bodies, header values, raw paths or query strings, Identity descriptions, SQL exception messages, usernames/passwords/token values, private IDs, or raw catalog content in errors or diagnostics. Keep EF sensitive logging disabled and prevent framework authentication diagnostics from leaking request or database values. Do not write bearer credentials to logs or storage in plaintext. Existing shared status and ProblemDetails behavior continues for the catalog.

## Design rationale

- A shared SQL model makes the bootstrap transaction, existing writer gate, and provider behavior the same across catalog and access code. A separate Identity context would let the catalog model remain independent and reduce migration coupling, while requiring separate bootstrapping and coordination for this same-database cutover.
- ASP.NET Core's `AddBearerToken` can satisfy the first-party bearer contract with custom routes and live grant reads. The stock sign-in response also emits a refresh credential, while access-only issuance would need explicit use of `BearerTokenProtector`. Instances with that design need a shared, durable, protected key ring and a separate post-ticket check to classify an inactive or missing account as unauthenticated. The SQL session design uses the same shared dependency already required for authorization and gives the one authentication handler direct control over that classification, expiry, and token hashing. Accept one indexed database read per protected request and session rows in exchange for deployment-independent trust and an explicit session boundary. This is a deliberate departure from the API template's JWT/session combination. [ASP.NET Core Identity bearer tokens](https://learn.microsoft.com/aspnet/core/security/authentication/identity-api-authorization?view=aspnetcore-10.0) · [Bearer token protector](https://learn.microsoft.com/dotnet/api/microsoft.aspnetcore.authentication.bearertoken.bearertokenoptions.bearertokenprotector?view=aspnetcore-10.0)
- The group policy owns both metadata validation and the database decision. A standalone authorization attribute on each endpoint would leave an omitted declaration unprotected unless paired with an additional group guard. The single group policy keeps these checks together and exposes only the `Permission` declaration to endpoint authors.
