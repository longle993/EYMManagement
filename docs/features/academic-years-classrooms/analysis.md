# Analysis — Academic years, classrooms, and divisions

## Scope and discovery

The approved business spec is the source for AC-01–AC-33. The technical spec defines TC-01–TC-08 and the implementation plan defines P1–P4. Direct workspace inspection found workflow files and feature records with no pre-existing .NET solution, source, migrations, callers, application tests, or Graphify graph. The initial application paths and dependency boundaries are therefore defined in the plan. No legacy data or API contract needs migration.

## Alignment

| Criteria | Technical coverage | Delivery and evidence |
| --- | --- | --- |
| AC-01, AC-26 | TC-01, TC-08 | One catalog policy across all 15 operations. Exercise real JWT validation, each missing grant, combined grants, fail-closed startup and no unauthorized data access or mutation. |
| AC-02–AC-08 | TC-02, TC-03, TC-08 | Verify actual write and reads, normalized unique names, inclusive calendar ranges on create and update, full containment in either direction, and serial handling of overlapping concurrent writes. |
| AC-09–AC-13, AC-18–AC-21, AC-23–AC-25, AC-32 | TC-04, TC-05, TC-07 | Verify classroom CRUD while preserving year and code, year-filtered reads across divisions, shared names, normalized code, required existing year and division, and valid reassignment. |
| AC-14–AC-17, AC-30, AC-31, AC-33 | TC-06, TC-07, TC-08 | Verify hard deletes, explicit conflicts with preserved children, absent resource responses, and races between child creation and parent deletion. |
| AC-22, AC-27–AC-29 | TC-07 | Verify generated IDs, list/detail, rename with unchanged associations, and duplicate/blank name rejection. |

## Constraints and decisions

- Role and permission are separate signed grants from a configured issuer. Tests use the production JWT Bearer handler with fixture OIDC metadata and keys. The approved technical plan specifies the external issuer's snapshot lifetime. No test credential or sign-in route is part of the running API.
- SQLite uses unique indexes and restrictive foreign keys. The application takes an immediate write transaction before reading business state so a later writer observes the committed state of the previous writer. The file-backed fixture exercises the actual provider and migrations.
- Test and business documents use English authority. Before implementation, QA verifies test discovery and the red assertions, the lock is recorded, and a local Git baseline is created for the Converge diff.
- Creating and running the project remains subject to restore, build and review evidence. There are no uncovered business criteria or unresolved business decisions in the specifications.
