# Catalog API

Run the catalog API on .NET 10 against SQL Server. The service stores academic years, classrooms, divisions, children, catechists, and catechist assignments, and controls those operations with application accounts and role grants. The [C# project reference](../../.agents/skills/csharp-api-template/references/eymmanagement.md) maps the current implementation. See the [Catalog specification](../../docs/features/academic-years-classrooms/spec.technical.en.md) for its original CRUD contract and the [Excel specification](../../docs/features/excel-import-export/spec.technical.en.md) for the workbook contract. The [original identity specification](../../docs/features/identity-role-permissions/spec.technical.en.md) covers Access administration. The [JWT identity specification](../../docs/features/jwt-identity/spec.technical.en.md) supersedes its opaque bearer transport.

## Run locally

Install .NET SDK 10.0.405 or a newer servicing patch in the 10.0.4xx band. Use ASP.NET Core Runtime 10.0.16 or a newer .NET 10 servicing patch. SQL Server LocalDB must be the instance `(localdb)\MSSQLLocalDB`. The Windows identity that starts the process needs permission to create and migrate the catalog database.

A local SDK extracted to `.dotnet` can be selected for the current PowerShell session as follows.

```powershell
$sdk = (Resolve-Path .dotnet).Path
$env:DOTNET_ROOT = $sdk
$env:PATH = "$sdk;$env:PATH"
dotnet --version
dotnet --list-runtimes
```

Set the first Administrator and the JWT settings through deployment configuration, then start the API. `ASPNETCORE_ENVIRONMENT` selects `appsettings.Development.json` or `appsettings.Production.json`. The selected file overrides matching keys from `appsettings.json` and keeps every other base key. An environment variable or command-line value overrides the JSON files. `ConnectionStrings__Catalog` is the operator override for the catalog database. `AccessBootstrap__Username` and `AccessBootstrap__Password` are required only while the built-in Administrator role is absent. After the first successful start, remove those two values. A later start keeps the existing account, password, memberships, and grants.

Every start also requires `AccessJwt__Issuer`, `AccessJwt__Audience`, and `AccessJwt__SigningKey`. The issuer and audience must be non-blank and must not have surrounding whitespace. Comparison is exact, so a trailing slash is part of the value. The signing key is the canonical Base64 form of 32 cryptographically random bytes. Keep that key in the deployment secret store rather than the checked-in JSON files. All instances of one deployment share the issuer, audience, signing key, and catalog database. Another deployment uses its own signing key. Startup stops before database initialization when those settings are missing or invalid. The process writes a generic JWT configuration error and does not echo the supplied values.

Set `AccessJwt__Issuer`, `AccessJwt__Audience`, and `AccessJwt__SigningKey` in this shell before the commands below. Keep the signing key in the secret store. Provision a trusted local HTTPS development certificate before starting the listener.

```powershell
$env:AccessBootstrap__Username = 'first-administrator'
$env:AccessBootstrap__Password = 'a deployment password of at least 15 characters'
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ASPNETCORE_URLS = 'https://localhost:7150'
$env:AccessRenewal__PublicOrigin = $env:ASPNETCORE_URLS
$env:AccessRenewal__Epoch = '1ade61ea-4ac6-42a4-b1e6-dc51f78e9c12'
dotnet run --project src/EYMManagement.Api/EYMManagement.Api.csproj --no-launch-profile
```

Both checked-in environment files point at LocalDB database `EYMManagementCatalog` with Windows integrated authentication, encryption, and `TrustServerCertificate=True` for that local connection only. To point Production at another SQL Server, change `ConnectionStrings:Catalog` in `appsettings.Production.json` or set `ConnectionStrings__Catalog` for that deployment. Do not put a password in the checked-in files. Supply credentials through the deployment configuration when the server requires them.

Startup rejects a missing, blank, malformed, or system-database connection string before it opens a connection. The connection string must name a server and a user database. On a valid database, startup applies the EF Core migrations through `20261226000000_AddAccessSessionRenewal` and requires `READ_COMMITTED_SNAPSHOT`. The access migration adds Identity, session, and permission tables. It does not copy or rewrite catalog rows. A new database starts empty and then receives the built-in Administrator, that account, and the 23 catalog grants in one transaction. Restarting or switching environments against the same database keeps committed rows. Existing SQLite files are left untouched. This release does not import SQLite data.

Back up the target database and stop every old API instance before the upgrade. Start the new binaries with one shared issuer, audience, signing key, and catalog database. Do not let the old and new binaries serve that database at the same time. If this process creates the database or enables `READ_COMMITTED_SNAPSHOT`, start one instance and wait until it is listening before starting the others. After provisioning, sign in as the Administrator and read one catalog route. Confirm that a pre-cutover opaque credential and a retired external token are rejected. Then remove the bootstrap credentials and start again against the same database. Replacing the signing key invalidates JWTs that were already issued, so clients sign in again after that coordinated restart. Historically, rolling back the earlier opaque-token-to-JWT cutover kept the new tables and restored the opaque bearer contract, requiring an explicit deployment decision. For an immediate rollback of the current session renewal release to the previous JWT binary, follow the Deployment and rollback procedure under Browser session renewal and logout below.

Put the deployed API behind HTTPS.

## Accounts, sessions, and catalog grants

`POST /api/access/session/login` is the anonymous sign-in endpoint. It issues a compact signed JWT for an active renewable session. Send the token as `Authorization: Bearer <accessToken>` for protected API calls. The API accepts one Authorization header; the refresh cookie is for session lifecycle routes. Login and registration responses use `Cache-Control: no-store`. The Development OpenAPI document at `/openapi/v1.json` describes the current Access operations.

### Browser session renewal and logout

Sign-in, renewal, and immediate current-session logout use these POST routes with `Cache-Control: no-store`:

- `POST /api/access/session/login` accepts `username` and `password` as JSON over HTTPS with an `Origin` header that exactly matches the configured origin. It returns `tokenType`, `accessToken`, and `expiresIn` (900 seconds at initial sign-in) and sets the `__Host-EymRefresh` cookie (`Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/`, no `Domain`, expiring at the fixed seven-day session deadline).
- `POST /api/access/session/refresh` accepts one `__Host-EymRefresh` cookie over HTTPS with the exact configured `Origin` header, no request body, and no `Authorization` header. It rotates the single-use refresh credential and issues a new bearer capped at 900 seconds and the original seven-day deadline. Reusing an already consumed refresh credential while the session is active revokes the entire session family and returns `401`.
- `POST /api/access/session/logout` accepts no request body and ends the current session immediately in either cookie mode (one `__Host-EymRefresh` cookie with HTTPS and the configured `Origin` header) or bearer mode (one validated `Authorization: Bearer` token with no refresh cookie). Sending both an `Authorization` header and a refresh cookie returns `400` without mutating any session. Any supplied `Origin` header on logout must match the configured HTTPS origin. Successful cookie-mode logout returns `204` after commit and deletes `__Host-EymRefresh` with matching cookie attributes (`Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/`, no `Domain`).

Configure `AccessRenewal__PublicOrigin` (a single canonical HTTPS origin with no path, query, credentials, or fragment) and `AccessRenewal__Epoch` (a non-empty GUID) together to enable sign-in. Every instance in a deployment must share the same values. With both settings unset, the API starts, the sign-in endpoint returns HTTP 403 without issuing a credential, and bearer authentication fails. Partial or malformed `AccessRenewal` settings stop startup before database initialization without echoing the supplied values.

Deploy the reverse proxy so Web and API share that external HTTPS origin, forward API calls over HTTPS, reject credential-bearing redirects, keep browser calls same-origin without credentialed CORS, and omit `Cookie`, `Set-Cookie`, `Authorization`, and request bodies from proxy logs.

**Deployment and rollback.** Move clients from the retired sign-in endpoint to `POST /api/access/session/login` and configure both renewal settings before routing sign-in traffic to the replacement API. Deploy the replacement to all instances together. A previously issued standalone bearer receives HTTP 401. Sign in again through the current endpoint to obtain a renewable session. The retirement preserves the stored session records and requires no database schema change beyond the application's existing migrations. Rotate `AccessRenewal__Epoch` with a coordinated JWT signing key rollover so prior refresh cookies cannot restore retired sessions. Rolling back can restore acceptance of unexpired standalone credentials. Before routing traffic to a binary that predates renewal, drain Access traffic, revoke active families, and wait for renewable bearers to expire or durably mark their access sessions inactive. Retain the additive schema and stored history.

An Administrator session can register accounts, create roles, assign roles, and grant or revoke the catalog keys below. A new account has no roles. A new role has no grants. Catalog routes do not treat Administrator membership as a bypass. The account needs the exact key for that route.

| Group | View | Create | Update | Delete |
| --- | --- | --- | --- | --- |
| `/api/catalog/academic-years` | `ACADEMIC_YEAR:VIEW` | `ACADEMIC_YEAR:CREATE` | `ACADEMIC_YEAR:UPDATE` | `ACADEMIC_YEAR:DELETE` |
| `/api/catalog/classrooms` | `CLASS:VIEW` | `CLASS:CREATE` | `CLASS:UPDATE` | `CLASS:DELETE` |
| `/api/catalog/divisions` | `DIVISION:VIEW` | `DIVISION:CREATE` | `DIVISION:UPDATE` | `DIVISION:DELETE` |
| `/api/catalog/children` | `CHILD:VIEW` | `CHILD:CREATE` | `CHILD:UPDATE` | `CHILD:DELETE` |
| `/api/catalog/catechists` | `CATECHIST:VIEW` | `CATECHIST:CREATE` | `CATECHIST:UPDATE` | `CATECHIST:DELETE` |
| `/api/catalog/academic-years/{academicYearId}/catechist-assignments` | `CATECHIST_ASSIGNMENT:VIEW` | `CATECHIST_ASSIGNMENT:CREATE` |  | `CATECHIST_ASSIGNMENT:DELETE` |

Usernames use 3 to 64 characters from letters, digits, `.`, `_`, and `-`. Role names use 1 to 64 of those characters and may contain interior spaces. Passwords use 15 to 128 characters. Five wrong passwords lock the account for 15 minutes. Unknown users, wrong passwords, and locked accounts all return the same `invalid_credentials` problem.

Each collection supports GET and POST. Its `/{id}` supports GET, PUT, and DELETE, except catechist assignments. Filter the classroom collection with `?academicYearId=<id>`. Create an academic year and a division before creating a classroom. List and delete catechist assignments under an academic year.

Each of those six collection reads also has `GET <collection>/paged`. `page` and `pageSize` are optional query parameters. `page` defaults to 1 and must be a positive integer. `pageSize` defaults to 25 and must be an integer from 1 through 100. A requested offset above 2,147,483,647 rows is rejected. Malformed or out-of-range input returns HTTP 400.

A successful paged response is a JSON object with `items`, `page`, `pageSize`, and `totalCount`. `items` uses the same row fields, filters, and stable sort as the unpaged collection. `totalCount` counts every matching row before the page is taken. An empty collection, or a page past the last row, returns HTTP 200 with an empty `items` array and that count. The paged route requires the same view permission as its collection. Classroom `academicYearId` and assignment `classroomId` / `catechistId` filters keep their current meaning, including HTTP 400 for an invalid filter and HTTP 404 when the academic year is missing.

## Excel import and export

Children, Catechists, and Classrooms each have their own Import and Export grants. Assign each grant with the existing role-grant API. Startup adds missing permission definitions. It preserves existing accounts and grants, and Administrator membership does not confer any Excel grant.

| Catalog route prefix | Import grant | Export grant |
| --- | --- | --- |
| /api/catalog/children | CHILD:IMPORT | CHILD:EXPORT |
| /api/catalog/catechists | CATECHIST:IMPORT | CATECHIST:EXPORT |
| /api/catalog/classrooms | CLASS:IMPORT | CLASS:EXPORT |

Append the following paths to the selected catalog prefix.

| Method and path | Grant | Success |
| --- | --- | --- |
| GET /import/templates | Import | Template list, with the default first |
| GET /import/templates/{templateId}/blank | Import | Blank .xlsx attachment |
| POST /import/templates/{templateId}/preview | Import | Preview report |
| POST /import/templates/{templateId}/confirm | Import | Counts for created, updated, and skipped rows |
| GET /export/templates | Export | Template list, with the default first |
| GET /export/templates/{templateId}/workbook | Export | Complete selected .xlsx attachment |

| Catalog | Published Import templates | Published Export templates |
| --- | --- | --- |
| Children | basic (default), family-details | names (default), roster |
| Catechists | basic (default), roster | names (default), roster |
| Classrooms | basic (default), roster | directory (default), roster |

Deployment supplies the XML bundles. An unknown, wrong-direction, or unpublished template ID returns 404 template_not_found. For import, leave the record ID blank to create a record or supply the generated ID to match one. The Classroom import sheets use existing academic year and division IDs. A Classroom update keeps its original year and code.

The default Catechist export contains the three name fields. The roster also contains the generated ID and date of birth. The default Classroom directory shows year and division names, class code, and classroom name. Its roster includes the generated IDs. Classroom export accepts one optional academicYearId query value on the workbook route. Omitting the filter includes all years. A well-formed unknown ID produces a headings-only workbook. A malformed, empty, or repeated value returns 400 invalid_excel_request.

Preview requires `report=summary-only` or `report=detailed`. `mode` is optional and must be `non-overwrite` or `overwrite` when present. The body is the raw workbook with `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` and no content encoding. A wrong type returns `415` with the preview report. An invalid workbook returns `422` with that report. A valid preview adds `previewToken` and `expiresAtUtc` (15 minutes) and writes nothing.

Confirm sends the same bytes, the effective mode, and one `X-Import-Preview` header. A missing, expired, tampered, or mismatched preview returns `409 import_preview_required` and writes nothing. Changed or deleted rows that the preview read return `409 import_preview_stale`. A successful confirm can be retried with the same token until it expires. The retry returns the recorded counts and does not write again. If the import grant is revoked before the confirm transaction rechecks it, the response is `403 forbidden` and nothing is saved. A failure before commit rolls the batch back.

The body limit is 5 MiB, including chunked requests. Above that the response is `413 workbook_too_large`. A declared `Content-Length` over the cap is rejected before the body is read. Excel responses use `Cache-Control: no-store`. Set the reverse proxy body limit and timeout to at least 5 MiB and 60 seconds. Each process admits two workbook operations at a time and returns `503 excel_busy` when both are busy. The linked budget is 60 seconds from before the first body byte through parsing, SQL, and the response copy. Stopping the host cancels that budget. A timeout before response headers is `503 excel_busy`. After headers, a copy failure aborts the response and does not append a problem.

Import and export share one private workspace root. Set `EYM_WORKBOOK_ROOT` to an absolute directory outside the web root, the checkout, other instance roots, and the Data Protection key ring. The process creates it when missing, keeps an exclusive lock for the life of the process, and refuses the root when it cannot prove ownership or any existing path component is a reparse point. Without that variable, the process uses a stable private directory under local application data for the service account, keyed by the application directory. Concurrent instances from the same application directory must use distinct configured roots. The root allows the current account only. Quotas are 5 MiB for one import, 512 MiB for one export, 1 GiB across both, and 64 workbook files. Bytes are reserved before they are written, including ZIP finalization, and stay reserved until the file is actually deleted. A full disk or a quota failure is `503 storage_busy`, which is distinct from `503 excel_busy`. Startup rebuilds those charges from the files it finds. It does not delete an unexpected or overflowing inventory. Each maintenance pass deletes at most 16 abandoned files, using a 24-hour age for files left by a previous process, and it skips a file that a live operation still has open. A failed delete keeps the charge and retries on a later pass.

The Children import interpretation prefix is `EYM/child-import/2`. A preview token from prefix 1 is rejected and must be previewed again. Drain hosts that still issue prefix 1 before relying on confirm. Previously downloaded workbooks remain valid input after a new preview. Confirm checks expiry before it reads the workbook, and checks it again after it enters the writer gate.

Publish one template bundle and one protocol version before routing Excel traffic. Preview tokens use ASP.NET Core Data Protection, not the JWT signing key. Set `DataProtection:ApplicationName` to the same value on every instance of one deployment, and set `DataProtection:KeyPath` to a shared encrypted key directory. Keep those keys after the 15-minute preview window so a retry can still decrypt. A restored database is a new trust boundary: use a new key ring, or wait until outstanding previews expire, before serving confirm. Clocks must stay within five minutes. Receipts are kept for five minutes after expiry so a slower replica can still recognize a retry, then startup and confirm delete them.

The additive migration 20261220000000_AddCatalogExcelImportReceipts creates a receipt table for Catechist and Classroom confirmations. It preserves the Children receipt table and rowversion. Drain old instances, back up the database, and start one upgraded instance to apply migrations and reconcile the permission definitions. Check startup and the published template lists before routing traffic to the upgraded instances. Assign the new grants explicitly. Keep the same template revisions and compatible Data Protection settings across serving replicas. Older binaries cannot serve the new workbook routes or manage the new grant pairs. Leave the additive table and committed data in place on binary rollback.

Startup logs the static route template and a trace id. It does not log workbook names, cell values, catalog IDs, tokens, or SQL text.

## Catechist attendance

Staff use `/api/catalog/catechist-attendance` to record check-ins for generated lessons. Grant the needed `CATECHIST_ATTENDANCE` operations individually through Access. The available operations are `VIEW`, `CREATE`, `UPDATE`, and `DELETE`. Startup reconciles these permission definitions without granting them automatically.

Supply `checkedInAt` as Vietnam local date and time with seconds and no offset. The lesson date determines the `yyyyMM` in the record's Location and list route. A month without records can be read before its storage exists. The first valid check-in provisions its schema and table in the same transaction as the check-in.

The additive migration `20261228000000_AddCatechistAttendance` creates the central month registry and reference table. Back up and drain old writers, then apply the migration and start one upgraded instance to reconcile the permission definitions. Verify a first-month write under the actual service principal in a target-like database before enabling traffic. The principal needs database-level metadata visibility, permission to create a schema with `dbo` ownership, and permissions to create the monthly table, reference the central key and read and write the required rows. Existing deployments can grant these capabilities to the service identity through database administration. The attendance API issues no database grants.

Keep the committed attendance data and schemas during rollback. Once attendance exists, keep older writers offline because their schedule and catechist write paths predate the new protection rules. The down migration refuses to remove the central tables after a month is provisioned or a reference exists.

## Catechist QR attendance

Staff manage reusable personal QR codes under `/api/catalog/catechist-qr` and scan them into live lessons under `/api/catalog/qr-attendance`. Signed-in accounts read their own linked QR state and image under `/api/access/me/catechist-qr` without staff grants. The minimal roster at `/api/access/catechist-qr/roster` uses the `CatechistQrRoster` policy (any one of `CATECHIST_QR:VIEW`, `ISSUE`, `EXPORT`, or `REISSUE`). Assign the five grants (`CATECHIST_QR:VIEW`, `CATECHIST_QR:ISSUE`, `CATECHIST_QR:EXPORT`, `CATECHIST_QR:REISSUE`, and `QR_ATTENDANCE:SCAN`) individually through Access; startup reconciles the definitions without modifying the 23 bootstrap grants.

All QR responses set `Cache-Control: no-store`. QR JSON write bodies are bounded to 8 KiB (`413 request_too_large`). Printable PDF exports use embedded Be Vietnam Pro Regular (SIL OFL) and are capped at 8 MiB before base64 encoding (`422 export_capacity_exceeded`).

### QR key ring isolation, deployment, and rotation

QR code rendering and issuance use a dedicated ASP.NET Core Data Protection provider isolated from the default `DataProtection:*` import ring:

- `CatechistQr:KeyPath`: durable, service-private directory for QR-only Data Protection keys. Must not overlap `DataProtection:KeyPath`.
- `CatechistQr:ApplicationName`: stable application name shared across replicas (defaults to `EYMManagement.CatechistQr`).
- `CatechistQr:KeyCertificatePath` and `CatechistQr:KeyCertificatePassword`: mounted PFX certificate and secret-supplied password used with `ProtectKeysWithCertificate` before the first key is created.
- `CatechistQr:DecryptionCertificates`: optional indexed array (`Path`, `Password`) of retained decryption certificates passed to `UnprotectKeysWithAnyCertificate` during certificate rotation.
- `CatechistQr:AllowInitializeKeyRing`: set to `true` only when provisioning an empty ring for a brand-new installation; keep `false` (default) on subsequent deploys and replicas so an accidentally empty directory fails safely without creating a replacement ring.

If the QR key ring or certificate is missing, overlaps `DataProtection:KeyPath`, contains an unencrypted key file, or fails its protect/unprotect probe, issue/reissue/render endpoints return `503 qr_render_unavailable` without mutating stored codes, while digest-based `POST /api/catalog/qr-attendance/lessons/{scheduleId}/{lessonDate}/scan`, workbook imports, and unrelated routes stay operational.

The additive migration `20261229000000_AddCatechistQrCodes` creates `dbo.CatechistQrCodes` with a cascading FK to `dbo.Catechists` and a unique `binary(32)` digest index. Back up the database and QR key ring + certificate material separately. During rollback, redeploy the previous binaries and retain the additive table, QR data, and encryption material for redeploy.

## Tests and migrations

Acceptance tests create isolated LocalDB databases named `EYMCatalogTest_` plus a GUID. They do not use the `EYMManagementCatalog` database, and they do not change `master`. The tests need the LocalDB instance above. They provision a fixture Administrator through the application and do not need an external issuer.

```powershell
dotnet tool restore
dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

For pagination changes, also run `dotnet test tests/EYMManagement.Api.Pagination.Tests/EYMManagement.Api.Pagination.Tests.csproj --artifacts-path .artifacts`. This project uses the same LocalDB fixture.

`dotnet ef` uses the local tool version in `.config/dotnet-tools.json`. Design-time commands target the separate LocalDB database `EYMManagementCatalogDesign`. They do not need the application database.
