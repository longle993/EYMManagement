# Test replacement candidate — Lesson scheduling fixture corrections

- Stage 6 · Hard · Codex · Sol Medium · test author `/root/lesson_dev`.
- Previous QA-approved Test candidate `7C9770D56916C55749E8D622CD5E3FA0E694D0B30ACC3A0F2B13590E617B75D6`. The original [red evidence](test-evidence.md) and its output remain the pre-implementation record.
- The first locked implementation run preserved source snapshot `BCCECA514F8B12A08FF081F695A1C999F748D54FE79B5FC22DD90562FE9F327B` and emitted exit 1, 9 passed and 10 failed of 19. The approved test lock still matched after that execution.

## Corrected fixtures

| Evidence from first integration run | Correction and retained assertion |
|---|---|
| Clean and predecessor-upgrade tests failed during the legacy grant readback because SQL Server could not concatenate the predecessor's binary permission-code collation with the role name's database collation. | Apply the database collation to the two code expressions in the test query. Keep the exact expected legacy role and grant strings. |
| Seven writer wait cases failed during fixture connection introspection. The ADO.NET probe on a connection with an open local transaction requires explicit transaction enrollment. | Read each blocker session ID before opening its transaction and use the saved numeric session ID for the same wait assertions. |
| The status constraint test supplied a string to an integer-backed column. SQL Server rejected conversion with 245 before evaluating the status range. | Use the out-of-range integer 2 and require the original check error 547. |
| After the first three corrections, 18 cases passed. The create/create test timed out while trying to find two requests with the same direct blocking session ID because SQL Server can report a chain of waiters for the application lock. | Match the owning session's granted application-lock resource and count distinct waiting sessions on that resource. Continue requiring evidence that both independent hosts wait on the same gate before letting either one commit. |

Only `LessonScheduleConcurrencyTests.cs` and `LessonSchedulePersistenceTests.cs` changed. Production, shared fixture, runner configuration, and acceptance assertions remain bound to the original plan. The AC-01 through AC-13 mapping is in the original Test evidence.

## Executed command

```powershell
dotnet test tests/EYMManagement.Api.LessonScheduling.Tests/EYMManagement.Api.LessonScheduling.Tests.csproj --artifacts-path .artifacts
```

Exit code **0**. All 19 cases passed in 24 seconds, with zero failures or skips. The complete authorized path inventory matched before and after the run. Compared with the first integration snapshot, the only changed bytes were the two fixture test files listed above. No predecessor suites ran.

[Sanitized runner output](test-fixture-fixes-output.log) · SHA-256 `CA3A75EE75C32270DA58AD5DDA316EF64FBCE031B196FEB752471F14E3FC1DBC`.

Independent QA approval of this replacement candidate is required before resuming Implement. The implementation verification and closure snapshot must be regenerated after the replacement lock is recorded.
