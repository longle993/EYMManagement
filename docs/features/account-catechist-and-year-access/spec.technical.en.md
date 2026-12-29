# Account–catechist links and academic-year access

[Approved business requirements](spec.business.en.md) · [Standard implementation plan](plan.en.md)

## Request flow

1. In Accounts, the operator selects a user and a catechist. The access service submits the two IDs and refreshes the affected account list. The API already owns the one-to-one constraint, audit, active-account check and Administrator authorization.
2. A classroom caller requests a page or workbook with an optional year. After checking the operation grant, the server resolves the permitted year for this read. It passes the result to the existing query or export projection before counting or writing rows.
3. A caller with assignment view alone opens Assignments. The server can supply the permitted collection without a year ID. The browser enriches rows only from catalogs the caller can view.

## Account links

| Contract | Criteria | Behavior and verification |
|---|---|---|
| TC-01 | AC-01, AC-02 | Keep the Administrator route, user search, pagination and role actions. Preserve nullable `catechistId` in the access schema and account model. A null value means unlinked. A missing or malformed field is unverified and disables link changes for that row until a valid reload. Test linked, unlinked and legacy responses. |
| TC-02 | AC-01, AC-02, AC-04 | With `CATECHIST:VIEW`, use generated paged catechist search, distinguish duplicate names by ID and resolve linked names for the visible page through authorized, deduplicated lookups. Fall back to the linked ID on lookup failure. Accept a known UUID independently of directory access. With no directory grant, perform zero directory calls and clear previously resolved names. Test both permission states and a result beyond page one. |
| TC-03 | AC-01–AC-04 | Add typed assign and unlink operations to the access service and transport. Use the generated PUT and DELETE for `/api/access/users/{userId}/catechists/{catechistId}` through the existing authenticated session. Confirm unlink against the exact displayed pair. Cancel sends no request. Disable double submit and keep replacement as two explicit actions. On 204 refresh account queries across pages, preserving search. A successful save with a failed reload reports pending verification. Reconcile timeouts before retry. Test stale unlink, same-pair retry and cancellation. |
| TC-04 | AC-02–AC-04 | Allow-list `account_catechist_link_conflict` and `account_inactive` in the HTTP boundary. Distinguish these 409 outcomes from duplicate usernames. On conflict or missing records, reload the affected state and retain the server's decision. Use existing session handling on 401 and remove unauthorized actions on 403. Never reveal the other account in a conflict. Verify with competing administrators. |

Use existing form and confirmation dialogs, React Hook Form and Zod. Restore focus after closing. Keep the saved row visible during submission and announce outcomes in Vietnamese. Access owns the operation. Catalog lookup results enter the dialog as feature models through a public lookup API, with no generated DTOs in components.

## Server read policy

**TC-05 · AC-05–AC-10.** Application owns a scoped `IYearReadScope.ResolveAsync(ct)` returning `AllYears` or `CurrentOnly(yearId)`. The resolver uses `ICurrentActor` and one policy query over `AccessPolicyReader.EffectiveGrantPairs` for any active `ACADEMIC_YEAR` CREATE, UPDATE or DELETE grant. Evaluate all effective memberships. A role name or administrator flag has no bearing on this decision. Keep the existing per-operation authorization and sort checks ahead of the data read.

For a restricted request, select the single `IsCurrent` ID from the database. Use that decision throughout one read, including count and rows. Resolve again on each new request. A missing designation returns 404 `current_academic_year_not_selected` before returning scoped data or opening a workbook. Infrastructure failures follow the existing safe error mapping. A failed lookup can never produce `AllYears`. An unrestricted read may proceed without a designation. The dedicated current lookup keeps its own year-view requirement and missing-selection behavior.

**TC-06 · AC-05–AC-09, AC-11.** Apply the following contracts to validated requests. Each historical target gets the existing unknown-target behavior for that operation, including an empty result where a filter ordinarily matches nothing. Test the historical and unknown cases as a pair.

| Read | Current-only behavior | Unrestricted behavior |
|---|---|---|
| Academic-year list, page, detail | Predicate on current ID before count and projection. Other detail IDs return 404 `resource_not_found`. | Existing full catalog and detail access under year view. |
| Classroom list, page and detail | Omitted year means current. A different year filter yields zero rows and zero total. Detail matches both classroom and permitted year or returns 404. Apply the same rule to the ordinary and specialized search, sort and division paging paths. | Existing optional filter, including all years when omitted. |
| Classroom workbook | Require `CLASS:EXPORT`. Resolve before file staging in `CatalogWorkbookExportEndpoints`, which bypasses MediatR. Pass a permitted year or an explicitly empty row source to the writer. A mismatched filter produces the same empty workbook as an unknown year. | Preserve existing requests and template selection. |
| Assignment list and page under a year GUID | Reject a different year as 404 `resource_not_found` before querying assignments. Filter through the classroom's year ahead of secondary filters, sorting and totals. | Keep the route's year existence check and scoped queries. |

Represent the effective optional filter as all, one concrete year, or empty. Reserve a null repository year filter for the authorized all-years case. For empty results, preserve pagination validation and response shape. Never substitute an unscoped read. Preserve malformed or repeated filter rejection. Keep commands, imports, deletion constraints, global catalogs, workbook templates, date-based schedules and monthly attendance outside this policy.

**TC-07 · AC-05–AC-10.** Add one collection read, `GET /api/catalog/catechist-assignments`, tagged with the existing assignment group. Require `CATECHIST_ASSIGNMENT:VIEW`. Return the existing `CatechistAssignmentDto[]` with optional single UUID filters `classroomId` and `catechistId`. The server chooses the current year for restricted users and all permitted years for managers. Reuse the list predicate and stable ordering with the classroom and catechist IDs as tie-breakers. Explicit year requests continue through the GUID routes. The new read avoids a prerequisite year lookup, preserves the existing all-years UI and requires no extra metadata grants. Document 400, 401, 403, 404 and 503 outcomes following existing API conventions. Update missing-year responses on affected reads. Regenerate the web contract from Development.

## Web data flow

**TC-08 · AC-05–AC-10.** Derive the UI policy from the current session's effective grants. Show a year filter only with both year view and at least one year write grant. For restricted users remove the year from the effective query before its first request, replace stale URL state, and omit the optional year on reads and exports. Clear dependent selections outside scope and reset paging on scope changes. Preserve valid search, sort and other filters. Show a read-only current label only with year view. Without that grant, skip catalog requests and use the independently authorized classroom or assignment reads. Preserve permitted explicit choices and the all-years option for managers. Retain the server's explicit-ID contract for managers without year view, without exposing a catalog picker.

**TC-09 · AC-05–AC-11.** Use live feature services behind the existing pages. Keep demo fixtures isolated from production. Reuse the generated client, shared transport, session cancellation and feature-level validation.

- Academic Years consumes the authorized year list including `isCurrent`. Keep existing search, sort and paging over the returned set. Preserve the designation on ordinary edits by omitting the optional field. Read the designated year from the server. Existing designation rules remain authoritative.
- Classrooms uses the same effective filter for paging and export. Scope the year choices for forms. Where only the designated year is available, bind it as read-only context. A missing required lookup disables the dependent form action without blocking separately permitted reads.
- Assignments uses TC-07 for implicit scope and the existing collection for an explicit year. Join by IDs using only permitted lookups. Show IDs already in the assignment response when labels are unavailable. Apply text search and stable sort over the authorized set before local paging, preserving the existing UI semantics. Never filter a single server page as if it were the full set. Use the year, classroom and catechist IDs for row identity and deletion.
- Dashboard uses the authorized classroom total. Divisions and Academic Years group permitted classroom rows by real division and year IDs. Require `CLASS:VIEW` for every count and count-based sort. Distinguish zero from unavailable. Keep global division rows visible when classroom counts are unavailable. Preserve unrelated dashboard widgets.
- Where a workspace currently uses a demo store for both list and mutations, connect its existing actions to the corresponding generated operations so a save and a refresh use the same records. This covers years, divisions and assignments. Preserve existing command grants, import behavior and server validation. New business actions are limited to link and unlink.

**TC-10 · AC-05, AC-07, AC-09, AC-10.** Partition TanStack Query entries by login generation, effective read permissions, scope and normalized parameters. On re-entry or refresh require fresh scoped data before displaying previous rows, names or totals. On access changes cancel stale requests, remove obsolete results, close invalid dialogs and discard late responses and downloads. Invalidate dependent lists, options and aggregates after relevant writes, including classroom imports. When the server changes the designation between related reads, discard mismatched labels and reload the affected scope. Show a distinct missing-year message or retryable unavailable state. No sample or historical fallback is allowed.

### Correlating independent reads

**TC-10 verification detail.** On successful year lists, classroom lists, assignment lists (including their pages) and classroom workbook downloads, attach `EYM-Year-Scope` and `Cache-Control: no-store`. An API endpoint filter reads the request-scoped decision already used by the handler before the result is written. Document the header in OpenAPI. The marker represents the allowed scope, separate from the requested filters. Use `all` for unrestricted access and `current-` followed by the lowercase SHA-256 hex digest of the canonical lowercase year UUID for restricted access. No raw year metadata or additional lookup permission is required. The server never accepts a marker as authority.

Capture the header through the shared transport's safe headers and `onResponseMeta`. Pair the marker with its result inside the feature service. Use the scoped year list for authorized labels. For the same session and query generation, require matching markers on all scoped inputs used together, including empty pages with positive totals. Match exports against the visible classroom scope before saving the blob. An independently authorized download with no visible list uses its own verified result. A missing, malformed or mismatched marker suppresses the affected group or download. Cancel obsolete reads, refresh access and reload the group once. If still inconsistent, show retry. Require a fresh user action for a discarded export.

Test a switch between the year list and an out-of-range classroom page, between assignment and classroom reads, and between a displayed page and a binary download. Include a caller without year view, a permission downgrade from all years, a missing header and an out-of-order response.

## Design decision

The independent comparison favored an application resolver with explicit predicates. This preserves existing queries and isolates read policy from write validation. A dedicated EF read layer would duplicate the repository paging paths. Adopt its principle of constraining the source before aggregation. The review suggested a current-only alias. A single implicit collection also supports the existing all-years choice without a request per year. The tradeoff is the size of an authorized assignment collection, so measure requests and row counts with multiple years before rollout. No schema change or data backfill is needed.
