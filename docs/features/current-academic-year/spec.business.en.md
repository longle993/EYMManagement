# Business spec for the current academic year

## Outcome and scope

A catalog administrator can mark an academic year as current when creating or editing it. A dedicated read returns the current academic year so API clients can pass its ID to existing year-dependent reads. The selection is shared by the catalog.

This feature changes the academic-year backend. The read flow reuses existing classroom lists and Excel exports and existing catechist assignment lists. The application's checkbox, year selectors, and other frontend changes are outside this feature.

## Selection rules

- The current year is a manual designation. An authorized administrator can select any valid year regardless of today's date. The application keeps the selection when the calendar moves into another year. Existing academic-year validation still applies.
- Zero or one academic year can be current. Existing installations begin with no selection when the feature is deployed. Existing years, classrooms, and assignments retain their recorded values and relationships.
- On create, an unchecked or omitted selection creates an ordinary academic year. On edit, an omitted selection preserves the designation, including when an existing client edits the current year's name or dates. Selecting the year that is already current succeeds and keeps it selected.
- Marking a valid year as current replaces the previous selection in the same save. A rejected or failed save preserves the previous selection and the submitted year's prior state. Concurrent selection requests still result in a single current year.
- To retire the current designation, select a replacement first. A request to directly uncheck or delete the current year is refused. After switching, the old year remains available, and its deletion follows the existing dependency rules.
- Viewing the year designation follows the academic-year view permission. Changing which year is current requires the academic-year update permission. Creating and designating a year in one save requires both create and update permission. Related reads keep their own view or export permission requirements.

## Read behavior

Provide a dedicated current academic year lookup that returns the selected year and its ID. Show the designation on the academic-year list, paged list, detail, and save results. The full academic-year catalog remains available.

To load related data, pass the ID from the lookup or the ID of any chosen academic year to the existing read.

| Existing read | How the caller supplies the year | Result |
|---|---|---|
| Classroom list, paged list, and workbook export | Academic year ID in the query | Rows, page totals, and workbook contents use the supplied year. Omitting the filter continues to return data across years. Classroom detail uses the classroom ID. |
| Catechist assignment list and paged list | Academic year ID in the route | Assignments are scoped by their classroom's year. Classroom and catechist filters apply within that year before calculating page totals. |

- When no current year is selected, the dedicated lookup reports that the selection is missing. Existing explicit-year and all-years reads stay available. Requests with invalid or unknown IDs follow the existing behavior of the requested read.
- Children, the catechist directory and its export, divisions, and workbook templates are catalog-wide. Lesson schedules are date-based and have no academic-year relationship. Changing the current year leaves existing year ownership and validation rules for classroom and assignment writes, workbook imports, and catalog deletion checks in force.

For example, when 2026–2027 is current, a client uses the ID returned by the lookup to list 2026–2027 classrooms and assignments. To see 2025–2026 data, the client supplies that year's ID. If the administrator switches the current year to 2027–2028 between the lookup and a classroom request, the classroom request still uses the ID the client supplied.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | An existing catalog contains multiple academic years and linked records | The feature is deployed | All existing data and links are preserved. Every year initially appears unselected until an administrator designates one. |
| AC-02 | An administrator has permission to create and update academic years | They create a year with the current option enabled, or mark an existing year current | The selected year is the sole current year. The save result, both year lists, and year detail show its designation. The direct current-year read returns that year. |
| AC-03 | A year is already selected | A client creates an ordinary year, updates the current year without a selection value, or selects the same year again | The current designation is preserved, and the ordinary year stays unselected. The designation also persists across a calendar rollover. |
| AC-04 | A year is current | A valid save switches the selection, concurrent saves attempt different selections, or a proposed switch fails | A successful switch replaces the prior designation in one save. At most one year is current, and a failed save produces no partial updates. |
| AC-05 | A year is current | An administrator tries to clear its designation or delete it directly | The request is refused and the designation remains. After choosing a replacement, deletion of the former current year follows the existing dependency rules. |
| AC-06 | Classrooms exist in multiple years | An authorized caller retrieves the current year and passes its ID to the existing classroom list, paged list, or workbook export | Rows, page totals, and workbook contents include only classrooms for the supplied year. A year with no matching records produces the corresponding empty result. |
| AC-07 | Current and non-current years contain catechist assignments | An authorized caller passes the current year ID or another chosen year ID to the existing assignment list or paged list | Results and page totals include only assignments for the supplied year that match any classroom or catechist filters. |
| AC-08 | The current year has changed or no year is selected | An authorized caller supplies an existing year ID, or omits the classroom year filter | The supplied ID still determines the year. Omitting the classroom filter still returns rooms across years. Invalid and unknown IDs retain their existing handling. |
| AC-09 | No year is selected | An authorized caller requests the dedicated current-year lookup | The lookup reports that a current academic year needs to be selected. The full academic-year catalog remains available for choosing one. |
| AC-10 | A caller lacks a required create, update, view, or export permission | They attempt the corresponding designation or read operation | The request is denied. Any existing designation is preserved. |
| AC-11 | The catalog contains global records, records owned by earlier years, and date-based lesson schedules | An authorized caller switches the current year | Global reads and lesson schedule reads keep their existing scope. Classroom and assignment records retain their years. Existing write, import, and deletion eligibility checks still use the applicable recorded relationships. |
| AC-12 | A client retrieves the ID of current year A, then an administrator designates year B | The client supplies the previously retrieved ID to a classroom or assignment read | The read returns year A data. A fresh current-year lookup returns year B. |

## Lifecycle proposals for approval

1. Select any valid academic year manually. Existing installations start with no selection and have the lookup report that there is no current year until an administrator makes the first selection.
2. Switch to a replacement before clearing or deleting the current year. Creating and designating in one save requires both create and update permission.
