# Technical specification — Catalog Excel OpenAPI follow-up

[Approved business specification](spec.business.en.md) · [Implementation plan](plan.en.md)

## OpenAPI acceptance contract

Read the actual Development document at `GET /openapi/v1.json` from the isolated acceptance host. Compare ordinal path sets independently for `/api/catalog/children`, `/api/catalog/catechists`, and `/api/catalog/classrooms`, with a boundary on `/import/` and `/export/` immediately after the screen. For each screen, the exact workbook path and method inventory is:

| Method | Suffix | Workbook media |
| --- | --- | --- |
| GET | `/import/templates` | — |
| GET | `/import/templates/{templateId}/blank` | XLSX 200 response |
| POST | `/import/templates/{templateId}/preview` | XLSX request |
| POST | `/import/templates/{templateId}/confirm` | XLSX request |
| GET | `/export/templates` | — |
| GET | `/export/templates/{templateId}/workbook` | XLSX 200 response |

- **TC-01 (AC-01).** Change only the path selection in the existing Children OpenAPI test. Match the Children workbook prefixes ordinally, keeping the equal six-path assertion, single HTTP operation per path, existing 200/401/403 assertions and 413/415 assertions on uploads, and existing media assertions. The test keeps its current name and remains in the Children predecessor runner.
- **TC-02 (AC-02).** Add one fact to `CatechistClassroomExcel.TemplateTransportTests`. For each new screen, require the six exact paths and one correct HTTP method on each. Assert binary XLSX input on preview and confirm, and binary XLSX output on blank and workbook, using the `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` content entry and the published string/binary schema. Check exactly one optional `academicYearId` parameter, in query, with string/UUID schema on the Classroom workbook download. An omitted OpenAPI `required` property is equivalent to false for this check. The parameter must be absent from the other workbook operations for all three screens. Preserve the existing ordinary Classroom search/paged parameter contracts.
- **TC-03 (AC-03).** Use the exact method-union follow-up filter, existing feature filter, and two approved-scope predecessor command candidates in the Plan. The default command, global input scopes and verifier are preserved. The Child export row-capacity theory installs the existing host-local `UploadClock` only within that theory and lets its workbook timer stay unexpired. Observe an armed one-shot workbook deadline within the request and verify it was disposed. Preserve both boundary inputs, successful attachment and physical row assertions, the over-limit 422 `export_capacity_exceeded` response, and cleanup and recovery behavior. Keep the separately triggered deadline tests and the production 60-second deadline. If either capacity input still fails, capture its safe problem code, elapsed time and exact run state. The over-limit failure in the earlier combined run has no captured problem code.
- **TC-04 (AC-04).** The isolated worktree remains the execution and verification boundary until independent owning QA approves both exact predecessor successors. Compare each approved decision with its actual command, selected cases, exit evidence, test-domain fingerprints and candidate state. Keep each previous approved record in history. Run the original feature filter against the follow-up integration candidate and verify or route any original-feature lock impact with its owner. Preserve the historical candidate, three Converge reports and fingerprints of the original feature in all cases.

The scope includes two OpenAPI acceptance files, the Child export row-capacity fixture in `ChildExportHttpTests.cs`, and runner configuration. Workbook endpoint code, templates, storage behavior and existing API response contracts are outside the authorized change.
