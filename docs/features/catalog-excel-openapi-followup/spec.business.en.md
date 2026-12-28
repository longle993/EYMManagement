# Business specification — Catalog Excel OpenAPI follow-up

The published OpenAPI document identifies the workbook operations available for Children, Catechists and Classrooms. Existing Children documentation remains accurate after introducing Catechist and Classroom workbook operations.

- AC-01. The Children workbook group documents its six approved paths with the existing methods, response statuses, and binary workbook media.
- AC-02. Each new workbook group documents its six approved paths and binary workbook operations. Only the Classroom workbook export documents the optional academic year UUID filter.
- AC-03. Regression execution is limited to the approved feature and predecessor filters. Keep the existing Children Excel row-limit behavior and HTTP 422 expectation.
- AC-04. A shared integration requires independent approval of both predecessor successor locks. Preserve the original approved records in history.

Approved application behavior remains governed by the existing Catechist and Classroom Excel business and technical specifications. This follow-up changes acceptance assertions and proposes scoped predecessor runner configuration.
