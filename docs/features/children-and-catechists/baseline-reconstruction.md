# Exact pre-feature file state

The original file presence and SHA-256 values are frozen in `before-state.manifest.json`. The comparison revision is `f19b34d2f78e91a850139d29157770e8a71e81cd`.

Eleven of the thirteen original files match the exact bytes of their Git blobs. `AuthorizationTests.cs` and `HttpContractTests.cs` had mixed line endings in the pre-feature checkout. Both were recovered under `.artifacts/workflow-evidence/children-and-catechists/before-exact/`, preserving their project-relative paths. The recovery aligned the original Git lines with the Stage 6 round 1 copies, retained the line endings of matching lines, and selected the endings of the five removed or revised lines by matching the pre-feature fingerprints. Normalizing those recovered line endings to LF matches the original Git blobs byte for byte.

| Recovered path | Verified pre-feature SHA-256 |
| --- | --- |
| `tests/EYMManagement.Api.Tests/Acceptance/AuthorizationTests.cs` | `F073110553F02F8679637DDAB78BBA77BDDFBFFBAAFE4A2ECEEECD2FD797B3` |
| `tests/EYMManagement.Api.Tests/Acceptance/HttpContractTests.cs` | `161576671FB1156542146775F967991B739B4E12254B87B0B12EDFD45999B8C9` |

The coordinator verified all thirteen existing files against their original SHA-256 values. The other thirty-two authorized paths were absent at baseline. No source or test file was edited during recovery.
