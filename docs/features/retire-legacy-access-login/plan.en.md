# Implementation plan for retiring legacy Access login

[Business spec](spec.business.en.md) · [Technical spec](spec.technical.en.md)

## Approach

| Unit | Change | Criteria | Verification |
|---|---|---|---|
| T1 | Capture protected input fingerprints. Add retirement coverage through the existing lifecycle, migration and OpenAPI integration suites. Record expected failures from the old route, live familyless bearer and runtime OpenAPI. | AC-01 through AC-06 | Run focused tests on the unchanged backend. Check status, the reason for each failure, and stable results for already-correct renewable behavior. |
| T2 | Move shared fixture authorization and direct callers to the real current sign-in. Migrate specialized compatibility tests to their equivalent protected behavior. Seed historical rows for migration tests. | TC-02 through TC-06 | Exercise the existing accepted and denied paths including registration, activation, permission, JWT signature/lifetime, oversized ordinary JSON and logging safety. |
| T3 | Remove standalone issuance and authorization paths. Keep active renewable verification and logout and remove unused issuance forwarding. Update the Access runbook. | TC-01 through TC-06 | Run the locked suite. Check authenticated valid current requests, no standalone issuance, fail-closed disabled configuration, and retained history. |
| T4 | Retire the generated operation and its isolated result type. Migrate the CI contract job to the current sign-in and verify the related frontend transport tests. | TC-02, TC-04 | Runtime OpenAPI assertion, deterministic client regeneration, offline generation diff, frontend cutover tests and TypeScript checking. |

## Fixtures and transport

Keep standard test login over `https://localhost` with matching fixture-only renewal settings and per-request Origin. Supply a stable fixture epoch by default before applying explicit test overrides. Keep the shared protected client cookie handling disabled on TestServer as it is today. For tests that explicitly disable renewal, override both defaults. Direct malformed body and rejected credential cases must also set the matching Origin when they intend to reach binding or validation.

The ordinary Excel Kestrel fixtures currently listen on HTTP loopback. When the test concerns authenticated workbook transport, obtain the bearer from a companion HTTPS TestServer using the same disposable database, JWT configuration and epoch. Send the resulting bearer through the real HTTP Kestrel transport without changing production Origin rules. Where the Kestrel JSON parity test exercises login itself, use a test-owned HTTPS listener and a client that trusts only its ephemeral fixture certificate. Preserve the existing body-limit and invalid-credential assertions. Keep all grants, probes, listener options, and cancellation assertions in their original transport.

Create historical familyless records in disposable database fixtures without invoking the retired API. Existing JWT validity tests that need a stored session for an arbitrary digest seed an active renewable family and account stamp under the fixture epoch, rather than relying on rejected familyless rows. Preserve a trusted-token control and the unavailable-store test double.

## Test strategy and feasibility

The new feature locks the command below via its feature-specific `testCommandsByFeature` entry. Include the lifecycle suite, shared fixture, relevant runner files and explicitly affected backend/frontend test files in the feature test-input configuration. Use repository-root commands and isolated LocalDB fixtures.

```powershell
dotnet test tests/EYMManagement.Api.SessionLifecycle.Tests/EYMManagement.Api.SessionLifecycle.Tests.csproj --artifacts-path .artifacts
```

Run the exact existing configured commands for all active overlapping locks with the unchanged scope, unless QA approves a replacement candidate. Run the full main API acceptance project and separate Pagination, CatalogBulkDelete, Cutover and SessionReplacement projects through `dotnet test <project> --artifacts-path .artifacts`. The shared factory is also compiled by LessonScheduling. Evidence must capture actual exit codes and coverage, with no production database credentials. SessionReplacement HTTP baseline passed 10/10 against the unchanged backend.

Export the canonical OpenAPI from the configured Development API and regenerate with Orval. The live snapshot already includes attendance operations missing from the checked-in snapshot. Include the generated attendance contract refresh as a separately verifiable prerequisite unit and enumerate its exact file set from a baseline export before freezing Checklist scope. Inspect other live differences and reconcile any additional scope with Tech Lead. Preserve the full live and generated drift check and the API smoke verification. Run the applicable cutover and session replacement Vitest suites and TypeScript checking.

In the isolated CI job, configure Kestrel with a temporary localhost certificate with a matching subject alternative name, configure both renewal settings, and send the exact configured Origin on the current login request. Supply the temporary certificate to curl and Node certificate verification through their process-scoped settings. Keep the existing disposable SQL database and keep credentials in process environment.

Before Stage 6, preserve the before-state manifest from Tasks. After the independent Checklist, record red evidence before backend implementation and get the QA locks approved for the new tests and any affected existing locks. Check all saved approvals and locks before and after implementation. Only QA may approve a lock or a replacement. Keep the independent Converge handoff on the exact reviewed tested snapshot.

## Deployment and rollback

Move external consumers to the current HTTPS sign-in protocol and provision the existing renewal settings before new binaries receive traffic. Keep the release coordinated across instances because older binaries still accept standalone authentication. Preserve current JWT issuer, audience, signing key, account permissions, stored session history, and database schema. A rollback to old binaries could reopen the retired behavior and requires an explicit operational decision. No user-facing frontend redesign is in scope.
