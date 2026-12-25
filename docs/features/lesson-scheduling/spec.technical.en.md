# Technical spec — Lesson scheduling

[Approved English business spec](spec.business.en.md) · [Implementation plan](plan.en.md)

The business input is the English spec recorded in [business approval](approval-business.json) with reviewed digest `1A7452C814E38D08CA9B73913961F5649320D9694E8768B405D6E573F3179506`. Scheduling is a Catalog API resource independent of classroom and academic year.

## Usage

- A staff client sends `POST /api/catalog/lesson-schedules` with a recurrence rule and receives the UUID, a detail representation and its URL. For example, the following creates four December lessons when submitted before the first Sunday at 08:00 Vietnam time.

  ```json
  {
    "name": "December lessons",
    "startDate": "2026-12-01",
    "endDate": "2026-12-31",
    "weekdays": ["sunday"],
    "startTime": "08:00:00",
    "endTime": "11:00:00",
    "earlyAttendanceMinutes": 15,
    "lateAttendanceMinutes": 10
  }
  ```

- A viewer sends `GET /api/catalog/lesson-schedules?page=1&pageSize=25` to browse both statuses, then follows `GET /api/catalog/lesson-schedules/{id}` to read the recurrence and the actual lesson dates and times.
- A staff client uses `PUT /api/catalog/lesson-schedules/{id}` with a replacement rule and name, or sends `POST /api/catalog/lesson-schedules/{id}/cancel` with no body. If a proposed lesson overlaps another active lesson, the conflict problem reports that lesson's date and hours for rescheduling.

## HTTP and authorization

All paths below extend `/api/catalog/lesson-schedules`. Apply the existing authenticated Catalog policy, with exactly one permission declaration per route. The permission table uses the new function `LESSON_SCHEDULE`.

| Method and suffix | Action grant | Successful response |
|---|---|---|
| GET | `VIEW` | 200 with a page of schedule summaries |
| GET `/{id:guid}` | `VIEW` | 200 with schedule detail |
| POST | `CREATE` | 201 with detail and a `Location` header pointing to the UUID route |
| PUT `/{id:guid}` | `UPDATE` | 200 with detail using the original UUID |
| POST `/{id:guid}/cancel` | `CANCEL` | 204 |

Startup reconciles the four permission pairs. Provision the grants explicitly through the existing role-permission API for both new and upgraded databases. Each grant is independent, including for Administrator accounts. Scope is all schedules for each action. Authenticate and authorize before disclosing resource state. A caller with the necessary write permission can receive that write's response independently of the read permission.

### Request and response fields

| Fields | Contract |
|---|---|
| `name`, `note` | Require a non-blank name and trim surrounding whitespace. Note is optional and nullable. PUT replaces the note, so omission or null clears it. |
| `startDate`, `endDate` | Required ISO calendar dates, `yyyy-MM-dd`, with both endpoints inclusive. An end before the start is invalid. |
| `weekdays` | Require at least one of the lowercase names `monday` through `sunday`. Treat repeated valid names as a set. Emit distinct names in Monday-to-Sunday order. |
| `startTime`, `endTime` | Required local times in `HH:mm:ss` with optional fractional seconds of up to seven digits. The end must be strictly later than the start on the same date. Dates and times carry no offset. |
| `earlyAttendanceMinutes`, `lateAttendanceMinutes` | Each accepts a whole number from zero through the signed 64-bit integer maximum. Omission on POST defaults to zero, omission on PUT preserves the saved allowance, and explicit zero resets it. Explicit null, negative and non-integer values are invalid. |
| `id`, `status` | Output-only system-assigned UUID and `active` or `cancelled`. |
| `lessons` | Detail adds this array to the schedule summary. Each entry has `date`, `startTime`, and `endTime`, ordered by date. |

Summary includes all the general-record fields above. List both statuses using one ordering by `startDate`, `startTime`, then `id`. Reuse the Catalog page contract `{items,page,pageSize,totalCount}` with defaults 1 and 25, page size 1–100 and a maximum offset of `int.MaxValue`. A page beyond the end returns empty items and the count. No status or creator filter is required. Detail includes the complete set of saved lessons for either status.

### Problems

Use `application/problem+json` with existing `code` and `traceId` conventions and field errors where applicable.

| Status and code | Condition |
|---|---|
| 400 `binding_failed` / `validation_failed` | Malformed body or query, invalid fields or page values, no generated lesson, or a proposed first lesson at or before the eligibility instant. |
| 401 `unauthenticated` / 403 `forbidden` | Missing or invalid authentication, or missing exact role grant. |
| 404 `resource_not_found` | A valid UUID addresses no schedule. A non-UUID path fails the route constraint. |
| 409 `lesson_schedule_started` / `lesson_schedule_cancelled` | The target has reached its first lesson start, or is already cancelled. Check cancelled status before the cutoff for a cancelled target. |
| 409 `lesson_schedule_overlap` | The range overlaps an active lesson. Add `conflict: {date, startTime, endTime}` for the earliest matching stored lesson, breaking ties by start, end and schedule UUID. The payload identifies the conflicting hours only. |
| 415 `unsupported_media_type` | A body-bearing write requires the existing JSON media type contract. |
| 503 `storage_busy` | Recoverable SQL contention or deadlock causes the storage operation to abort. An ordinary overlapping contender waits to check the winning committed state and receives the 409 above. |

## State and persistence

- Store the general record in `LessonSchedules` and its lessons in `LessonScheduleLessons`, in the existing Catalog database with one additive migration. Use `uniqueidentifier`, Unicode name and note, SQL `date` and `time(7)`, a seven-bit weekday mask (Monday bit zero), signed `bigint` allowances, and explicit active/cancelled status. Use the existing tracked Catalog audit convention on the schedule. Internal audit fields stay outside the wire contract.
- Key lessons by `(ScheduleId, LessonDate)`, with a required parent foreign key and no cascade deletion. Index date and time for conflict discovery, beginning with `LessonDate`, and include the key needed to join the schedule. Add named checks for nonempty valid mask, date order, same-day time order, nonnegative allowances, and valid status as applicable. The scheduling writer maintains cross-row rules.
- Generate matching dates from the inclusive range and weekday set with one shared domain rule. Determine the first lesson from that same rule for a proposed schedule and from the first persisted detail for an existing one. Stop iteration before advancing past the last representable date. Support the calendar range represented by `DateOnly` and SQL `date` without a feature-specific day or occurrence cap.
- Compare to the injected UTC clock converted through the existing Vietnam time zone convention (`Asia/Ho_Chi_Minh`, Windows fallback `SE Asia Standard Time`). Compare full timestamp precision. The first lesson must be strictly later than the sampled local instant. For changes, check against the current stored first lesson and also the proposed first lesson on PUT. Attendance allowances are stored values only and never affect these decisions.
- Serialize all create, update and cancel mutations using one feature-scoped SQL Server application lock under the same Read Committed transaction and connection as the scheduling reads and writes. Read persisted state and sample the clock after acquiring the lock. Resample immediately before commit after the writes and roll back if an applicable cutoff has been reached. The final sample defines the time of the eligibility decision.
- Find conflict candidates from persisted lessons in the date window with matching weekdays and an active parent, excluding the PUT target UUID. Overlap is `existing.StartTime < proposed.EndTime && proposed.StartTime < existing.EndTime`. The date window and weekday predicate exactly identify the proposed lesson dates. Use a bounded-parameter query and fetch one match. Both the conflict check and every data mutation take place while the lock is held.
- Create the parent and all details together. PUT changes to range, weekday set or times replace the complete set of details. A metadata-only PUT leaves each detail row intact. Cancel transitions only the parent status, retaining all detail rows and freeing the times when it commits. There is no transition back to active. Rolled-back writes preserve the committed record and lesson state.
- Read one detail and its lessons from one SQL statement under the database's required read-committed snapshot setting. Read the count and selected list page from one statement for a consistent response. Neither read path acquires the writer lock.

## Contracts and verification

| Contract | Criteria | Verification |
|---|---|---|
| TC-01 Exact independent grants | AC-01 | Exercise all five routes as anonymous, with an unrelated grant, with Administrator alone, and with the required grant. Use schedules created by another account. |
| TC-02 Validation and occurrence generation | AC-02, AC-03, AC-04, AC-05 | Assert the example dates, both included endpoints, one-day ranges, an unmatched range, stable set semantics, invalid fields and time windows, default, preserved and invalid allowances, UUID generation and SQL state. |
| TC-03 Read shape and retained states | AC-06, AC-13 | Assert ordering, pagination boundary and counts, both statuses and complete sorted detail. Race detail with a replacement and check that each response contains one committed version. |
| TC-04 Vietnam cutoff | AC-07, AC-08 | Use a controlled clock at Vietnam midnight and just before, equal to and after the relevant first start. Exercise a new rule that moves first start into the past, a wait across the cutoff, and rollback after a write crosses it before commit. |
| TC-05 Global overlap and atomic writes | AC-09, AC-10, AC-11 | Test exact equality, partial overlap, containment in both directions, endpoint adjacency, distinct weekdays, allowances ignored, self-exclusion, late conflicts in multi-date ranges and SQL state after failures. Coordinate independent hosts and verify the winner and reported conflict. |
| TC-06 Update and cancellation lifecycle | AC-12, AC-13 | Check stable UUID, replacement dates, untouched metadata-only detail rows, cancelled detail retention, released times and rejected reopen attempts. |

## Decisions for review

The new resource uses a paged collection, explicit cancellation action, lowercase weekday and status values, seven-digit fractional time support and signed 64-bit allowance values. PUT uses complete recurrence fields with omitted allowance preservation and omitted note clearing. Conflict responses expose a single date and interval. Schedule writers deliberately share one feature-scoped lock across hosts using the same database.
