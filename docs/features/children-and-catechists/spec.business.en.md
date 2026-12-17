# Business spec — Children and catechists

## Outcome and scope

An administrator with catalog management permission can create, list, view, update, and delete Child and Catechist records through the same catalog API workflow used for Classroom. The administrator can also manage catechists' classroom assignments by academic year.

| Record | Business fields |
| --- | --- |
| Child | System-generated ID, saint name, combined surname and middle name, given name, date of birth, parent phone |
| Catechist | System-generated ID, saint name, combined surname and middle name, given name, date of birth |
| Catechist assignment | Catechist, classroom, academic year of that classroom |

This scope covers the two catalogs and catechist staffing. Child enrollment, attendance, messaging, and user account management belong to separate features.

## Business rules

- Apply the existing Classroom access rule to every operation. The actor must be an administrator with catalog management permission.
- Give each person record a stable ID. Administrators can correct any of the person's business fields. Different people may share names and birth dates. Children in the same family may share a parent phone number.
- Require the combined surname and middle name, given name, and date of birth for both catalogs. Accept a surname alone when the person has no middle name. Accept an omitted saint name for either record type. Preserve the spelling and accents of entered names after trimming surrounding spaces. A birth date is a calendar date and may be today or earlier.
- Accept one optional parent phone for a Child. If supplied, it must be a phone number and may use local or international notation. Preserve leading zeroes and the international `+` prefix. A blank optional saint name or parent phone is treated as absent.
- Save person records independently of assignment. Each assignment links an existing catechist to an existing classroom in its academic year. A classroom already belongs to one academic year. If an operation selects a year and a classroom, their years must match.
- A classroom may have several catechists. A catechist may serve in several classrooms in one year and across years. The same catechist and classroom pair may be assigned once. Reject a repeated assignment while preserving the original. Past and future years may be selected explicitly for historical corrections and advance planning.
- Let administrators view assignments for a selected academic year, narrow the list by classroom or catechist, assign a catechist to a classroom, and remove that assignment. A transfer is made by adding the intended assignment and removing the former one. Assignments in other years are independent and carry forward only when an administrator adds them for another year.
- Deleting a Child or an unassigned Catechist permanently removes the record. Refuse deletion of a Catechist or Classroom while it has assignments in any year. The administrator can remove the affected assignments before deleting the record. A rejected deletion leaves all records and assignments intact. The existing academic-year rule already prevents deleting a year that still has classrooms.

## Examples

- Two siblings may share a parent phone. Their Child records keep separate IDs and can be edited separately.
- A catechist can be assigned to classrooms `A1` and `A2` in 2026–2027 while another catechist also serves in `A1`. Repeating the first assignment to `A1` in that year is rejected.
- A classroom with code `A1` in 2027–2028 is a different classroom. The administrator selects that classroom to assign the same catechist in the new year. The 2026–2027 assignment remains in its original year.

## Acceptance criteria

An administrator in the criteria has catalog management permission. Supplied fields and selections are valid unless a criterion states otherwise.

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-01 | An actor lacks either required grant | They attempt any Child, Catechist, or assignment operation | Access is denied and the operation discloses no protected data and makes no changes |
| AC-02 | An administrator has a Child's information | They create a Child and then list Children or view the Child by ID | The new record has a stable ID and shows its entered fields, including the parent phone when supplied |
| AC-03 | An administrator has a Catechist's information | They create a Catechist and then list Catechists or view the Catechist by ID | The new record has a stable ID and shows its entered fields. Catechist records have no parent phone field, and the record is available before any assignment |
| AC-04 | A Child or Catechist exists | The administrator saves valid corrections to its person fields | The original ID identifies the corrected record. Existing catechist assignments still refer to the same catechist |
| AC-05 | An administrator creates or updates a person | A required name is blank, the date of birth is missing or invalid, the birth date is after today, or the supplied Child parent phone is invalid | The change is rejected. A failed create adds no record, and a failed update preserves the original fields |
| AC-06 | An administrator has valid required person fields | They omit a saint name or the Child parent phone, submit a surname without a middle name, or reuse details held by another person | The operation succeeds and the distinct records remain independently addressable |
| AC-07 | A requested Child or Catechist does not exist | The administrator requests its detail or attempts to update or delete it | The requested record is reported missing and no existing record changes |
| AC-08 | A Child or unassigned Catechist exists | The administrator deletes it | The record is permanently removed and disappears from the list and detail results |
| AC-09 | An existing catechist and a classroom in the selected academic year have no assignment to each other | The administrator assigns the catechist to the classroom | The assignment appears in that academic year's results and identifies the classroom and catechist |
| AC-10 | A catechist has an assignment and its classroom has a catechist | The administrator assigns that catechist to another classroom in the same year or another year, or assigns a different catechist to the same classroom | Each valid pairing can be recorded independently |
| AC-11 | The pairing already exists, a selected record is missing, or the classroom belongs to a different year | The administrator attempts to add the assignment | The operation is rejected and existing assignments are preserved |
| AC-12 | Assignments exist across years and classrooms | The administrator views assignments for a selected year or narrows that result by classroom or catechist | The result contains only the assignments that match the selections. A selection with no matching assignments has an empty list |
| AC-13 | A catechist has an assignment and may have others | The administrator removes the selected assignment | That assignment disappears. The catechist, classroom, and other assignments remain available |
| AC-14 | A Catechist or Classroom has an assignment | The administrator attempts to delete the assigned record | Deletion is refused and the record and its assignments remain available. Once its assignments are removed, it can be deleted |
| AC-15 | A classroom exists in a past or future academic year | The administrator explicitly selects that year and assigns an eligible pairing | The assignment is available in the selected year's results |

## Clarifications

The user confirmed these five business decisions.

1. Use the existing administrator catalog permission and manage Child records independently of classrooms.
2. Require the combined surname and middle name, given name, and date of birth. Leave saint name and Child parent phone optional, accept local and international phone notation, and allow shared personal details.
3. Allow several catechists per classroom and several classrooms per catechist within one year. Each pair has one assignment in the classroom's existing academic year. Administrators may select any existing year.
4. Manage assignments independently of Catechist CRUD. Administrators select a year, may narrow the results by classroom or catechist, and can add or remove a pairing.
5. An administrator must remove the associated assignments before deleting a Catechist or Classroom.

Approval of this exact English document is pending.
