# Business spec — Frontend operations follow-up

## Outcome and scope

Staff can manage classroom enrollment, maintain a monthly catechist attendance register, edit an individual lesson's hours, and use current catalog details. Administrators can manage account recovery, account and role retirement, and role membership.

Delivery is limited to the web application using existing API contracts. It exposes 25 previously unused operations and migrates the existing primary and supporting catalog collections to paginated reads. The unpaginated children collection is excluded. QR candidates and workbook template choices retain their current behavior.

## Rules and examples

### Catalog browsing and details

- Academic Years and Divisions use paginated browsing in the service's fixed ascending name order. Catechist Assignments uses a single academic year, supports classroom and catechist filters, and follows the service's fixed classroom-code order. Remove unsupported search, filter, and sort controls and ignore their obsolete URL values. Search and filtering apply across eligible results wherever the existing service supports them.
- Assignments opens on the verified current academic year by default and removes the All Years option. Staff authorized to choose another year can select it explicitly. Staff who cannot view academic years may use the Open Catechist Assignments action from an authorized classroom to establish the permitted year. If no permitted year can be established, explain the missing access or setup. When an authorized year selector is available and no current year is set, staff may choose a permitted year explicitly.
- Catalog and administrative tables offer page navigation. Supporting selectors offer “Xem thêm” (Load more) and search where supported. The Roles workspace and the account role assignment selector both allow access to roles beyond the first 100. Previously selected, still-authorized options remain usable while other option pages load.
- Academic year, division, classroom, and child rows open details. Opening an editor for one of these records loads current information before enabling changes. The Academic Years workspace shows the current year from the current-year read even if its row is on another page, with a clear state when no current year is set.
- Classroom counts for academic years and divisions belong in their detail dialogs. The dashboard shows the total count of classrooms the viewer is allowed to see. Counts include all matching classrooms across pages and respect current-year restrictions and classroom view permission.
- In Classrooms, Children, and Catechists, confirming deletion of one selected record uses the individual delete action. Confirming two or more uses the existing bulk action and its result rules. The confirmation identifies the target or selection count. A current dependency conflict explains what prevented deletion and leaves the affected record visible.

### Child enrollment

- Classroom detail is the primary enrollment workspace. It shows that classroom's active enrollments and offers enrollment, transfer, and withdrawal to staff with the applicable grants. A child's profile shows the child's active enrollments and provides a link to the classroom when staff may view it. An accessible entry point can display authorized enrollment information even when the other parent record cannot be opened.
- The classroom fixes the academic year. A child can have one active classroom enrollment per year and separate enrollments in different years. Repeating enrollment in the same classroom leaves one record. If a child already attends Classroom A in that year, staff use an explicit transfer to move the child to Classroom B in the same year. A transfer applies to the selected source enrollment. If someone has already moved the child, show the conflict and refresh the affected views.
- Withdrawal closes the selected enrollment and preserves its history in the service. The active classroom and child lists reflect successful transfers and withdrawals. An active enrollment prevents deletion of its child or classroom.

### Monthly catechist attendance

- The monthly register opens on the current month in Vietnam and supports paging and optional catechist, schedule, and lesson-date filters. Staff can open a single check-in's detail. The register handles attendance records returned for that month, including check-ins created by QR scans. The QR scanning workspace remains separate, with its existing permission and workflow.
- For a new manual check-in, staff choose a catechist and a generated lesson on an active schedule. A classroom assignment is optional. Staff enter the actual Vietnam local time including seconds. The time must be on the lesson date and at or before the present time. Manual entries can fall outside the QR check-in window. A December lesson backfilled in January appears in December.
- Different check-in seconds for the same catechist and lesson remain distinct records. The same catechist, lesson, and second cannot be saved twice. Correction affects only the time of the selected record. Confirmed deletion permanently removes that check-in. A record with the wrong catechist or lesson can be removed and entered again under the correct selection.

### Individual lesson hours

- Staff with schedule update permission use “Sửa giờ buổi này” (Edit this lesson's hours) on the dated lesson row in schedule detail. Staff can adjust the start and end times of an eligible occurrence of an active schedule, even after an earlier occurrence has started. They see the saved hours on that date and the QR check-in window reflects the new time.
- The date and other occurrences stay fixed. End time must be later than start time on the same Vietnam date. At the time of saving, both the lesson start and the eligible QR opening must still be in the future under both the current and the proposed hours. Any existing attendance or conflicting active lesson blocks the change. Adjacent lesson times may share a boundary.
- Warn before saving a series edit that regenerates its occurrences and replaces individual time overrides. An allowed change limited to the schedule name, note, or attendance allowances preserves saved overrides.

### Account and role administration

- Administrators use “Ngừng sử dụng” (Retire) for an account or a custom role and “Gỡ vai trò” (Remove role) for a membership. Confirmation identifies the affected account, role, or membership and explains what access will be lost. Retired accounts and roles leave their active lists. A retired account can no longer sign in or use its sessions. Retirement preserves audit history and reserves the account or role name. Retiring a role or removing membership withdraws the affected grants, and grants from other active memberships still apply.
- The built-in Administrator role is protected against retirement. Account retirement and membership removal must leave at least one active Administrator. An Administrator may reset or retire their own account or remove their own membership when the service allows it. Before confirmation, warn about the effect on the current session. After success, end an invalidated session immediately or refresh permissions and remove access to no-longer-authorized screens.
- Password reset for an active account uses two matching entries and the existing password rules. Explain before confirmation that all existing sessions for that account will end. Clear both password fields after success and do not show or retain the password in success messages, URLs, logs, or browser storage. Administrators hand over the password outside the app through a private channel.

### Permissions, scope, and feedback

- Show each operation according to the user's current permissions and applicable academic-year scope. Enrollment and attendance have separate view, create, update, and delete grants. An enrollment or attendance viewer may see authorized record data even when a related name is restricted. Show “Không có quyền xem” (No permission to view) for that label with no identifier as a substitute. Disable actions that require identifying a target or choosing an unavailable option. Rules and labels for both permission families are available to administrators in role management.
- Distinguish loading, empty results, unavailable access or setup, and an unsuccessful request. A stale record, rejected write, or unconfirmed outcome gets contextual feedback. When another change may have affected the target, refresh affected views before the user acts again. Academic-year or permission changes remove data and actions that are no longer authorized.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | Primary catalogs or supporting lookups contain more than one page of authorized results | Staff browse an affected catalog or use an academic year, division, classroom, catechist, or child lookup where applicable | The initial view loads one page and later requests load only the pages staff navigate to or ask to see. Applicable search, filters, and sorting operate across the full authorized collection through the paginated read. Unsupported controls and obsolete URL values have no effect, and the view does not gather all pages eagerly or simulate collection search or sorting on the current page. |
| AC-02 | An assignment viewer can resolve the current year or use an authorized classroom context | They open Assignments, choose another permitted year if eligible, or filter by classroom or catechist | The list pages one verified year in the supported order. When no permitted year can be established, the screen gives guidance without displaying assignment data from an unverified year. |
| AC-03 | More than 100 active roles are available to an Administrator | They browse roles or choose a role to assign to an account | Both surfaces can reach and act on roles beyond the first 100. Existing QR candidate and workbook template choices still work. |
| AC-04 | Staff can view an academic year, division, classroom, or child | They open its row detail or edit action | Detail displays the selected live record. The editor waits for a fresh read and does not enable a save for a missing or inaccessible record. |
| AC-05 | The current year is on another page or no current year is set, and classrooms span several pages | Authorized staff open Academic Years, year or division detail, or the dashboard | Academic Years shows the verified current year or its absence. Class counts are omitted from the year and division rows, and details and dashboard show exact authorized classroom totals where permitted. |
| AC-06 | An authorized user selects records in Classrooms, Children, or Catechists | They confirm deletion of one or multiple records | One selection uses its individual action and multiple selections use the existing bulk action. Successful changes appear in the list. Reported dependency conflicts preserve the affected records. |
| AC-07 | A staff member can view a classroom or child profile and its enrollments | They page through the enrollment section | Classroom detail shows active enrollments in that classroom and child profile shows that child's active enrollments in permitted years. Each view reflects its own context and access. |
| AC-08 | A child can enroll in a classroom and staff have create permission | They enroll the child, repeat the request, or try enrollment in a different classroom in the same year | Valid enrollment appears in both authorized views, repetition leaves one active record, and a different classroom requires an explicit transfer. |
| AC-09 | A staff member has permission to transfer or withdraw an identified enrollment | They submit a same-year transfer, submit a stale transfer, or confirm withdrawal | A valid transfer moves the active enrollment in one change. A stale transfer reports the conflict and refreshes the current view. Withdrawal removes the enrollment from active views while retaining its history. |
| AC-10 | Check-ins span months and include multiple catechists or lessons | A staff viewer opens the register, applies a filter, or opens a record | The register pages the selected Vietnam month and applicable filters, shows an empty state when appropriate, and opens the exact selected check-in. QR check-ins returned by the register remain visible under the same grants. |
| AC-11 | A staff member with create permission chooses a catechist and a generated lesson on an active schedule | They submit an eligible manual check-in, including a backfill outside the QR window, or a duplicate or invalid time | A valid time appears in the lesson's Vietnam month. Same-second duplicates, times on a different date, and future times are rejected without altering existing entries. |
| AC-12 | A staff member with the applicable grant opens a check-in | They correct its time or confirm deletion | A valid correction keeps the original record, catechist, and lesson. Deletion removes only the selected record. Failed or stale writes do not appear as successful. |
| AC-13 | A schedule has already started and an eligible later lesson remains | Staff with update permission open that occurrence and save valid hours | The existing date stays fixed, the saved times and QR window change for that lesson, and sibling occurrences remain intact. |
| AC-14 | A lesson has attendance, has reached a cutoff, is cancelled, or the proposed hours conflict | Staff try to save the change | The screen reports the reason and preserves saved times. A series change that would regenerate lessons warns about replacement of individual overrides before saving. |
| AC-15 | An Administrator can recover an active account | They enter mismatched passwords or submit matching, valid entries after the session warning | Mismatched inputs cannot be submitted. Successful reset ends the target's existing sessions and clears the form without revealing the password. |
| AC-16 | An Administrator manages an active account, custom role, or role membership | They confirm retirement or removal | The correct target loses the corresponding access. Refreshed views reflect the action and preserve grants from other active memberships. |
| AC-17 | The target is the current Administrator, the built-in Administrator role, or the last active Administrator | An Administrator attempts the applicable change | Self-actions warn and, on success, immediately end the invalidated session or refresh access. Built-in role retirement and removal of the last active Administrator are blocked with an explanation. |
| AC-18 | Staff have partial permissions, a restricted academic-year scope, or access that changes during use | They browse or try to act from an enrollment, attendance, or related catalog view | Only permitted data and actions remain available. Restricted labels show “Không có quyền xem” without revealing an identifier, actions that require unavailable identification cannot proceed, and stale data outside the new scope is removed. |

## Clarifications

The user confirmed Q1–Q13 in two interview rounds. The decisions are reflected in the criteria below. Approval of this exact English candidate remains pending.

| Question | Confirmed decision | Criteria |
|---|---|---|
| Q1 | Frontend only, with paginated primary and supporting catalog reads. Exclude the unpaginated children collection. | AC-01–AC-03, AC-05 |
| Q2 | Use only supported collection search, filtering and sorting across pages. | AC-01, AC-02 |
| Q3 | Manage enrollment from classroom detail and browse it from the child profile. | AC-07–AC-09 |
| Q4 | Use a separate monthly attendance register with manual maintenance. | AC-10–AC-12 |
| Q5 | Open row details, load a fresh edit source, and distinguish single and bulk delete by selection size. | AC-04, AC-06 |
| Q6 | Use the agreed retirement and membership action labels in administration. | AC-16, AC-17 |
| Q7 | Edit time on the selected lesson date and warn when a series edit replaces overrides. | AC-13, AC-14 |
| Q8 | Browse one verified assignment year with an authorized classroom context as a fallback. | AC-02 |
| Q9 | Keep scoped classroom counts in details and on the dashboard. | AC-05 |
| Q10 | Page tables and support Load more for selectors, including both role selection surfaces. Preserve QR candidate and template choices. | AC-01–AC-03 |
| Q11 | Keep permitted attendance and enrollment data visible and conceal denied reference labels. | AC-07, AC-10, AC-18 |
| Q12 | Allow eligible self-actions with immediate session or permission updates. | AC-17 |
| Q13 | Require two matching password entries, explain session invalidation, and hand over the password privately outside the app. | AC-15 |
