# Business spec — Academic years, classrooms, and divisions

[Vietnamese reference](spec.business.vi.md)

## Outcome and scope

An administrator with catalog management permission can create, view, update, and delete academic years, classrooms, and divisions. They can view details and lists for all three record types and limit the classroom list to a selected academic year.

| Record | Business fields |
| --- | --- |
| Academic year | Academic year ID, name, effective start date, effective end date |
| Classroom | Academic year ID, class code (`Class Id`), name, division |
| Division | System-generated division ID, name |

The class code is entered by the administrator. Each classroom belongs to one existing academic year. The same class code can identify a classroom in another academic year.

## Rules and examples

- Viewing and changing academic years, classrooms, or divisions requires catalog management permission for an administrator.
- An academic year name is required and unique across all academic years. Remove leading and trailing spaces and ignore letter case when checking uniqueness. For example, ` 2026–2027 A ` and `2026–2027 a` count as the same name.
- An academic year requires both effective dates. Use calendar dates and include both dates in the range. The end date can equal the start date or be later.
- Creating or updating a year must leave its range free of any shared date with another year, including ranges with a shared endpoint or full containment in either direction. For example, when a year runs from 1 September 2026 through 31 August 2027, a year starting 31 August 2027 overlaps, and ranges wholly inside or surrounding that year overlap as well. A range beginning 1 September 2027 can follow it.
- A classroom requires an academic year, a class code, and a name. Each class code can appear once per year. For example, `10A1` can be created once in 2026–2027 and once in 2027–2028.
- Compare class codes after removing leading and trailing spaces and ignoring letter case. In the same year, `10A1` and ` 10a1 ` count as the same code.
- A classroom keeps its original academic year and class code after creation. Create a separate classroom to represent the class in another year.
- A classroom must be assigned to exactly one existing division. Several classrooms can share a division. An administrator can change the assigned division to another existing division while keeping the classroom's original year and class code.
- Multiple classrooms in a year can share a name.
- A classroom can be permanently deleted. An academic year can be permanently deleted only when it has no classrooms. An attempt to delete a year that has classrooms leaves the year and its classrooms in place.
- The system assigns a division its ID on creation. A division name is required and unique across all divisions. Remove leading and trailing spaces and ignore letter case when checking uniqueness.
- A division can be permanently deleted only when no classroom is assigned to it. A refused deletion leaves the division and its classrooms in place with their existing data and assignments.

## Acceptance criteria

Administrators in the criteria have catalog management permission. Required field values are valid unless a criterion specifies otherwise.

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-01 | A user lacks the required administrator permission | They attempt to list, view, create, update, or delete academic years or classrooms | Access is denied and no catalog data is changed or disclosed through that action |
| AC-02 | A new academic year has a unique name and valid effective dates | The administrator creates the year | The year can be retrieved by its ID with the name and dates supplied |
| AC-03 | Academic years exist | The administrator views the years or selects one by ID | The list shows the existing years, and the detail shows the selected year and its fields |
| AC-04 | An academic year exists | The administrator updates its name or effective dates with valid values | The updated fields are shown for the same academic year ID |
| AC-05 | The administrator is creating or updating an academic year | The name is blank or matches another year's name after trimming and case-insensitive comparison | The change is rejected |
| AC-06 | The administrator is creating or updating an academic year | Either effective date is missing or the end date precedes the start date | The change is rejected |
| AC-07 | Another academic year exists | A proposed academic year range shares any date with it | Creation or update is rejected, including partial overlap, a shared endpoint, identical ranges, and full containment in either direction |
| AC-08 | The administrator proposes a one-day range or a range starting the day after a different year ends | They create or update a year and all other year rules are satisfied | The dates are accepted |
| AC-09 | An academic year exists and the proposed class code is available in that year | The administrator creates a classroom with that code, a name, and an existing division | The classroom can be retrieved for the year with its code, name, and division, even if the code also exists in another year |
| AC-10 | A classroom is being created for an existing year | The administrator reuses a class code already used in that year, omits the class code, or supplies a blank name | The creation is rejected |
| AC-11 | The proposed classroom has no academic year or refers to a year that does not exist | The administrator attempts to create the classroom | Creation is rejected |
| AC-12 | Classrooms exist in multiple academic years, including classrooms in different divisions within one year | The administrator selects a classroom, views all classrooms, or selects one year for the list | The detail shows the selected classroom and its fields. The unfiltered list shows all classrooms. The filtered list shows all classrooms in the selected year across its divisions and excludes classrooms in other years |
| AC-13 | A classroom exists | The administrator saves a valid change to the classroom name | The new name is shown for that classroom under the same year and code |
| AC-14 | An academic year has at least one classroom | The administrator deletes a classroom | That classroom is permanently removed and cannot be retrieved, and its academic year remains available |
| AC-15 | An academic year has at least one classroom | The administrator attempts to delete the year | Deletion is refused and the year and its classrooms remain available |
| AC-16 | An academic year has no classrooms | The administrator deletes the year | The year is permanently removed and cannot be retrieved |
| AC-17 | A requested academic year or classroom does not exist | The administrator requests its detail or tries to update or delete it | No record is returned as a match or changed by the request |
| AC-18 | A classroom exists and a different class code is available in its year | The administrator attempts to change the classroom to that code | The update is rejected. The original classroom remains available with its original year, code, name, and division |
| AC-19 | A classroom exists and its class code is available in another existing academic year | The administrator attempts to change the classroom's academic year to that year | The update is rejected. The original classroom remains available with its original year, code, name, and division |
| AC-20 | A classroom has a name that an administrator wants to use for a different class code in the same year | The administrator creates or renames the other classroom with that name | Both classrooms are available in that year with the shared name and their distinct codes |
| AC-21 | A classroom with code `10A1` exists in an academic year | The administrator attempts to create another classroom in that year with code `10a1`, ` 10A1 `, or ` 10a1 ` | Each creation is rejected as a duplicate of the existing class code |
| AC-22 | A valid and unique name is supplied for a new division | The administrator creates the division | The division can be retrieved by its system-generated ID and shows the supplied name |
| AC-23 | A classroom is linked to a division | The administrator views the classroom's details | The details identify the division associated with the classroom |
| AC-24 | An existing division is assigned to a classroom | The administrator creates another valid classroom and selects that division | Both classrooms are available and identify the same division |
| AC-25 | The administrator is creating or updating a classroom | The proposed classroom has no division, refers to multiple divisions, or refers to a division that does not exist | The operation is rejected. A failed create adds no classroom. A failed update preserves all existing classroom fields |
| AC-26 | A user lacks the required administrator permission | They attempt to list, view, create, update, or delete divisions | Access is denied and no division data is changed or disclosed through that action |
| AC-27 | Divisions exist | The administrator views the division list or selects a division by ID | The list shows the existing divisions. The detail shows the selected division's ID and name |
| AC-28 | An existing division is assigned to one or more classrooms | The administrator changes the division name to a valid, unique name | The division shows the new name under the same ID, and the classrooms still reference that division |
| AC-29 | The administrator is creating or updating a division | The name is missing, blank, or matches another division name after trimming and case-insensitive comparison | The operation is rejected, and no division is created or changed |
| AC-30 | One or more classrooms are assigned to a division | The administrator attempts to delete the division | Deletion is refused. The division and its classrooms remain available with their original data and assignments |
| AC-31 | An existing division has no classrooms assigned to it | The administrator deletes the division | The division is permanently removed and can no longer be retrieved or found on the division list |
| AC-32 | A classroom is assigned to a division and another existing division is available | The administrator changes only the classroom's assigned division | The classroom identifies the new division and retains its original academic year, class code, and name |
| AC-33 | A requested division does not exist | The administrator requests its detail or tries to update or delete it | No division is returned as a match or changed by the request |

## Clarifications

The first clarification round settled Q1–Q6, including rejection of contained date ranges under Q2. The second round settled Q7–Q10, reflected in AC-18 through AC-21. The division clarification settled Q11–Q15, reflected in AC-22 through AC-33. The scope requires explicit approval of this English version.
