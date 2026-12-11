# Catalog API

Run the catalog API on .NET 10 against SQL Server LocalDB. The service stores academic years, classrooms, and divisions. The HTTP contract is [the catalog technical specification](../../docs/features/academic-years-classrooms/spec.technical.en.md).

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

Set the issuer and audience from your OAuth 2.0 provider, then start the API. `ASPNETCORE_ENVIRONMENT` selects `appsettings.Development.json` or `appsettings.Production.json`. The selected file overrides matching keys from `appsettings.json` and keeps every other base key. An environment variable or command-line value overrides the JSON files. `ConnectionStrings__Catalog` is the operator override for the catalog database.

```powershell
$env:CatalogAuth__Authority = 'https://your-issuer.example/'
$env:CatalogAuth__Audience = 'https://your-api.example'
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet run --project src/EYMManagement.Api/EYMManagement.Api.csproj --no-launch-profile
```

Both checked-in environment files point at LocalDB database `EYMManagementCatalog` with Windows integrated authentication, encryption, and `TrustServerCertificate=True` for that local connection only. To point Production at another SQL Server, change `ConnectionStrings:Catalog` in `appsettings.Production.json` or set `ConnectionStrings__Catalog` for that deployment. Do not put a password in the checked-in files. Supply credentials through the deployment configuration when the server requires them.

Startup rejects a missing, blank, malformed, or system-database connection string before it opens a connection. The connection string must name a server and a user database. On a valid database, startup applies the EF Core migration `20261211000000_InitialSqlServerCatalog` and requires `READ_COMMITTED_SNAPSHOT`. A new database starts empty. Restarting or switching environments against the same database keeps committed rows. Existing SQLite files are left untouched. This release does not import SQLite data.

Stop other catalog writers before a later schema upgrade, and back up a database that already contains records.

Use the URL printed by the host. The OpenAPI document is at `/openapi/v1.json` in Development. Put the deployed API behind HTTPS.

## Issuer and requests

The API requires an RS256 RFC 9068 access token for its exact issuer and audience, with a single nonblank `sub` and a positive lifetime of at most 300 seconds. Every catalog operation requires both the value `Administrator` in `https://eymmanagement.example/roles` and `catalog:manage` in `permissions`. The trusted identity provider assigns these claims. A grant removal takes effect when a previously issued token expires, within five minutes.

For Auth0, register the API as a resource server, choose RS256 and the RFC 9068 token profile with permissions, enable RBAC, and set the access-token lifetime to 300 seconds. Define `catalog:manage` and assign it to the administrator role. Use a post-login Action to populate the roles claim from server-managed `event.authorization.roles` for this API audience. An interactive client can obtain a token via Authorization Code with PKCE. The API uses public discovery and signing keys. [Auth0 API RBAC setup](https://auth0.com/docs/get-started/apis/enable-role-based-access-control-for-apis)

Send the token as `Authorization: Bearer <access-token>`. Use `/api/catalog/academic-years`, `/api/catalog/classrooms`, and `/api/catalog/divisions`. Each collection supports GET and POST. Its `/{id}` supports GET, PUT, and DELETE. Filter the classroom collection with `?academicYearId=<id>`. Create an academic year and a division before creating a classroom.

## Tests and migrations

Acceptance tests create isolated LocalDB databases named `EYMCatalogTest_` plus a GUID. They do not use the `EYMManagementCatalog` database, and they do not change `master`. The tests need the LocalDB instance above. They use ephemeral signed tokens and do not need a live issuer.

```powershell
dotnet tool restore
dotnet ef migrations has-pending-model-changes --project src/EYMManagement.Infrastructure --startup-project src/EYMManagement.Api
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts
```

`dotnet ef` uses the local tool version in `.config/dotnet-tools.json`. Design-time commands target the separate LocalDB database `EYMManagementCatalogDesign`. They do not need the application database.
