# Attendance schedule cancellation, registration, and Overview

## Outcome and scope

- Attendance staff can cancel an ongoing schedule when it still has no recorded attendance.
- Authorized academic-year administrators can identify and explicitly set the current year in Academic Years. New attendance schedule registrations use that year for their roster, with the year selector hidden.
- Users opening Overview can see their eligible configured Dashboards in the configured order and recover from a layout load failure.

## Rules and examples

- Cancellation is allowed before the first session and until the end of the last actual scheduled session, including gaps between sessions. The cutoff uses Vietnam local time and the actual session end, including any session time override. For example, if the last session ends Sunday at 10:00, cancellation remains available at 09:59 and closes at 10:00 even if the recurrence range extends beyond Sunday.
- Existing cancellation permissions and scope apply. Attendance recorded in any session blocks cancellation, and cancellation keeps existing schedule and roster records. Existing editing and roster rules still apply.
- Only an authorized administrator's explicit selection changes the current year. Existing visibility and access rules still apply.
- Overview eligibility requires Dashboard view permission, an enabled layout in the configured order, and a matching active role. The active layout is the user's eligible saved selection, otherwise the eligible configured default, otherwise the first eligible layout. Widget data keeps its existing permissions and year rules.

## Acceptance criteria

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-01 | An authorized user can cancel a schedule with no attendance, and its final session has yet to end | They confirm cancellation before the first session, during a session, or in a gap | The schedule shows as cancelled, its roster is retained, and check-in for the schedule is closed. |
| AC-02 | The final session has ended, the schedule is already cancelled, attendance exists, or the user lacks permission or scope | Cancellation is attempted | The action is unavailable where the restriction is known in the UI, and a direct or stale request is rejected with an appropriate reason. Schedule and attendance data stay intact. |
| AC-03 | Cancellation and check-in contend for the same schedule | Either operation completes first | If check-in is recorded first, cancellation is rejected. If cancellation completes first, check-in is rejected. |
| AC-04 | An authorized administrator can maintain academic years, including when no year is current | They open Academic Years and designate an eligible year as current | They can see the current status and save an explicit selection. The selected year is the sole current year. |
| AC-05 | A user can register a new attendance schedule and a current year is available | They open and submit the registration form | The form has no academic-year selector, roster options are scoped to the current year, and the registration is saved against that year. Existing schedule rosters retain their assigned year. |
| AC-06 | The current year is missing, it cannot be resolved, or it changes while a registration is open | The user tries to register with missing or stale year information | The registration is blocked. The user sees how to arrange current-year setup, retry loading, or refresh the roster selection, as applicable. |
| AC-07 | Overview has one or more eligible configured layouts | The user opens Overview or selects an eligible layout | The configured layouts appear in configured order and the active layout follows the selection rules above. A widget's unavailable year data leaves the layout available and shows a message for the affected widget data. |
| AC-08 | Overview has no eligible layouts after a successful lookup, the user lacks Dashboard view permission, or the layout lookup fails | The user opens Overview | The existing Overview fallback appears for the first two cases. A failed lookup shows a recoverable error and a retry action. Restricted layout or widget data stays hidden. |

## Clarifications

Approval of this candidate confirms the final-session cutoff, the attendance and concurrency restrictions, the permission-controlled current-year selection in Academic Years, and the Overview fallback and error behavior. Current-year designation and changes to Dashboard roles or ordering remain explicit administrator actions.
