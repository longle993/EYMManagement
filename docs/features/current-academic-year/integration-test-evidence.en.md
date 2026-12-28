# Current academic year integration test evidence

## Candidate test evidence

Ran `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts/intake-candidate --filter 'FullyQualifiedName~CurrentAcademicYearMigrationTests.Startup' --nologo` against the published production code and candidate tests. Exit 1, two expected failures. Fresh database and upgrade both reached the migration ledger assertion. The two existing access migrations were present and the not-yet-integrated `20261227000000_AddCurrentAcademicYear` was absent. `git diff --check` passed.

Fresh Windows checkout changed raw line endings for some protected files compared with the QA-verified source checkout. Align byte-identical protected inputs before calculating replacement digests and distinguish checkout representation differences from intended test edits.

Candidate test fingerprints follow. These are for intake and do not replace any test lock.
- A696AA3D3A5C6BB25BCA6A36DA1700F4F6C257254881A850192717E0DAA25528  tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs
- 381FD67B2C9855A73169CA034826FBAB5D322B8BB36A06376591CCDA01BBBE72  tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearConcurrencyTests.cs
- 5E39952881AFB88CDFDDF7E8B86CD1F66042ECAC2DB9B30947269A0E812332FB  tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearMigrationTests.cs
- 14FA58E9057D6D97C0C48E4292CEE05FD32B437FB3FBEDC09CC98FC96821075A  tests/EYMManagement.Api.Tests/Acceptance/CurrentAcademicYearTests.cs
- 254BC8804610A0969598C6545557636AAD6A54C6C21CEDB38ECB28EA803BC708  tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs

## Published baseline verification

Before preparing the candidate, ran `dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~AcademicYearTests|FullyQualifiedName~PersistenceTests' --nologo` on `22a8ece`. Exit 0. Passed 107, failed 0, skipped 0. xUnit duration: 5 minutes 12 seconds. This result covers the published baseline. The candidate tests were compiled and run separately with `.artifacts/intake-candidate`.
