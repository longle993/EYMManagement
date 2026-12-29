# QR concurrency test lock replacement

The locked test observed only SQL requests directly blocked by its transaction. SQL Server queues a competing update-lock request behind the first waiter, so both requests reached the production row lock while the test counted only one request. The [backend report](backend-implementation.en.md) records the two failures and the observed blocker chain.

The staged change follows that chain within the disposable test database and counts distinct waiting sessions. The test still requires both HTTP requests to be pending and both SQL waits to be visible before releasing its lock. Existing outcome and persistence assertions are retained.

| Input | SHA-256 |
| --- | --- |
| `tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrConcurrencyTests.cs` as currently locked | `CCB1CB8AED369ECB513A87434B4AB71EBFF58EC9A2871118ACA002E336C438C1` |
| Staged `.artifacts/qr-lock-barrier/QrConcurrencyTests.cs` | `D7F7A7985ABA37E04CCE31C39308FB801DA539D38886C7CF50F88ABE9580B7E8` |
| `.artifacts/qr-lock-barrier/UseQrBarrierCandidate.targets` | `21148DEB9F01EB37136F6D41B13190873AA42CA72BD0DC9AED6474C097392C04` |
| `.artifacts/qr-lock-barrier/qr-concurrency.log` | `78A46E757B10F250BA04492AEBC7A01E04F6C61EC931C411343A764FECCD0088` |

```powershell
$targets = (Resolve-Path '.artifacts/qr-lock-barrier/UseQrBarrierCandidate.targets').Path
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts/qr-barrier-test-build "-p:CustomAfterMicrosoftCommonTargets=$targets" --filter 'FullyQualifiedName~QrConcurrencyTests'
```

The run exited `0` with six passing SQL Server LocalDB concurrency tests. `dotnet msbuild -getItem:Compile` listed the staged file as the only `QrConcurrencyTests` source. The tested API and test assembly fingerprints respectively were `837DADDDBB5390F0D9F8685F1EB76863C2ACA88A4799A93324C688D38AC9A306` and `E06ECDA17C46AD2FEF58E0D1F7D35D1F40BFE442AE92F46E7BA6D9E08BCBB16F`. See the [original QA decision](test-review.en.md) for the baseline and unaffected coverage. The complete locked verification command remains an implementation exit requirement after the UI is integrated.

The replacement affects eight locks. `catechist-qr-attendance`, `account-catechist-and-year-access`, `catalog-excel-openapi-followup`, `catechist-attendance`, `catechist-classroom-excel`, `current-academic-year`, `excel-import-export`, and `jwt-identity` all fingerprint this test path. The test commands and protected scope are unchanged. QA should review the one-file diff and explicitly decide the replacement digest for each affected lock using this handoff as `-Evidence`.
