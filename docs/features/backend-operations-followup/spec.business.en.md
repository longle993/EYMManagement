# Business specification — Backend operations follow-up

## Outcome

Administrators can restore account access and retire access assignments. Authorized staff can manage children's classroom enrollments and adjust the hours of an individual lesson. Delivery covers backend APIs.

## Account and role lifecycle

- An Administrator can reset an active account's password using the existing password rules. The replacement password is conveyed through the established secure channel. Successful reset invalidates all existing sign-in and renewal sessions for that account. Responses and logs omit credentials.
- Removing an account or custom role retires it while preserving audit history and reserving its name. A retired account cannot sign in or continue an existing session. A retired role stops granting permissions on the next protected request. Grants from other active roles still apply. Account retirement preserves the historical catechist link.
- An Administrator can remove a role from an account. Repeating a removal for known eligible targets succeeds without additional changes. Reassigning an active role restores membership.
- The built-in Administrator role cannot be retired. Account retirement and membership removal must leave at least one active Administrator, including when requests run concurrently.

## Child enrollment

- Authorized staff can list enrollments by child, classroom, or year, enroll a child, transfer the child within an academic year, and withdraw the child. The classroom determines the year. A child can have one active classroom enrollment per year and separate enrollments in different years.
- Reads and changes require the applicable enrollment permission and academic-year scope. Requests for out-of-scope years disclose no enrollment or target details.
- Repeating enrollment in the same classroom leaves one active enrollment. A request to enroll a child already enrolled in a different classroom that year requires an explicit transfer. A transfer identifies the expected source classroom and commits as one change. A stale source request leaves the current enrollment intact.
- Withdrawal closes the enrollment and retains its history. Deletion of a child or classroom with an active enrollment is blocked until staff withdraw or transfer the affected enrollment as applicable.

## Individual lesson times

- Staff with the existing schedule update permission can change the start and end times of one occurrence of an active schedule. The date, schedule identity, and other occurrences stay fixed. An eligible occurrence can be edited even when an earlier occurrence has already started.
- Both the current and proposed time windows must still be ahead of their lesson start and the eligible same-day QR check-in opening. An occurrence with a manual or QR attendance record cannot be changed. The new end time must be later than the start on the same Vietnam date. Active lesson hours cannot overlap. Adjacent lessons may share a boundary.
- Schedule detail and QR eligibility reflect the saved times. Existing whole-schedule recurrence changes that regenerate occurrences replace individual overrides. Changes limited to schedule name, note, or attendance allowances preserve the override.
- Concurrent edits, schedule changes, and attendance writes preserve the lesson and attendance rules against the committed state.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | A caller lacks an active session or the required grant | They attempt one of the new operations | The API rejects the request before disclosing the target or writing a change. |
| AC-02 | An active account has a valid session | An Administrator successfully resets its password | Only the replacement password works for sign-in and all prior access and renewal sessions lose access. A rejected reset preserves the existing credentials and sessions. |
| AC-03 | An account or custom role is retired | Affected users sign in, reuse a session, or request a protected operation | The retired account has no access, the retired role contributes no permissions, and independent grants and audit history remain available as applicable. |
| AC-04 | Accounts hold active roles, including Administrator | An Administrator removes a membership, repeats the request, or reassigns the role | Effective grants track the membership state. Retiring the built-in role or removing the last active Administrator is rejected, including under concurrent requests. |
| AC-05 | Staff have access to a subset of academic years | They read or change enrollment data | Disallowed years disclose no target details and receive no changes. |
| AC-06 | A child is enrolled in Classroom A | Staff enroll the child again, transfer to Classroom B, or make a competing transfer from A | The same enrollment is not duplicated. An eligible transfer commits atomically, and a stale transfer leaves the current enrollment unchanged. |
| AC-07 | A child has an active enrollment | Staff attempt deletion of the child or classroom, then withdraw that enrollment | Deletion is blocked while the enrollment is active. Withdrawal preserves history and permits an otherwise valid deletion. |
| AC-08 | A recurring schedule has started and has an eligible future occurrence | Staff save valid new hours for that occurrence | The schedule detail and QR window reflect the new hours for that occurrence. Sibling occurrences remain unchanged. |
| AC-09 | The occurrence is cancelled, has reached a cutoff, has attendance, or the proposed hours conflict | Staff request new hours | The request is rejected without changing the occurrence or attendance. |
| AC-10 | Multiple requests concurrently change enrollment or schedule and attendance data | The requests complete | Committed state preserves enrollment uniqueness, nonoverlapping lesson hours, and attendance references. |

## Decisions proposed for approval

Use Administrator-assisted recovery and audit-preserving retirement. Limit enrollment to one classroom per child per year. Limit individual lesson edits to hours on the existing date.
