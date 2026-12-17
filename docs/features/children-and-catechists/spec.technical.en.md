# Technical spec — Children and catechists

[Approved business spec](spec.business.en.md) · [Implementation plan](plan.en.md)

## Usage and HTTP contracts

Administrators use the existing catalog workflow. For example, `POST /api/catalog/children` can accept `{"surnameAndMiddleName":"Nguyễn Thị","givenName":"An","dateOfBirth":"2016-05-12","parentPhone":"090 123 4567"}`. The returned `Location` is the Child detail URL. To staff a classroom, `POST /api/catalog/academic-years/{academicYearId}/catechist-assignments` sends `{"classroomId":"<classroom UUID>","catechistId":"<catechist UUID>"}`. List the assignments with `GET` on that collection, optionally adding `?classroomId=<classroom UUID>&catechistId=<catechist UUID>`. Remove a pairing with `DELETE` on the collection path followed by `/{classroomId}/{catechistId}`.

Paths below are relative to `/api/catalog`. All path UUIDs use the `:guid` route constraint. People use generated nonempty UUIDs. The classroom UUID identifies a particular classroom in its own academic year. A class code does not identify an assignment.

| Method | Route | Request | Success |
| --- | --- | --- | --- |
| GET | `/{people}` | Collection of `children` or `catechists` | `200` JSON array, including `[]` |
| GET | `/{people}/{id:guid}` | Person UUID | `200` person JSON |
| POST | `/{people}` | Person JSON | `201` person JSON and `Location: /api/catalog/{people}/{id}` |
| PUT | `/{people}/{id:guid}` | Person UUID and replacement person JSON | `200` updated person JSON |
| DELETE | `/{people}/{id:guid}` | Person UUID | `204` empty body |
| GET | `/academic-years/{academicYearId:guid}/catechist-assignments` | Year UUID and optional `classroomId`, `catechistId` query parameters | `200` array of assignment JSON, including `[]` |
| POST | `/academic-years/{academicYearId:guid}/catechist-assignments` | Year UUID and JSON `classroomId`, `catechistId` | `204` empty body |
| DELETE | `/academic-years/{academicYearId:guid}/catechist-assignments/{classroomId:guid}/{catechistId:guid}` | Year, classroom and catechist UUIDs | `204` empty body |

| Resource | Required request fields | Optional request fields | Response fields |
| --- | --- | --- | --- |
| Child | `surnameAndMiddleName`, `givenName`, `dateOfBirth` | `saintName`, `parentPhone` | `id`, `saintName`, `surnameAndMiddleName`, `givenName`, `dateOfBirth`, `parentPhone` |
| Catechist | `surnameAndMiddleName`, `givenName`, `dateOfBirth` | `saintName` | `id`, `saintName`, `surnameAndMiddleName`, `givenName`, `dateOfBirth` |
| Assignment | `classroomId`, `catechistId` on POST | — | `academicYearId`, `classroomId`, `catechistId` |

- Both person POST and PUT use the same fields. PUT replaces the mutable values and preserves the ID and any assignments. Omitted, `null`, empty, or whitespace-only optional values become `null`, including when clearing a field on PUT. Responses include those fields with JSON `null` when absent. Catechist JSON has no `parentPhone` field. Names are strings trimmed at both ends and preserve internal spacing, case, spelling, and accents. The combined name can be a surname alone. Lists sort by `givenName` then `surnameAndMiddleName` under the catalog database collation, then by the canonical UUID string. Duplicate person details are valid.
- Bind `dateOfBirth` as nullable `DateOnly` so omission and explicit `null` yield field validation. The wire format is a JSON string `yyyy-MM-dd`, and SQL Server stores a `date`. Invalid or noncanonical date strings and other JSON types fail binding. In both create and update validation, convert the existing injectable `TimeProvider.GetUtcNow()` to the `Asia/Ho_Chi_Minh` time zone using `TimeZoneInfo` and take its local `DateOnly`. Use this explicit business time zone on every host. Accept today and earlier dates and reject future dates, independently of academic years.
- Bind `parentPhone` as a string. After trimming, accept 7–15 ASCII digits with an optional `+` at the start. A `+` is followed by a digit `1` through `9`. A single ASCII space, hyphen, or dot may separate groups. Allow one balanced pair of parentheses around a nonempty digit group, including a local area code at the start. Parenthesized groups may touch an adjacent digit group. Leading and trailing separators, repeated separators, any other character, and unbalanced or multiple pairs fail validation. Store the trimmed string as entered, including separators, local leading zeroes, and `+`. This format check applies to phone notation and requires no region or carrier lookup.
- Bind JSON with the host's camel-case case-sensitive names, rejection of unknown or duplicate properties, and required object body. UUIDs in JSON are strings. Missing or `null` required fields and `Guid.Empty` body identifiers fail field validation. Malformed UUIDs and unsupported JSON value types fail binding. Malformed route UUIDs miss the route. A well-formed person route UUID absent from storage, including `Guid.Empty`, reports a missing resource. For matching PUT routes, binding and field validation precede the resource lookup.
- List accepts each optional filter at most once. Missing filter keys are unrestricted and supplied values are single nonempty UUIDs. Reject blank, malformed, or repeated values as binding failures, and nil UUIDs as field validation. A missing year, including a nil year route UUID, yields `404 resource_not_found`. For an existing year, the list intersects the year and all supplied filters. An unknown classroom or catechist filter, or an existing classroom filter from another year, yields `200 []` because no assignment can match that selection in the requested year. Order by the classroom's normalized class-code key, then canonical classroom UUID and catechist UUID. Return identities only, allowing clients to load catalog details through existing detail endpoints.
- On POST, validate request fields first. Under the writer transaction check the route year, then resolve the classroom and check its year, then check the catechist and pair. A missing year yields `404 resource_not_found`, missing classroom or catechist body references yield `400 validation_failed` keyed to that field, a different classroom year yields `400 validation_failed` on `classroomId`, and a repeated pair yields `409 duplicate_assignment`. A syntactically valid nil route year behaves as missing. Any existing past, current, or future year can be used.
- On assignment DELETE, check the route year and classroom under the writer transaction. An existing classroom from a different year yields `400 validation_failed` on `classroomId`. A missing year, classroom, or pair yields `404 resource_not_found`, including nil route UUIDs with no matching resource. A repeat DELETE reports missing. On success only the identified pairing is physically removed.
- Child DELETE physically removes the row. Catechist and Classroom DELETE resolve the requested record and check for any referencing assignment before removing it. An assigned record yields `409 resource_in_use`, including for assignments in any historical or future year. The rejected request leaves the record and every assignment intact. Removing the last assignment permits the existing deletion operation. Academic-year deletion keeps its existing classroom restriction.

## Authorization, errors, and OpenAPI

Map all new operations inside the protected catalog group. The existing `ManageCatalog` policy requires a valid JWT with both the exact `Administrator` role and `catalog:manage` permission. It runs before binding or querying a matched endpoint. An absent or invalid token yields `401` with the bearer challenge. A valid token missing either grant yields `403`. Denials return no records and perform no writes.

Use the catalog `application/problem+json` envelope with `type` (`/problems/{code}`), `title`, `status`, `code`, `traceId`, and `errors` for field-validation failures. Use stable messages with field names only. Structured request logs retain method, static route template, response status, elapsed time, and trace ID. Use a fixed `unmatched` value when a route template is unavailable. Errors and logs omit raw paths, route IDs, query strings, payloads, tokens, actor identifiers, person data, SQL, and backend exception text.

| Status | Code | Applicable case |
| --- | --- | --- |
| 400 | `binding_failed` | Missing/malformed JSON object, bad property or type, invalid civil date text, blank/malformed/repeated assignment filter |
| 400 | `validation_failed` | Missing required fields, nil filter or body ID, future birth date, malformed phone notation, missing assignment body reference, classroom outside the selected year on an assignment write |
| 401 | `unauthenticated` | Missing/invalid bearer for a matched protected route |
| 403 | `forbidden` | Valid bearer without both required grants |
| 404 | `route_not_found` | Malformed route UUID or unmatched route |
| 404 | `resource_not_found` | Well-formed route resource or selected pair does not exist |
| 409 | `duplicate_assignment` | Pair already exists |
| 409 | `resource_in_use` | Classroom or Catechist has an assignment, or an existing year/division has a classroom |
| 415 | `unsupported_media_type` | Body media type cannot be read as JSON |
| 503 | `storage_busy` | Existing SQL Server writer/lock timeout or deadlock mapping |
| 500 | `server_error` | Unexpected failure |

The Development OpenAPI document publishes the exact paths, methods, UUID sources and query cardinality, person and assignment schemas, body-field requiredness, the date format, person POST `Location`, success metadata, problem media types and statuses, and inherited Bearer security. Keep the document Development-only. Add `409` to Classroom DELETE with the same problem envelope. A `204` has no response schema. Common error metadata is `401`, `403`, `500`, and `503` for every new operation. Add `404` to detail, PUT, DELETE, and assignment list/POST. Add `400` to people POST/PUT and assignment GET/POST/DELETE. Add `415` to JSON-body operations. Add `409` to assignment POST and Catechist/Classroom DELETE. Child and Catechist POST/PUT have no person-data duplicate conflict.

## Data and transaction contracts

- Add Domain `Child`, `Catechist`, and `CatechistAssignment` entities that inherit `CatalogEntity`. Map `Children`, `Catechists`, and `CatechistAssignments` in `CatalogModel`. Use generated GUID primary keys on the person tables, `nvarchar(max)` display fields, and nonnullable `date` birth dates. Keep `Status = Active` and the four existing audit columns on all three tables. The existing save interceptor gets UTC time and actor from `TimeProvider` and the validated `sub`, preserves creation audit on update, and leaves audit values internal to the API.
- Store assignment identity as immutable `(ClassroomId, CatechistId)` with primary key `PK_CatechistAssignments` and a reverse index `IX_CatechistAssignments_CatechistId`. Map required FKs `FK_CatechistAssignments_Classrooms_ClassroomId` and `FK_CatechistAssignments_Catechists_CatechistId` with SQL Server `NO ACTION` on delete. `ClassroomId` leads the key for classroom restriction and the reverse index supports catechist restriction. Use a one-way required `Classroom` navigation and project/filter `Classroom.AcademicYearId` in SQL. The classroom's existing immutable year and restrictive year FK supply the assignment year. The assignment table has no writable year column.
- Every new write and the protected Classroom delete use one scoped `IUnitOfWork`. `SqlServerUnitOfWork.BeginWriteAsync` opens a `ReadCommitted` transaction and takes an Exclusive, transaction-owned SQL Server application lock via `sys.sp_getapplock` on `EYMManagement.Catalog.Write` in the catalog database. Acquire it before any database lookup that governs the write. Use the same scoped context for eligibility, lookup, pair probe, and mutation. Call `SaveChangesAsync` once, commit once and dispose the transaction on failure. An assignment-first concurrent race yields one committed pairing and `409` for the delete. A delete-first race yields a committed delete and the matching missing body-reference `400` for assignment. With both requests inside lock budgets, simultaneous duplicate adds yield exactly one `204` and one `409`. The bounded five-second writer gate and session lock timeout preserve existing `503 storage_busy` behavior. Cancellation before commit leaves no change.
- Database constraints also guard writes outside the application gate. Recognize SQL Server `2627` only for the named pair key with a failed added `CatechistAssignment` and map it to `409 duplicate_assignment`. Recognize `547` for the named assignment FK and a matching deleted Catechist/Classroom and map to `409 resource_in_use`. A matched assignment insert FK violation maps to `400 validation_failed` for the referenced body field. Keep the preexisting year/division mappings. If EF reports a disappeared tracked row on a person update/delete, protected classroom delete, or assignment delete, map the matching `DbUpdateConcurrencyException` to `404 resource_not_found`. Unrelated persistence errors retain generic `500` handling.
- Apply one additive, transactional `AddChildrenAndCatechists` migration via existing startup `Database.MigrateAsync` and update the EF migration model snapshot. Keep the initial migration, prior tables, trigger definitions, and `READ_COMMITTED_SNAPSHOT` startup check. Existing catalog rows require no backfill. Verify a fresh fixture and an upgrade from the initial schema against SQL Server, and verify readback from a second host after committed feature writes.

## Architecture decisions

The API request shape maps to MediatR commands and queries using the registered scoped endpoint handlers. Person CRUD and staffing remain separate use cases. FluentValidation and the existing catalog validation pipeline own transport-facing validation. Domain constructors and updates own value normalization and entity changes. Application passes predicates and projections to the existing repository and explicitly saves with the existing unit of work. Infrastructure owns EF mapping and constraints. Public contracts stay independent of EF and database error details.

Two independent sketches considered deriving the year through Classroom and storing it with a composite classroom/year foreign key. Use the derived-year design. An immutable classroom already owns the authoritative year, and the assignment can use a single joined query for year scoping. The explicit-year alternative supports direct year indexing and a composite FK protects its duplicated year, at the cost of a new Classroom alternate key and repeated year data. Adopt the explicit-year sketch's year-scoped HTTP collection and restrictive, named database backstops. The pair DELETE reuses the classroom and catechist UUIDs, and assignment POST returns `204` for the separate staffing workflow.

## Business verification

| ID | Business criteria | Observable contract and verification |
| --- | --- | --- |
| TC-01 | AC-01 | Exercise invalid, missing, role-only, and permission-only bearer requests on each operation. Verify matching-route authorization precedes bind and that authorized follow-up reads show no changes. |
| TC-02 | AC-02, AC-03, AC-04 | Round trip both DTO shapes through create, Location, detail, list, and update. Check the corrected row's original ID and retained catechist pairing. |
| TC-03 | AC-05, AC-06 | Exercise required-field and format validation, today and tomorrow on both sides of Vietnam midnight using a frozen clock, accents and trimming, optional clears, and distinct repeated details. Read back unchanged state after rejected writes. |
| TC-04 | AC-07, AC-08 | Assert missing detail, valid PUT, and DELETE return `404`. Verify `204` deletes remove the database row and suppress its read/list presence. |
| TC-05 | AC-09, AC-10, AC-11, AC-15 | Add pairings in multiple classrooms and years, including past/future and reused class codes. Assert rejected duplicate, missing and wrong-year selections preserve existing rows. Validate one unique concurrent winner. |
| TC-06 | AC-12, AC-13 | Filter a mixed roster by year, classroom, catechist, and intersections, exercise empty results and selection errors, then remove one pair and check both parents and other pairs survive. |
| TC-07 | AC-14 | Verify protected deletes with historical/future assignments, the ability to delete after removal, raw restrictive FKs, and both valid end states of the delete/assign race. |
| TC-08 | AC-01–AC-15 | Inspect safe problem/log output, OpenAPI and persistence metadata. Apply and inspect the migration on fresh and baseline SQL Server databases and verify persisted feature records after restart. |
