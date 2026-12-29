# Legacy session test-lock replacement evidence

The configured command ran on the isolated legacy-lock-candidate snapshot and exited 0.

Command: dotnet test tests/EYMManagement.Api.SessionLifecycle.Tests/EYMManagement.Api.SessionLifecycle.Tests.csproj --artifacts-path .artifacts

30 tests passed with zero failures and zero skips. Log: lock-retire-legacy-access-login.final-candidate.log. SHA-256: 
1699409BDC0773AB6C665252B055E4B0B9E9B01CDCF57BBF33AF3B7407DF374B
.

Approved test paths whose fingerprints changed:
- src/EYMManagement.Web/tests-cutover/cutover.spec.ts
- tests/EYMManagement.Api.Cutover.Tests/CutoverCatalogTests.cs
- tests/EYMManagement.Api.Tests/Acceptance/IdentityAccessTests.cs

All other file fingerprints from the preceding lock and the existing command were preserved. The current feature Plan and its scope amendments cover the three modified test paths.

