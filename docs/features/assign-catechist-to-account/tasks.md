# Implementation tasks — Assign a catechist to an account

Base `a6de67cedb2175291df9cd06d2c9d40e0928b12f`. Use GPT-6.2 Sol Medium.

| Unit | Dependency | Paths and outcome | Observable check |
| --- | --- | --- | --- |
| U1. Freeze and exercise the new contract | Approved Plan and independent Checklist | Configure the feature command and paths in `workflow.project.json`. Author `AccountCatechistLinkTests.cs` and `AccountCatechistLinkPersistenceTests.cs` under the approved feature namespace. Route the three candidate compatibility edits to their existing QA owners. | AC-01–AC-15 and TC-01–TC-06 mapped to meaningful feature outcomes. Execute the single frozen command for red evidence. Record the independent QA decision and validate its lock. |
| U2. Add association persistence and upgrade | Approved Test Lock | Apply model and migration, using the authorized migration ID. Implement the association store, restrictive FK mapping, and existing audit convention in `Infrastructure/Access` and `Infrastructure/Persistence`. Keep rollback atomic. | TC-02, TC-03, TC-05, TC-06. Validate generation and SQL constraints, then run the feature cases that can exercise the complete contract once U3 is connected. |
| U3. Connect the Access and Catalog entry points | U2 | Bind the two route operations with current administrator authorization, extend the paged projection, connect the linked-delete guard and return the approved errors. Apply only QA-approved compatibility assertion changes. | AC-01–AC-15 and TC-01–TC-06. Run the exact locked feature command against the completed integration. Record snapshot digest, result and lock integrity. |
| U4. Independent review | U3 evidence | Freeze the authorized path state, produce the Converge handoff, and have the second fresh project chat review the exact diff and evidence. | Verify the same test and snapshot evidence and all scripted closure checks. |

## Feature verification

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.AccountCatechistLinks.'
```

The new feature namespace supplies binding and authorizations, link lifecycle and readback, shared-slot and same-pair races, linked deletion, unlink audit rollback and retention, and the additive migration. Combine related assertions within those scenarios. The selected fixture is `tests/EYMManagement.Api.Tests/Acceptance/CatalogApiFactory.cs`. The historical assertion fixes are limited to the four-field allowlist, appending the exact migration ID, and retaining adjacency of the two lesson migrations while permitting newer entries.

## Focused evidence for Checklist findings
 
- **C5-01 (TC-05).** In a provider-backed feature theory, pause the actual tracked INSERT or DELETE in a DbCommandInterceptor scoped to the request. With an independent fixture SQL connection, create a competing row to exercise both named slot constraints, delete either target before INSERT to exercise both parent FKs, or add a link before Catalog DELETE to exercise the ordered in-use fallback. The HTTP assertions are account_catechist_link_conflict, resource_not_found, and resource_in_use respectively. A fixture CHECK constraint raises an unrelated 547 during INSERT and should preserve the sanitized server_error outcome. Compare the saved state with the expected winning write. Keep these in one focused theory with isolated fixture databases per scenario. The normal gated race still proves the different application path.
- **C5-02 (TC-06).** Capture the account and catechist IDs before migration. After startup, verify both new tables are empty and the preceding and Lesson Scheduling migrations are adjacent in the applied history before the new feature migration. Assign the captured pair with the HTTP endpoint and verify its persisted IDs. The latest clean-start and upgrade cases stay inside the feature filter.
 
## Authorized feature paths

The before manifest records original SHA-256 or explicit absence. Feature workflow records and any QA-owned approval or lock replacements are evidence managed separately.

```json workflow-scope
[
  "workflow.project.json",
  "src/EYMManagement.Api/Access/AccessRequests.cs",
  "src/EYMManagement.Api/Access/AccessEndpoints.cs",
  "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
  "src/EYMManagement.Application/Access/AccessContracts.cs",
  "src/EYMManagement.Application/Access/AccessUseCases.cs",
  "src/EYMManagement.Application/Catalog/Contracts/ICatechistAccountLinkReader.cs",
  "src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs",
  "src/EYMManagement.Infrastructure/Access/AccountCatechistLink.cs",
  "src/EYMManagement.Infrastructure/Access/AccountCatechistLinkStore.cs",
  "src/EYMManagement.Infrastructure/Access/AccessModel.cs",
  "src/EYMManagement.Infrastructure/Access/AccessReadStore.cs",
  "src/EYMManagement.Infrastructure/DependencyInjection.cs",
  "src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddAccountCatechistLinks.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261227000000_AddAccountCatechistLinks.Designer.cs",
  "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
  "tests/EYMManagement.Api.Tests/AccountCatechistLinks/AccountCatechistLinkTests.cs",
  "tests/EYMManagement.Api.Tests/AccountCatechistLinks/AccountCatechistLinkPersistenceTests.cs",
  "tests/EYMManagement.Api.Tests/WebAccess/AccessAdminReadTests.cs",
  "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs"
]
```
