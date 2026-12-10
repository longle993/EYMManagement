# Technical spec — Academic years, classrooms, and divisions

[Business spec](spec.business.en.md) · [Implementation plan](plan.en.md) · [Vietnamese reference](spec.technical.vi.md)

## HTTP contracts

All paths are relative to `/api/catalog`. Each resource exposes the same five operations. The API generates nonempty UUIDs for all three resource IDs. A classroom's opaque `id` identifies its API resource. Its administrator-supplied business identifier is `classCode`, scoped by `academicYearId`.

| Method | Path | Input | Success |
|---|---|---|---|
| GET | `/{resource}` | Optional `academicYearId` query parameter on `/classrooms` only | `200`, JSON array, including `[]` for no matches |
| GET | `/{resource}/{id:guid}` | Route `id` | `200`, resource JSON |
| POST | `/{resource}` | Resource-specific create JSON | `201`, resource JSON and `Location` resolving to its detail |
| PUT | `/{resource}/{id:guid}` | Route `id` and resource-specific update JSON | `200`, updated resource JSON |
| DELETE | `/{resource}/{id:guid}` | Route `id` | `204`, empty body |

| Resource segment | POST fields | PUT fields | Response fields |
|---|---|---|---|
| `academic-years` | `name, startDate, endDate` | `name, startDate, endDate` | `id, name, startDate, endDate` |
| `classrooms` | `academicYearId, classCode, name, divisionId` | `name, divisionId` | `id, academicYearId, classCode, name, divisionId` |
| `divisions` | `name` | `name` | `id, name` |

Fields listed for a request are required. Classroom PUT replaces both mutable fields, so a division-only change sends the classroom's current name with the new `divisionId`. Read responses identify the division by ID. Calendar dates use JSON strings in `yyyy-MM-dd` format and bind to nullable `DateOnly` input values so missing dates reach validation. UUID inputs in JSON are strings. Lists sort by normalized name then ID for years and divisions, and by academic year ID, normalized class code, then ID for classrooms. A syntactically valid, nonempty classroom filter for an absent year yields `200 []`.

Bind explicitly with `[AsParameters]` and source-specific members. A missing or malformed JSON body, wrong JSON field type, extra field (including `academicYearId` or `classCode` on classroom PUT), duplicate JSON property (including case variants), malformed or repeated classroom filter, and a division array fail with `400 binding_failed`. Use camel-case property names and ordinal case-sensitive JSON property matching, disallow unmapped members and duplicate properties using .NET 10 serializer options. Bind the filter as a raw query-value array so absent, single, and repeated values can be checked before dispatch. An empty filter value also fails with `400 binding_failed`. Malformed route UUIDs fail route matching with `404 route_not_found`. A route UUID that identifies no record, including the nil UUID, yields `404 resource_not_found` for detail, valid PUT, and DELETE. Authorization precedes endpoint binding and resource lookup.

| Status | Problem `code` | Case |
|---|---|---|
| 400 | `validation_failed` | Missing/null/blank required text, missing/null date, reversed end date, missing/null/nil or unknown classroom year or division, or nil classroom filter. Include field-specific `errors` using JSON field names. |
| 401 | `unauthenticated` | Missing or invalid bearer token. Preserve the `WWW-Authenticate` challenge. |
| 403 | `forbidden` | Valid token without both required grants. |
| 404 | `resource_not_found` | Resource ID does not resolve. |
| 404 | `route_not_found` | Route does not match. |
| 409 | `duplicate_name` / `duplicate_class_code` | Normalized unique key conflict. |
| 409 | `overlapping_academic_year` | Another year shares any date. |
| 409 | `resource_in_use` | A year or division still has a classroom. |
| 415 | `unsupported_media_type` | Body content type cannot be read as JSON. |
| 503 | `storage_busy` | SQLite lock contention outlasts the configured timeout. The request commits no changes. |
| 500 | `server_error` | Unexpected error with generic response. |

Responses for 4xx/5xx use `application/problem+json` with `type` (`/problems/{code}`), `title`, `status` and extensions `code`, `traceId`, and where applicable `errors`. Problem bodies and request logs exclude credentials, SQL, database paths, raw payloads, and entity content. Work canceled before commit rolls back. A client disconnect after commit does not undo it. Publish route, parameter, body, success, error, and bearer metadata through the .NET OpenAPI generator. Expose the generated document in Development only.

## Authorization and deployment

Use one ASP.NET Core JWT Bearer scheme backed by HTTPS OIDC discovery. Require explicit `CatalogAuth:Authority` (canonical HTTPS issuer URL) and `CatalogAuth:Audience` (API identifier) at startup. Match issuer to the configured URL with an exact ordinal issuer validator and disable trailing-slash equivalence for the expected audience. Require HTTPS metadata, signature validation against discovered signing keys, RS256 only, an RFC 9068 access-token type (`at+jwt` or `application/at+jwt`), expiration and lifetime validation with zero clock skew, and a positive token lifetime of at most five minutes from required `iat` to `exp`. Reject future `iat` values. Accept one nonblank `sub` from the validated token as the actor. Disable inbound claim mapping and token saving. No header, environment, or sub-only fallback grants access.

One catalog authorization policy guards all 15 endpoints. It requires a valid bearer principal with both a `https://eymmanagement.example/roles` claim value of `Administrator` and a `permissions` claim value of `catalog:manage`, compared ordinally. Arrays of issuer-signed string values map to individual claims. Administrator status alone and permission alone both yield `403`. Absent issuer settings prevent API startup. Without trustworthy signing metadata or keys, token validation fails and exposes no data. Serve the API behind HTTPS and keep the configured issuer and API audience stable.

An operator can register this API with an Auth0 tenant as an OAuth resource server, select RS256 and the RFC 9068 token profile with RBAC permissions, set the access-token lifetime to 300 seconds, define `catalog:manage`, and assign permission and role via the issuer. A post-login Action copies server-managed `event.authorization.roles` into the named access-token claim for this API audience. An authorized client uses the Authorization Code flow with PKCE for a human administrator. Configure `CatalogAuth__Authority` and `CatalogAuth__Audience` with that tenant's issuer and API identifier. No client or signing secret is needed by this resource server. [Auth0 API token configuration](https://auth0.com/docs/get-started/apis/enable-role-based-access-control-for-apis) · [Auth0 role claim Action](https://support.auth0.com/center/s/article/add-roles-and-permissions-to-the-id-token-using-actions)

The external issuer owns accounts, sessions, and roles. This feature uses its time-bounded signed grant snapshot and introduces no local Identity store, permission tables, session revocation, or login endpoints. A grant removal is effective here when the previously issued token expires, within five minutes. A single policy implements the one business permission with no admin bypass. This adapts the C# template's local Identity and per-action attributes to the approved catalog scope.

## Data, architecture, and atomicity

- Use `EYMManagement.Domain`, `EYMManagement.Application`, `EYMManagement.Infrastructure`, and `EYMManagement.Api`. Domain owns entity invariants and update methods. Application owns MediatR use cases, DTOs, FluentValidation rules and ordering/predicates. Infrastructure implements EF Core persistence ports, migrations, and save-boundary auditing. API owns HTTP, JWT, transport DTOs, and `ISender` use. References are Application → Domain, Infrastructure → Application/Domain, API → Application/Infrastructure, with Infrastructure used by API's composition root.
- Store trimmed display values and persist separate binary-collated keys using `Trim().ToUpperInvariant()` for year and division names and class codes. Apply required-text checks before computing keys, and preserve supplied casing after trimming. Database unique indexes cover year name key, division name key and `(AcademicYearId, ClassCodeKey)`. Classroom names have no unique key. Store both dates as SQLite ISO date text through EF's `DateOnly` mapping and add the `EndDate >= StartDate` check constraint.
- Map nonnullable classroom foreign keys to academic year and division with database `ON DELETE RESTRICT`. Force `ForeignKeys=true` on every application connection and index `DivisionId` for referenced-row checks. Classroom name and division may change through one domain method. Academic year and class code are assigned on creation and are immutable.
- Every entity has `Status` with initial/only value `Active`, `CreatedAt`, `UpdatedAt`, `CreatedBy`, and `UpdatedBy`. Store UTC `DateTime` and the authenticated subject string internally. A scoped EF save interceptor takes one time from `TimeProvider` and the trusted actor, writes matching creation/modification audit on inserts, and preserves creation audit on updates. Status has no independent API transition. All approved deletes physically remove rows.
- Register one scoped `CatalogDbContext` per request and share it across repository and unit of work. Use no-tracking projections for reads and tracked entities for writes. Every create, update, and delete begins a provider `SqliteConnection.BeginTransaction(deferred: false)` and enlists the same EF connection before lookup or existence checks. Within the transaction the application handler checks overlap (`other.StartDate <= candidate.EndDate && candidate.StartDate <= other.EndDate`, excluding the edited ID), uniqueness and dependencies as applicable, then calls `IUnitOfWork.SaveChangesAsync(ct)` explicitly once and commits. The serialization applies across API processes opening the same local database; a waiting writer sees previously committed validations and data. Dispose/roll back on any failure. Map known duplicate index and FK-restrict failures to the matching public conflict codes when encountered; map SQLite `BUSY`/`LOCKED` to `503 storage_busy` only after its wait timeout. Use bounded `DefaultTimeout=5` seconds. There are no direct/parallel application write paths outside this unit of work. [Microsoft.Data.Sqlite transactions](https://learn.microsoft.com/dotnet/standard/data/sqlite/transactions)
- Generate an initial EF Core migration and snapshot in Infrastructure. API validates startup configuration and applies committed migrations before accepting traffic, on a persistent local database file via `ConnectionStrings:Catalog`. Deployment starts one API service on a local writable volume, runs migrations with other writers stopped, and backs up the database before future upgrades. DB access is restricted to the service and operator; catalog changes use the API. The test fixture uses the same provider, migration, and startup path with a unique temporary file.

## Business verification

| Contract | Criteria | Evidence |
|---|---|---|
| TC-01 | AC-01, AC-26 | Exercise anonymous, invalid, role-only, permission-only and authorized requests with real JWT Bearer on all resource operations. Verify denial has no disclosure or writes. |
| TC-02 | AC-02, AC-03, AC-04 | Create with Location and round trip dates, list rows, read detail, update each valid field under the same ID. |
| TC-03 | AC-05, AC-06, AC-07, AC-08 | Reject invalid and normalized duplicate names and invalid dates. Exercise both time-range write paths with overlaps including equality, shared endpoints and both containments, plus one-day and next-day successes. Verify persistence after rejected writes and exactly one successful concurrent overlapping write. |
| TC-04 | AC-09, AC-10, AC-11, AC-12, AC-20, AC-21 | Create across years, reject bad identity/name and code duplicates, return filtered/unfiltered lists and detail, and allow shared classroom names on create and rename. |
| TC-05 | AC-13, AC-18, AC-19, AC-25, AC-32 | Change name or division, reject identity fields and invalid division on both write methods, and read back the complete row after errors. |
| TC-06 | AC-14, AC-15, AC-16, AC-17 | Assert hard deletes, year FK restriction, preservation of related records and absent IDs for year/classroom detail, update and delete. |
| TC-07 | AC-22, AC-23, AC-24, AC-27, AC-28, AC-29, AC-30, AC-31, AC-33 | Verify division CRUD, normalized unique names, sharing, unchanged classroom assignment on division rename, restrict deletion, and absent ID behavior. |
| TC-08 | AC-01, AC-07, AC-15, AC-26, AC-30 | Verify fail-closed startup, schema and auditing through the actual provider. Use competing independent requests and inspect durable data for rejected overlap/dependent writes. |
