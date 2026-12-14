# Catalog API

Run the catalog API on .NET 10 against SQL Server LocalDB. The service stores academic years, classrooms, divisions, children, catechists, and catechist assignments, and it controls those operations with application accounts and role grants. The HTTP contract is [the catalog technical specification](../../docs/features/academic-years-classrooms/spec.technical.en.md) together with [the identity technical specification](../../docs/features/identity-role-permissions/spec.technical.en.md).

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

Set the first Administrator through deployment configuration, then start the API. `ASPNETCORE_ENVIRONMENT` selects `appsettings.Development.json` or `appsettings.Production.json`. The selected file overrides matching keys from `appsettings.json` and keeps every other base key. An environment variable or command-line value overrides the JSON files. `ConnectionStrings__Catalog` is the operator override for the catalog database. `AccessBootstrap__Username` and `AccessBootstrap__Password` are required only while the built-in Administrator role is absent. After the first successful start, remove those two values. A later start keeps the existing account, password, memberships, and grants.

```powershell
$env:AccessBootstrap__Username = 'first-administrator'
$env:AccessBootstrap__Password = 'a deployment password of at least 15 characters'
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project src/EYMManagement.Api/EYMManagement.Api.csproj --no-launch-profile
```

Both checked-in environment files point at LocalDB database `EYMManagementCatalog` with Windows integrated authentication, encryption, and `TrustServerCertificate=True` for that local connection only. To point Production at another SQL Server, change `ConnectionStrings:Catalog` in `appsettings.Production.json` or set `ConnectionStrings__Catalog` for that deployment. Do not put a password in the checked-in files. Supply credentials through the deployment configuration when the server requires them.

Startup rejects a missing, blank, malformed, or system-database connection string before it opens a connection. The connection string must name a server and a user database. On a valid database, startup applies the EF Core migrations through `20261214000000_AddIdentityRolePermissions` and requires `READ_COMMITTED_SNAPSHOT`. The access migration adds Identity, session, and permission tables. It does not copy or rewrite catalog rows. A new database starts empty and then receives the built-in Administrator, that account, and the 23 catalog grants in one transaction. Restarting or switching environments against the same database keeps committed rows. Existing SQLite files are left untouched. This release does not import SQLite data.

Back up the target database and stop old API instances before the upgrade. If this process creates the database or enables `READ_COMMITTED_SNAPSHOT`, start one instance and wait until it is listening before starting the others. After provisioning, sign in as the Administrator, read one catalog route, and confirm that a retired external token is rejected. Then remove the bootstrap credentials and start again against the same database. An application rollback keeps the new tables. Restoring the previous binary also restores its external-token contract, so that rollback needs an explicit deployment decision.

Put the deployed API behind HTTPS.

## Accounts, sessions, and catalog grants

`POST /api/access/login` is anonymous. Send `username` and `password` as JSON. A successful login returns a bearer token that expires in 900 seconds. Send it as `Authorization: Bearer <accessToken>`. The token is an opaque `eym1_` credential. The API reads that credential only from the Authorization header. Login and registration responses use `Cache-Control: no-store`. The OpenAPI document is at `/openapi/v1.json` in Development.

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

## Tests and migrations

Acceptance tests create isolated LocalDB databases named `EYMCatalogTest_` plus a GUID. They do not use the `EYMManagementCatalog` database, and they do not change `master`. The tests need the LocalDB instance above. They provision a fixture Administrator through the application and do not need an external issuer.

```powershell
dotnet tool restore
dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

`dotnet ef` uses the local tool version in `.config/dotnet-tools.json`. Design-time commands target the separate LocalDB database `EYMManagementCatalogDesign`. They do not need the application database.
