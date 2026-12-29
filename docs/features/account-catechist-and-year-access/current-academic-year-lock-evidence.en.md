# Current academic year test-lock replacement evidence

The existing lock command remains dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts. The exact API candidate run recorded exit 0, 818 tests passed, zero failed and zero skipped. API and test inputs were copied from the verified final API candidate.

API log: EYMManagement.Api.Tests.final-candidate.log SHA-256 8C921B5E294AB2581A7E1326F1A3F4A44BDCEE68A415101C99B27FEC9F3C1BEB
Pagination log: EYMManagement.Api.Pagination.Tests.final-candidate.log SHA-256 E5E947887FDFBB4AF3C0FEE84E74AEF56907F988810FC1F90430801451670174. Eighteen tests passed without failures or skips.

The existing lock retains the LessonScheduling, Pagination and main API test scopes along with Directory.Build.props and global.json. Independent QA must verify the exact inputs and determine whether supplemental evidence is needed.

