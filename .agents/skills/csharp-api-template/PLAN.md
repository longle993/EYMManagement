# Applying `csharp-api-template`

Invoke `$csharp-api-template` with the objective, target project, and relevant endpoint or use case. In an existing repository, read `AGENTS.md`, project references, `global.json`, `.csproj` files, package configuration, migrations, DI registrations, and similar endpoints before choosing a pattern.

For EYMManagement, trace the [Catalog and Access examples](references/eymmanagement.md) before applying the generic Orders–Customers examples.

## Choose the workflow

| Request | Workflow |
| --- | --- |
| Start a solution or establish its architecture | Initialize |
| Add a use case or endpoint | Add |
| Fix a defect or change the contract, permissions, validation, or data | Modify |
| Change structure while preserving observable behavior | Refactor |
| Inspect an existing design or implementation | Review |

For mixed requests, identify the behavior changes and the structural changes. Check the contract for route, method, parameter sources and names, status, JSON, headers, OpenAPI, authorization, data scope, writes, and repeated requests.

## Initialize

1. Determine the framework, packages, and provider from the target repository. Create the solution and the four projects `Domain`, `Application`, `Infrastructure`, and `API`. Set project references as shown in the [skill overview](SKILL.md).
2. Place modules, Contracts, ports, validators, and the MediatR pipeline in Application. Place invariants, entities, and statuses in Domain. Provide interfaces for UTC time and trusted actor identity.
3. Configure the provider, scoped `DbContext`, repositories, unit of work, Identity, sessions, permissions, audit fields, and migrations in Infrastructure. Seed function codes, action codes, and roles according to project policy.
4. Use `Program.cs` in API to configure DI, Serilog, exception middleware, ProblemDetails, authentication, and authorization. Map Minimal API endpoint groups and OpenAPI metadata.
5. Apply migrations to a development or test database. Exercise a vertical slice through all four layers. Check a valid request, a validation failure, an authorization denial, and a record read back from the database.

## Add or modify

1. State the desired behavior and the contract to preserve. Check for duplicate routes and methods, identify callers, and determine applicable function and resource permissions.
2. Write a behavior check before making changes. For defects, reproduce the issue and identify the layer responsible before choosing a fix.
3. Follow the [API](references/api.md), [Application](references/application.md), [Domain](references/domain.md), and [Infrastructure](references/infrastructure.md) references. Reuse existing policies, permission codes, module contracts, and interfaces that meet the requirements.
4. Rerun the check through the normal entry point and read back data after any write. Check expected errors, UTC timestamps and actors, status, schema, and migrations where applicable.

## Refactor

1. Record a baseline for the current contract, including binding and validation, error responses, authorization, timestamps, writes, and repeated requests.
2. Find references from callers, DI, and serialization. Run the appropriate build or tests to establish the baseline.
3. Make small structural changes. When relocating exception mapping, compare each case's status, error code, headers, and JSON. When moving endpoints, preserve binding attributes and metadata used by callers. Use the modification workflow for intentional contract changes.
4. Rerun the checks from step 2. For schema or query changes, also check the provider and existing data.

## Review and handoff

Trace the request from HTTP through Application, Domain, and Infrastructure to the response. Check dependency directions, communication through Contracts, ownership of predicates and saves, status and audit rules, action and resource permissions, and error status and body. Report verification results and any gaps.

Use available skills for the task. `using-superpowers` selects a workflow, `test-driven-development` supports behavior changes, `csharp-refactoring` supports refactoring, and `verification-before-completion` supports handoff. When writing, editing, or running .NET tests, read the testing skill appropriate to the repository's test platform.
