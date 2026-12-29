# Kestrel sign-in fixture correction for retiring legacy Access login

This is a Stage 6 replacement candidate. The prior approved candidate and pre-implementation red evidence remain in [test-evidence.md](test-evidence.md). The acceptance criteria, test scopes and locked commands are unchanged.

## Reason to replace the lock

The first full regression run on the implementing backend detected two fixture errors. Some HTTP Kestrel caller setups still posted sign-in directly to Kestrel and received 403. Other HTTP Kestrel setups obtained a session bearer from the HTTPS companion configured with system time and then sent it to a target running an adjustable test clock. The target correctly returned 401 for the bearer. The failures occurred during authorization setup, before the affected workbook assertions could run.

The four affected test files now pass each Kestrel host to the shared companion sign-in helper, which reuses the target's TimeProvider. Both hosts still share the same disposable database, JWT settings and renewal epoch. The two remaining direct callers now use that helper. The Kestrel listeners, request probes, workspaces, permission assertions and body-limit checks remain unchanged. The correction does not change the production API.

## Executed verification

```powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~Unexecuted_result_releases|FullyQualifiedName~Real_Kestrel_enforces|FullyQualifiedName~Authorization_rejects_unread|FullyQualifiedName~Workbook_deadline_is_armed|FullyQualifiedName~Original_upload_budget_expires|FullyQualifiedName~Ordinary_Kestrel_JSON'
```

Exit 0 with `DOTNET_PROCESSOR_COUNT=4`. 14 passed, zero failed and zero skipped. The previously failing clock-controlled and plain HTTP authorization cases passed, together with the real HTTP and HTTPS body-limit controls.

Obtain fresh QA approval for all ten locks because each scope includes the shared factory and several include the more specific workbook fixtures. Use the unchanged commands and scopes. Rerun the exact locked and supplementary commands on the approved final snapshot for implementation evidence.
