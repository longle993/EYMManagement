# Technical spec — Catechist attendance

[Approved business spec](spec.business.en.md) · [Implementation plan](plan.en.md)

## Problem

Adding monthly attendance storage introduces a second writer for references that scheduling can replace or cancel and that catalog can delete. The existing schedule writer serializes recurrence changes and cancellation, and the catalog writer protects catechist assignments. Attendance needs the same scheduling boundary, a shared lock on the catechist deletion path, and SQL constraints for the stored references.

## Usage

All routes are under `/api/catalog/catechist-attendance` and use the Catalog policy. The list is paged at its month route.

| Request | Result | Permission |
|---|---|---|
| `POST /` with `catechistId`, `scheduleId`, `lessonDate`, `checkedInAt` | 201 with the saved record and a Location containing its month and ID | `CATECHIST_ATTENDANCE:CREATE` |
| `GET /{month}` with optional `catechistId`, `scheduleId`, `lessonDate`, `page`, `pageSize` | 200 `PageFiltered<CatechistAttendanceDto>` | `CATECHIST_ATTENDANCE:VIEW` |
| `GET /{month}/{id:guid}` | 200 with the record | `CATECHIST_ATTENDANCE:VIEW` |
| `PUT /{month}/{id:guid}` with `checkedInAt` | 200 with the corrected record | `CATECHIST_ATTENDANCE:UPDATE` |
| `DELETE /{month}/{id:guid}` | 204 | `CATECHIST_ATTENDANCE:DELETE` |

For a December 7 lesson, a January write can send `lessonDate: "2026-12-07"` and `checkedInAt: "2026-12-07T08:20:00"`. The response identifies month `202612`. A viewer can use `GET /202612?lessonDate=2026-12-07&pageSize=25` or follow Location. A correction to `"2026-12-07T08:20:01"` addresses that same Location. Success records contain `id`, `month`, `catechistId`, `scheduleId`, `lessonDate`, and `checkedInAt`. The audit record is persisted in SQL Server.

## Shape

### Application boundary

- `AttendanceMonth` is a validated year/month value with an invariant six-ASCII-digit `yyyyMM` format, years 0001–9999, and months 01–12. Create derives it from the lesson date. Other operations parse the route value once and pass the typed month and optional filters to the store.
- Create input is a catechist ID, schedule ID, `DateOnly` lesson date and an unspecified-kind Vietnam-local `DateTime`. Correction input consists of the month, ID and new local `DateTime`. `checkedInAt` uses the invariant local ISO date-time form `yyyy-MM-ddTHH:mm:ss` with optional one to seven fractional digits. A UTC marker or UTC offset is invalid. Retain the entered precision and compare the actual timestamp, including fractions, against Vietnam local now. A duplicate occupies the whole second beginning at the truncated timestamp.
- Catalog request DTOs and MediatR commands/queries validate binding, IDs, time shape, and paging through the existing pipeline. Application defines `AttendanceTimeRules.Validate(lessonDate, checkedInAt, utcNow)`, using `CatalogVietnamTime` to convert the supplied UTC instant. The store invokes this rule in the transaction after obtaining the relevant lesson date. Capture one UTC instant from `TimeProvider` per create/correction for both the local comparison and the audit stamp.
- `ICatechistAttendanceStore` exposes `CreateAsync(create, ct)`, `UpdateAsync(month, id, checkedInAt, ct)`, `DeleteAsync(month, id, ct)`, `GetAsync(month, id, ct)`, and `ListAsync(month, filters, page, ct)` through the application DTOs. Create and update return the saved DTO, get returns the DTO or absence, list returns `PageFiltered<CatechistAttendanceDto>`, and delete returns no value. The store owns all SQL and transactions. It obtains the authenticated actor from `ICurrentActor` and applies the accepted UTC stamp through raw SQL.
- The scheduling write contract adds `HasAttendanceAsync(scheduleId, ct)` within `ILessonScheduleWrite`. Catechist deletion uses a small `ICatechistAttendanceReferences` contract to acquire the catechist key lock within its existing transaction and check attendance by catechist ID. Its existing tracked lookup, assignment guard, and save remain in the deletion handler. Consumers pass IDs and business values. Infrastructure hides partition names, DDL, lock ownership, audit stamping and provider diagnostics.

### Storage

| Object | Contract |
|---|---|
| `dbo.AttendanceReferences` | One row per immutable event with `Id`, `CatechistId`, `ScheduleId` as `uniqueidentifier` and `LessonDate` as `date`. PK on `Id` and alternate key on `(Id, CatechistId, ScheduleId, LessonDate)`. Indexes lead with `CatechistId` and `(ScheduleId, LessonDate)`. `FK_AttendanceReferences_Catechists_CatechistId` and `FK_AttendanceReferences_LessonScheduleLessons_ScheduleId_LessonDate` use `NO ACTION`. |
| `dbo.AttendanceMonths` | Managed-month registry keyed by canonical six-character month. Records DDL version, schema ID and table object ID. Created by the additive EF migration. Month registry rows and physical objects are committed together. |
| `[YYYYMM].[CatechistAttendance]` | Full record, with the four immutable columns above, `CheckedInAt datetime2(7)` (local), `CreatedAt` and `UpdatedAt datetime2(7)` (UTC), and required `CreatedBy` and `UpdatedBy` aligned to the existing actor ID representation. PK on `Id`. A `NO ACTION` composite FK to the alternate reference key binds the immutable columns to the same event. CHECKs bind the lesson date to the schema's year/month and the check-in date to the lesson date. The year/month CHECK compares date parts so December 9999 requires no next-month arithmetic. |
| Monthly keys and order | A persisted computed `CheckInSecond` is the count of second boundaries from a fixed typed `datetime2` epoch, using `DATEDIFF_BIG`. `UQ_CatechistAttendance_CheckInSecond` covers `(CatechistId, ScheduleId, LessonDate, CheckInSecond)`. Index the page order `LessonDate DESC, CheckedInAt DESC, Id DESC`. |

The EF model tracks only the stable central objects. A first valid create in an absent month provisions DDL version 1. Under the attendance transaction, take an exclusive month-scoped `sp_getapplock` owned by that transaction and recheck the registry and SQL metadata before creating the schema or table. Validate the managed month's version, schema/table identity and required shape before use. An unregistered existing schema, a registration with missing or unexpected objects, unsupported version, or insufficient permissions fails closed. Require the deployment principal to have the needed metadata visibility, DDL and DML rights. The feature issues no grants. Derive dynamic identifiers solely from the validated month and use SQL identifier quoting. Use typed SQL parameters for IDs, dates, timestamps, filters, paging, audit values, and application lock resources. Reuse a fixed versioned DDL template and construct any necessary month CHECK literals from validated integer components.

### Transactions and protection

1. Schedule updates and cancellation retain the existing exclusive `EYMManagement.Catalog.LessonSchedules.Write` gate. After loading the active schedule, reject cancellation and recurrence changes (dates, weekday set, start/end time) when its central reference index has a match. Perform this check before overlap or cutoff checks for protected actions. For unprotected fields and for schedules with no references, retain existing start cutoff checks and overlap rules. No generated lessons are replaced for an equal recurrence.
2. Attendance create and delete acquire the same schedule resource in Shared mode before any reference or parent lookup that decides the write. In those transactions lock the target catechist PK using `UPDLOCK, HOLDLOCK` on the PK access path. Catechist deletion takes the same row lock under its existing catalog write gate before it checks assignments and attendance. The deletion path never requests the schedule resource. Raw SQL absence of a parent row or native referential rejection independently protects the relationship.
3. Create checks the catechist and the schedule's active status and generated `(ScheduleId, LessonDate)` under the locks, then provisions the month if needed, inserts the central reference and monthly row, and commits. Delete resolves the stated month and ID, takes the catechist lock, rechecks and locks the matching central row, deletes the monthly row, then deletes the reference. Verify one row per statement before commit. A competing delete that already removed the pair yields 404. A one-sided pair found during a mutation is an internal integrity failure. Dispose or roll back on all pre-commit failures, including duplicate, lock failure, cancellation, or either paired statement failing.
4. Lock acquisition order is schedule gate, catechist PK, month provisioning gate if needed, central key, monthly key. A delete may make a read-committed lookup to determine the catechist before taking any attendance data lock, then must recheck after its row lock. Catechist deletion takes the catalog gate, then catechist PK and central reference probe. Correction locks only the target monthly row in its transaction, verifies the stored date and time rules, and changes only `CheckedInAt`, `UpdatedAt`, and `UpdatedBy`. It never waits on an application or parent lock after locking a monthly row.
5. Set both audit pairs on insert and preserve creation fields on correction. Acquire the time and actor in the request scope. Raw SQL supplies all attendance audit values explicitly since the EF save interceptor sees only tracked entities.
6. Read exclusively from the validated month's physical table. For lists, combine filters with AND in a single SQL statement that returns the filtered count and deterministic page, including the filtered count for an out-of-range page. Use `CatalogPageValidation` defaults 1 and 25, maximum 100 and the existing offset cap. An absent unregistered month with proven visibility returns an empty page or record absence without DDL. A valid date outside the month returns an empty page. A located row in a different month never resolves through a month-specific path. If a non-create initially sees no managed month, recheck registry and metadata under a short Shared month gate before declaring absence or collision. Release this gate before acquiring any writer or parent lock. This keeps a first-create commit from being mistaken for an unmanaged schema.

### Results and verification

| ID | Business criteria | Observable contract | Verification |
|---|---|---|---|
| TC-01 | AC-01, AC-04, AC-05, AC-06, AC-07 | Create accepts catalog catechists without assignments and generated lessons on active schedules. Missing submitted references return 400 `validation_failed` with `catechistId`, `scheduleId`, or `lessonDate` as applicable. A cancelled schedule returns 409 `lesson_schedule_cancelled`. Invalid or future local time returns 400. | Fixed clock HTTP cases including same-day pre-lesson, after allowances, future or wrong day, absent/cancelled parents, and backfill across a Vietnam month boundary. |
| TC-02 | AC-02, AC-03, AC-09, AC-11 | Successful records have distinct IDs. An insert/correction conflict on the named second constraint returns 409 `duplicate_attendance`. Correction retains immutable values and original audit fields. Deletion removes exactly one event and its reference. Missing records return 404 `resource_not_found`. | HTTP, two staff identities, independent SQL checks of UTC audit, duplicate tests with fractions and simultaneous writes, failure injection after either first paired step. |
| TC-03 | AC-08 | A protected action with a reference returns 409 `resource_in_use`. SQL prevents deletion of referenced catechists or generated lessons. | Test both deterministic race orders for cancel or replace versus create and catechist delete versus create. Test a protected action while referenced, the first-lesson cutoff after removal, and pre-cutoff behavior after the last reference is gone. |
| TC-04 | AC-10 | Reconcile one function and exactly four eligible pairs through Access startup. Each endpoint has one exact permission. Existing grants, including Administrator bootstrap grants, retain their prior membership. Unauthenticated and unauthorized requests use existing 401 and 403 responses. | HTTP permission matrix including schedule-only and ungranted Administrator, exact pair catalog and zero automatic grants on fresh, upgraded and restarted hosts. |
| TC-05 | AC-12 | Month is validated before any identifier is built. An empty month or empty page returns 200; absent detail returns 404. Filter and page semantics are deterministic. | Two managed months with records and another unprovisioned month, combination filter and tie-order checks, malformed months and pagination, wrong-month IDs. |
| TC-06 | AC-01, AC-03, AC-06, AC-08, AC-09, AC-11, AC-12 | Monthly DDL, FK and CHECK invariants, paired writes, and last-writer outcomes conform to the storage and lock contracts above. Transient lock busy/deadlock maps to 503 `storage_busy`. Collision, wrong DDL version, denied provisioning, and unclassified constraints produce sanitized 500 `server_error`. | Fresh and upgraded LocalDB, collision/permission/rollback checks, provisioning race from independent hosts, provider diagnostics and response/log assertions. |

Map only known SQL error numbers and exact applicable constraints and operation context. A restrictive FK on an API parent deletion maps to `resource_in_use`. A known create FK failure maps to the matching submitted reference error. A monthly/central link FK or unrelated uniqueness failure is a storage integrity error. Use the existing cancellation and ProblemDetails conventions, and keep SQL, IDs, audit values, and request data out of errors and logs.

## Synthesis decision

The coordinator ran `pstack:architect` with two independent read-only candidates and a blind comparison. The selected base was A (22/25 versus 19/25 for B). A uses a central reference per event with indexed guards and database-enforced foreign keys. The synthesis adds B's transaction-owned monthly provisioning gate and recheck, versioned DDL, safe month identifiers and fail-closed handling. Candidate B's cross-month dependency scan was rejected.

## Tradeoffs accepted

- Each event stores the immutable link twice, which gives monthly reads one physical table and makes parent guards independent of how many months exist.
- Provisioning has a transactional metadata cost on each month's first valid write. Subsequent writes use the registered structure. Existing runtime SQL principals need rights to provision and use the new tables.
- SQL FKs enforce the monthly-to-central direction. The service transaction maintains the reverse direction, and direct administrative DML can bypass service-only rules such as schedule-status validation.

## Alternatives considered

Monthly-only FK tables with a schema scan would keep inserts narrower but make parent operations discover every monthly table and handle concurrent DDL. A single EF table partitioned by month would simplify deployment and preserve indexed references, but would change the required physical schema layout.

## Operational risks and next step

Test on the actual SQL Server provider with `READ_COMMITTED_SNAPSHOT`, including explicit lock acquisition and transaction-owned DDL. Drain all older API instances before exposing attendance; they lack the schedule-status guard. Use additive migration and Access reconciliation on a first upgraded instance. Keep committed rows and monthly schemas during rollback, and keep old writers offline if attendance exists. The migration down path must refuse any provisioned month or reference so it never removes attendance or adopts/drops an unverified schema.

After independent Plan approval, trace these contracts through Analyze and Tasks, then develop the QA tests against the migration and first-month create paths.
