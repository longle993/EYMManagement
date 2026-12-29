# Business spec — Catechist attendance

## Outcome and scope

Authorized staff can record, view, correct, and remove check-ins for catechists attending generated lessons. Staff enter check-ins on behalf of catechists. Delivery covers the API and database.

## Rules and examples

- **Catechist and lesson.** Staff can record attendance for any existing catalog catechist regardless of classroom assignments. The schedule ID and lesson date identify the generated lesson. Staff can record attendance only for a generated lesson on an active schedule.
- **Check-in time.** Staff enter the actual check-in time in Vietnam local time. It must fall on the lesson date and be at or before the current time. Staff can backfill and correct times outside the configured early and late allowances. For a lesson starting at 08:00 with allowances of 15 minutes early and 10 minutes late, staff can enter a check-in that occurred at 08:20.
- **Distinct records.** Multiple check-ins for one catechist and lesson are allowed. Each record has its own ID. A catechist can have only one check-in for the same lesson within the same second.
- **Attendance month.** The Vietnam local lesson date determines the record's month. If staff record a December check-in in January, the record belongs to December.
- **Correction and removal.** Staff can change only the check-in time, subject to the same date, time, and duplicate rules. To correct the catechist or lesson, staff delete the incorrect record and create the correct one. Deletion permanently removes only the selected check-in.
- **Referenced records.** While a schedule has any attendance records for its lessons, staff cannot cancel it or change its dates, recurrence, or hours. Other changes and any changes after the final check-in is removed remain subject to the existing scheduling rules, including the first-lesson cutoff. Any attendance record for a catechist prevents that catechist from being deleted.
- **Access and audit.** Separate role-based permissions govern viewing, creating, updating, and deleting attendance. Lesson schedule permissions alone grant no attendance access. The system records creation and last modification timestamps and actor IDs. A correction preserves the creation information.
- **Reads.** Staff with view permission can browse one month at a time using a paged list. Optional filters are catechist ID, schedule ID, and lesson date. Staff address a single record by its attendance month and record ID.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | An authorized staff member selects an existing catalog catechist without a classroom assignment and a generated lesson on an active schedule | The staff member submits an otherwise valid check-in | The system saves a record for that catechist and the lesson identified by the schedule ID and lesson date. |
| AC-02 | A catechist already has a check-in for a lesson | An authorized staff member records another check-in for that catechist and lesson in a different second | Both records remain available under distinct IDs. |
| AC-03 | A check-in exists for a catechist, lesson, and second | An authorized staff member creates or corrects another entry to the same catechist, lesson, and second | The system rejects the duplicate and preserves the existing records. |
| AC-04 | A lesson starts at 08:00 and allows 15 minutes early and 10 minutes late | An authorized staff member later enters a check-in that occurred at 08:20 on the lesson date | The system saves the actual 08:20 check-in time. |
| AC-05 | A create or correction specifies an otherwise valid time | The time falls outside the Vietnam local lesson date or is in the future | The system rejects the write and preserves existing records. |
| AC-06 | A lesson takes place in December in Vietnam | An authorized staff member enters its check-in in January | The record is available in the December attendance month. |
| AC-07 | A submitted catechist or generated lesson does not exist, or the lesson belongs to a cancelled schedule | An authorized staff member attempts to record attendance | The system rejects the creation. |
| AC-08 | A schedule has at least one attendance record or a catechist is referenced by one | A staff member attempts to cancel that schedule, change its dates, recurrence, or hours, or delete the referenced catechist | The system rejects the applicable action and preserves the attendance and its references. After the final applicable record is deleted, existing scheduling and catechist deletion rules determine eligibility, including the first-lesson cutoff. |
| AC-09 | A check-in exists | An authorized staff member corrects its check-in time or deletes the record | A valid time correction preserves the record ID, catechist, and lesson. Deletion removes that check-in and leaves other check-ins available. |
| AC-10 | Staff accounts have different combinations of attendance and lesson schedule grants | Each account tries to view, create, update, or delete attendance | Each operation requires its corresponding attendance permission. Lesson schedule grants alone do not authorize any attendance operation. |
| AC-11 | Authorized staff create and later correct a check-in | Each write is saved | Creation and last modification timestamps and actor IDs are set by the system. The correction updates the last modification information and preserves the creation information. |
| AC-12 | Check-ins exist across months, catechists, schedules, and lesson dates | An authorized viewer requests a monthly page, with or without filters, or requests one record by month and ID | The page includes only matching records from that month. A month with no matches returns an empty page. A single-record request resolves only within its stated month. |

## Clarifications

Interview questions 1–12 established the scope and rules above. The candidate also covers missing and cancelled lessons, empty monthly results, and continued application of the normal cutoff after the final attendance record is deleted. Approval of this English version is pending.
