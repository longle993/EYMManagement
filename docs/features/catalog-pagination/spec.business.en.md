# Catalog list pagination

## Outcome and scope

Catalog users can browse bounded pages of academic years, divisions, classrooms, children, catechists, and catechist assignments for an academic year. Each collection exposes a companion `GET` route at its existing collection path plus `/paged`. Existing collection URLs continue to return their current JSON arrays. Other API areas, catalog writes, and detail reads are outside this feature.

## Rules

- The optional `page` and `pageSize` query parameters default to 1 and 25 respectively. `page` is a positive integer and `pageSize` is an integer from 1 through 100. The server returns HTTP 400 for malformed or out-of-range input, including a requested offset exceeding 2,147,483,647 rows.
- A successful response contains `items`, `page`, `pageSize`, and `totalCount`. The count covers all rows matching the request's existing collection filters. An empty result or a page beyond the last row returns HTTP 200 with an empty `items` array and the applicable count.
- The paged route uses the same collection filters, row fields, sort order, and access permissions as its existing counterpart. Ordering stays stable for the same data, including rows tied on the primary sort key. Existing invalid-filter and missing-academic-year outcomes carry over.

## Acceptance criteria

| ID | Observable result |
|---|---|
| AC-01 | Each of the six companion routes returns the requested page and metadata. Omitted inputs use their documented defaults. The existing collection APIs continue to return arrays. |
| AC-02 | Consecutive pages over unchanged data follow the existing sort order without duplicate or missing rows, including rows with tied sort keys. A partial last page, an empty collection, and a request past the last page return the correct items and count. |
| AC-03 | Classroom and catechist-assignment filters constrain both the returned items and the count before paging. Existing invalid-filter and missing-academic-year outcomes still apply. |
| AC-04 | Non-integer inputs, a page below 1, a page size outside 1 through 100, and an offset above the supported limit return HTTP 400. |
| AC-05 | Each paged route requires the same view permission as its existing collection route. The paged routes and response shape are discoverable in OpenAPI. |
