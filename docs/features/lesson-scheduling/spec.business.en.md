# Business spec — Lesson scheduling

## Outcome and scope

A staff member with the appropriate role permissions can use the API to create a recurring lesson schedule, see the lessons it generates, and update or cancel the schedule before its first lesson starts. Each schedule stands independently of a classroom or academic year. All dates and times use Vietnam local time.

The schedule is the general record. It holds the system-generated UUID, name, optional note, inclusive start and end dates, selected weekdays, daily start and end times, and early and late attendance allowances in minutes. Each generated detail record belongs to one schedule and represents one lesson on a specific date with its start and end times.

## Rules and examples

- **Recurrence.** Every selected weekday uses the same hours. A schedule covering 1–31 December 2026, Sundays from 08:00 to 11:00, produces four lessons on 6, 13, 20 and 27 December. A one-day range is valid when its weekday is selected.
- **Attendance allowances.** Both allowances are measured from the lesson start. For an 08:00 lesson, 15 minutes early corresponds to 07:45 and 10 minutes late corresponds to 08:10. This feature stores the settings for future attendance functionality.
- **Changes.** The cutoff applies to the whole schedule. If the first lesson begins at 08:00 on 6 December, a change is permitted at 07:59 that day and the schedule locks at 08:00, even if later lessons have yet to begin.
- **Conflicts.** Suppose an active lesson runs from 08:00 to 11:00. On that date, 10:00–12:00 overlaps it, 09:00–10:00 falls inside it, and 07:00–12:00 contains it. All three conflict. A lesson starting at 11:00 can follow it immediately.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | View, create, update and cancel permissions can each be assigned through roles | A user lists schedules, views a schedule, creates one, updates one or cancels one | Listing and detail require view permission. Each write requires the permission for that action. The permission applies across schedules regardless of who created them. A user lacking the required permission is denied. |
| AC-02 | An authorized user supplies a name and a valid scheduling rule | The user creates a schedule | The system assigns a UUID and saves the general record and its complete set of lesson details together. The note may be omitted. A missing name prevents creation. |
| AC-03 | The proposed date range includes both endpoints | The system evaluates the selected weekdays (Monday through Sunday) | It generates exactly one lesson with the specified daily hours for each matching date, and none on other dates. It rejects an end date before the start date, an empty weekday selection, or a selection that yields no lesson in the range. |
| AC-04 | A schedule is being created or updated | The proposed lesson hours are validated | The end time must be strictly later than the start time on the same day. Equal times and overnight windows are rejected. |
| AC-05 | A user supplies or omits early and late minutes | The schedule is saved | Each allowance accepts a nonnegative whole number. Each defaults to zero when omitted at creation. An invalid allowance prevents the save. |
| AC-06 | Schedules have been saved | A user with view permission lists schedules or opens one by UUID | The API makes active and cancelled schedules available for listing with their status. The detail shows the general record, status and generated lesson dates and hours. |
| AC-07 | An active schedule already exists | An authorized user requests an update or cancellation | The request is eligible only strictly before its existing first lesson starts. At or after that instant the request is refused and the whole schedule is preserved. The early allowance has no effect on the cutoff. |
| AC-08 | A user creates a schedule or updates an eligible one | The system evaluates the first lesson under the proposed rule | The first generated lesson must start strictly in the future. A first lesson starting now or in the past causes the whole request to be rejected. |
| AC-09 | A proposed lesson and an active lesson fall on the same date | The system checks a create or update request | It checks all active schedules across users, excluding the schedule being updated. Any shared lesson time, including identical intervals or containment in either direction, is a conflict. Touching endpoints are allowed. Only the actual lesson hours count. |
| AC-10 | One or more proposed dates conflict, even if all other dates are free | The user submits the schedule | The system reports a conflicting date and time range and rejects the entire save. A failed create leaves no schedule or lessons. A failed update preserves the previous general record and every previous lesson. |
| AC-11 | Two otherwise valid requests would reserve overlapping lesson times for distinct schedules | Users submit them concurrently | Only one request is saved. The other receives a conflict and leaves no partial changes. |
| AC-12 | An active schedule is eligible for update | The user successfully changes it | Its UUID stays the same. Changes to the date range, weekdays or daily hours regenerate the complete set of lessons. Changes solely to the name, note or attendance allowances preserve the existing lesson details. |
| AC-13 | An active schedule is eligible for cancellation | An authorized user cancels it | The whole schedule is marked cancelled. The general record and lesson details remain available for viewing. Its former times become available immediately. A cancelled schedule cannot be reopened. |

## Clarifications

The requested deliverable covers API behavior. User decisions in interview questions 1–13 establish independent schedules, schedule-wide operations, role permissions, conflict handling and the first-lesson cutoff. A user interface, student enrollment, attendance recording and changes to an individual lesson are outside this feature. The original request for monthly SQL schemas was withdrawn.
