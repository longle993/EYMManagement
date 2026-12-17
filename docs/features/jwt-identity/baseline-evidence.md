# Original application baseline

Git revision `4a45370bc2c23119a6cf62f9993ad8bc84384794`. No feature source or test edits had been made. The original scoped paths are preserved in `before-state.manifest.json` and its local snapshot.

Run from the project root with .NET SDK `10.0.405` and SQL Server LocalDB.

```text
dotnet test EYMManagement.sln --artifacts-path .artifacts
Passed!  - Failed:     0, Passed:    18, Skipped:     0, Total:    18, Duration: 1 m 27 s - EYMManagement.Api.Pagination.Tests.dll (net10.0)
Passed!  - Failed:     0, Passed:   465, Skipped:     0, Total:   465, Duration: 5 m 55 s - EYMManagement.Api.Tests.dll (net10.0)
```

Exit code `0`. Both test projects passed on the original opaque bearer application. This is intake evidence; the JWT red baseline and exact locked command are separate Stage 6 evidence.
