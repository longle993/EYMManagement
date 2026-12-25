Status: PASS

# Converge report — web-login-and-access (Round 1)

**Stage**: 8 (Converge) · **Mode**: Hard · **Role**: Independent `reviewer` · **Review skill**: `thermo-nuclear-review` / security-focused `code-review`
**Feature ID**: `web-login-and-access` · **Round**: `1` (of max 3)
**Checkout**: `D:\LongLe\Code\EYMManagement` (branch `frontend-foundation`)
**Converge chat**: `16bc9728-cad9-4eff-ae6d-9c2d5c2c4e09`
**Coordinator chat**: `6a95daf7-48b1-44d4-8c70-320cc68d60af`
**Checklist chat (Round 2 PASS)**: `44e1e0ea-38e4-4ac8-91ea-d952c5b23c7a`
**Author / fixing context**: `504427f5-c921-4cf3-9b13-a3a212e1d300`
Workflow-Snapshot-SHA256: D91C20A8A49CEEDCCCB0EC1426E69F98B86F35EAAA18FD5ABC7E00B8857494A9

## 1. Workflow, Fingerprint, and Lock Integrity

- **Artifact SHA-256 verification**: All 16 workflow artifacts listed in `handoff-converge.md` match their recorded SHA-256 fingerprints (`0` mismatches). `handoff-converge.md` SHA-256: `97C73949637455F0BCE32458D21451C46682C81FABCC65B466B724901503415F`.
- **Snapshot manifest verification**: All 75 authorized paths in `after-state.manifest.json` (`F85F5C76B1C98F039F18286BFEE3B265E761DB61BB36D9A1599C18B876C04D39`) match the live working tree byte-for-byte (`0` mismatches), paired with `before-state.manifest.json` (`FE48F3C35BCFCB6F695371D0070259AD8115780F0E65DE5DAAACEAD5FA9B2B35`).
- **`Verify-Workflow.ps1` checks** (portable `pwsh.exe`):
  - `CheckMode web-login-and-access`: PASS (`mode=hard`, `phase=converge`, `legacy=False`).
  - `CheckApprovals web-login-and-access`: PASS.
  - `PreviewSnapshot web-login-and-access -Evidence docs/features/web-login-and-access/implementation-evidence.md`: `D91C20A8A49CEEDCCCB0EC1426E69F98B86F35EAAA18FD5ABC7E00B8857494A9`.
  - `CheckTestLock web-login-and-access`: PASS.
  - Prior test locks (`catalog-excel-openapi-followup`, `catechist-classroom-excel`, `excel-import-export`, `jwt-identity`, `lesson-scheduling`): all 5 PASS.
- **Test evidence verification**: `docs/features/web-login-and-access/test-output.log` (`6386E9B6F7273932A1536141E624D037ECFB3C3ECE63A27D6785068A56E3360A`) is bound to `Workflow-Snapshot-SHA256: D91C20A8A49CEEDCCCB0EC1426E69F98B86F35EAAA18FD5ABC7E00B8857494A9` and records exit code `0` across 11/11 API `WebAccess` tests, TypeScript check, ESLint, Vite production build, 97/97 Vitest tests (32 files), 46/46 dev Playwright Chromium tests, 1/1 production Playwright showcase isolation test, and OpenAPI client check (85 generated files).

## 2. Security & Specification Review Summary

Review method: Direct file-by-file inspection of the authorized backend, OpenAPI/generated client, web transport/proxy, session/routing, admin workspace, dashboard/catalog gating, and test files against `spec.business.en.md`, `spec.technical.en.md`, `plan.en.md`, and `workflow/modes/HARD.en.md#converge-review-rules`.

- **Credential, token, and PII protection (No RED FLAGs)**:
  - `GET /api/access/me` returns only `{ username, isAdministrator, permissions[] }`; `GET /api/access/users` returns only `{ id, username, roles: [{ id, name }] }`; `GET /api/access/roles` returns `{ id, name }`; `GET /api/access/roles/{roleId}` returns `{ id, name, supportedPermissions[], grantedPermissions[] }`. No password hashes, security stamps, emails, or phone numbers are exposed.
  - `Program.cs` logs only static `RouteTemplate(context)` (no raw paths, query values, target IDs, bodies, or Authorization headers). `AccessAuthorization.cs` disables `IdentityModelEventSource.ShowPII` and `LogCompleteSecurityArtifact`.
  - `accessSession.ts` keeps `token` and `deadlineMs` in private closure state, excluded from `PublicSessionState`, URLs, `localStorage`/`sessionStorage`, props, and query keys. `LoginPage.tsx` and `AccountCreateDialog.tsx` clear password values on submit, close, and unmount. `AccountsWorkspace.tsx` keeps search text out of URLs. `accessService.ts` maps all errors to static Vietnamese messages without leaking raw Axios or backend problem text.
- **Redirect rejection at Fetch and Vite proxy boundaries**:
  - `src/services/http.ts` enforces `adapter: "fetch"`, `fetchOptions: { redirect: "error" }`, and `maxRedirects: 0` on all `/api/access/*` requests (and via explicit `rejectRedirects: true` in `accessService.ts`).
  - `vite.config.ts` validates `EYM_API_BASE_URL` to `http:`/`https:` origins, configures `/api` with `followRedirects: false` and `selfHandleResponse: true`, and intercepts any `3xx` upstream response with `502` (`Cache-Control: no-store`, `code: "upstream_redirect_rejected"`) without forwarding `Location`.
  - Verified by `access-redirect.spec.ts` for both `307` and `308` on synthetic login and account-creation POSTs at both browser and proxy boundaries with zero requests reaching the redirect receiver.
- **`Cache-Control: no-store` policy**:
  - `Program.cs` registers an early `OnStarting` hook for `/api/access` and `/api/access/*` before `CatalogProblemHandler`, `UseStatusCodePages`, `UseAuthentication`, and `UseAuthorization`, ensuring `Cache-Control: no-store` on all success, challenge, and error responses. Verified in `AccessMeTests` and `AccessAdminReadTests`.
- **Authorization boundaries, `isAdministrator` independence, and target-role persisted grants**:
  - `GET /api/access/me` requires `AuthenticatedPolicy` (explicit JWT Bearer) and derives `accountId` strictly from `ClaimTypes.NameIdentifier` (no account selector). All admin reads and writes require `AdministratorPolicy`, validated at startup by `AccessAuthorization.ValidateEndpoints`.
  - `AccessReadStore.GetMeAsync` evaluates `isAdministrator` via `policy.IsAdministratorAsync` independently of catalog grants and reuses `AccessPolicyReader.EffectiveGrantPairs` (shared active-state join with `HasGrantAsync`), deduplicated and intersected with `CatalogPermissionKeys.Pairs`.
  - `AccessReadStore.GetRoleDetailAsync` queries `Permission` directly for `grant.RoleId == roleId` so target-role persisted grants are reported independently of the viewing Administrator's effective grants.
- **Unresolved role-write read-only lock**:
  - `RolePermissionsPanel.tsx` marks a role unresolved via `session.markRoleWriteUnresolved(roleId)` on ambiguous write failures (`unavailable` / non-`AccessServiceError`), renders the Vietnamese unresolved `role="alert"` notice, disables all toggles for that role, and short-circuits `togglePermission`. State lives in `WebAccessSession.unresolvedRoleIds` per session generation, persists across role and route switches, and is never cleared by subsequent reads.
- **Session generation isolation and unauthorized query suppression**:
  - `App.tsx` recreates `QueryClient` and remounts `DemoDataProvider` per `state.generation` and clears the prior `QueryClient` on cleanup. `accessSession.ts` increments `generation` before aborting `sessionAbort` and discards late/obsolete results and stale `401`/`403` errors.
  - `AccessBoundary.tsx` withholds protected descendants while signed out, verifying, unavailable, or unauthorized so unauthorized leaves start zero resource queries. `DashboardWorkspace.tsx` gates every summary query via `enabled` on its required `VIEW` key(s), filters `Hoạt động gần đây` by item source, and renders a neutral home with `Đăng xuất` for zero-grant accounts.
  - All 7 catalog workspaces gate both toolbar controls and action callbacks by exact permission keys and visibly display `Dữ liệu mẫu`.

## 3. Acceptance Criteria Coverage

| Criterion | Status | Evidence |
| --- | --- | --- |
| AC-01 | Verified | `AccessMeTests`, `access-auth.spec.ts` (permitted deep link restore, forbidden deep link denial with home link, invalid `returnTo` fallback, zero-role home with sign-out). |
| AC-02 | Verified | `login-page.test.tsx`, `access-service.test.ts`, `access-redirect.spec.ts` (validation, generic rejection, retryable service failure, double-submit guard, redirect rejection). |
| AC-03 | Verified | `access-session.test.ts`, `access-auth.spec.ts` (memory-only token, expiry, reload, independent tab, Back after sign-out, generation-guarded late response, 401 vs 403). |
| AC-04 | Verified | `AccessAdminReadTests`, `access-admin.spec.ts` (Administrator-only reads/writes, non-admin with catalog grants denied at API, menu, and direct URL). |
| AC-05 | Verified | `AccessAdminReadTests`, `admin-accounts.test.tsx`, `access-admin.spec.ts` (zero-role creation, duplicate 409, idempotent confirmed assignment, password cleared and never displayed, search absent from URL). |
| AC-06 | Verified | `AccessMeTests`, `AccessAdminReadTests`, `admin-roles.test.tsx`, `access-admin.spec.ts` (target-role persisted grants, `supportedPermissions` matrix, `isAdministrator` independence, unresolved-write session read-only lock across role changes). |
| AC-07 | Verified | `dashboard.test.tsx`, `access-permissions.spec.ts` (`CLASS:VIEW`-only controls, hidden unauthorized groups/widgets/queries, demo labels, exact action callback guards). |
| AC-08 | Verified | `AccessMeTests`, `access-permissions.spec.ts` (same-session multi-role grant union, access retained after first revoke, removed after last revoke without re-login). |
| AC-09 | Verified | `access-auth.spec.ts`, `AccessBoundary.tsx`, `LoginPage.tsx` (safe loading/retry/sign-out on unavailable `/me`, protected content withheld, no fictional admin data substituted). |

## 4. Findings

- **Security RED FLAGs**: None.
- **Blocking findings**: None.
- **Non-blocking findings**: None.

```json workflow-closure
{
  "status": "pass",
  "blockers": [],
  "round": 1,
  "checklistChat": "44e1e0ea-38e4-4ac8-91ea-d952c5b23c7a",
  "convergeChat": "16bc9728-cad9-4eff-ae6d-9c2d5c2c4e09",
  "coordinatorChat": "6a95daf7-48b1-44d4-8c70-320cc68d60af",
  "authorChat": "504427f5-c921-4cf3-9b13-a3a212e1d300",
  "reviewTarget": {
    "kind": "snapshot",
    "before": {
      "path": "docs/features/web-login-and-access/before-state.manifest.json",
      "sha256": "FE48F3C35BCFCB6F695371D0070259AD8115780F0E65DE5DAAACEAD5FA9B2B35"
    },
    "after": {
      "path": "docs/features/web-login-and-access/after-state.manifest.json",
      "sha256": "F85F5C76B1C98F039F18286BFEE3B265E761DB61BB36D9A1599C18B876C04D39"
    }
  },
  "snapshot": [
    {
      "path": "workflow.project.json",
      "sha256": "384368152D791257433E0CFBED8F2DF1914305A188DCFE34D88D80F4924A01A8"
    },
    {
      "path": "src/EYMManagement.Api/Program.cs",
      "sha256": "B563637B6E2979483E21EAA7786966A39A1EE8AD4674D85BD8FB6AFFCFE0979F"
    },
    {
      "path": "src/EYMManagement.Api/Security/AccessAuthorization.cs",
      "sha256": "1068264155E0066BF507554E7DFBB37E18CA9B3C6500A41DFD59A53FB9104D0C"
    },
    {
      "path": "src/EYMManagement.Api/Access/AccessEndpoints.cs",
      "sha256": "8029768A3AC50C41AA5D3E55770DC869DA2A691BC38638742AED597FF6566D63"
    },
    {
      "path": "src/EYMManagement.Api/Access/AccessRequests.cs",
      "sha256": "7271B8F2EAE4AE21B90A8ED141781C4B0B138C57190CF9C892BA1083B619389E"
    },
    {
      "path": "src/EYMManagement.Application/Access/AccessContracts.cs",
      "sha256": "538FF964A645E8353E61EBABC41A4232DDCD7EFEC735EC2090EA10E31C620271"
    },
    {
      "path": "src/EYMManagement.Application/Access/AccessUseCases.cs",
      "sha256": "ABDFAFD8FD341365A4BE1A12090CD83370DFEB320D05636E8C48877B8C793F98"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs",
      "sha256": "28B8E80E7C47C5904B384234E8FEDD0B7F7162905697E8F958B288DEF48E92E3"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Access/AccessReadStore.cs",
      "sha256": "F41BB9A4F61E7CD72BC50A1939AC9ED2EDE0D84F450C6790DF928ECC8DF12092"
    },
    {
      "path": "src/EYMManagement.Infrastructure/DependencyInjection.cs",
      "sha256": "F8EAA717C26A4BA613565D3A9442B75AB51E959A81D94E7D6A0C4275CC1DF10B"
    },
    {
      "path": "src/EYMManagement.Web/openapi/v1.json",
      "sha256": "68C746FEDFB99C7A42012A142F5ED9FF2F100198E801F945974640AEFDB52861"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/access/access.ts",
      "sha256": "1B8AF55434EA4D54E6850B4D930A9E2E4F23B76A09CD7E5792AEAF0D90220EE4"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/index.ts",
      "sha256": "5EC74D41A1E5C4CB52B7285777CD5969A82BCC58B64F94A4A923B900A6F04B8D"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/accessMeResponse.ts",
      "sha256": "07770622396BA4D595058B716A4FE0AAA02D578FA35D054FAF7856123FD8A6C4"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/accessPermissionDto.ts",
      "sha256": "AE5ACF7EEC3E8945D0BF8DBD1669B8388563ECBD6751D42D7B854F295053EC7C"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/accessRoleSummaryDto.ts",
      "sha256": "E9BC4FF2374BA42D0FD86E9B87EE54669B3C0E5E1B703CB001605F340BD918F7"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/accessRoleDetailDto.ts",
      "sha256": "7310AC18431FB4C96AD20584585A19F69BD682FFAD4E799822AFB24C0FD94F89"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/accessUserSummaryDto.ts",
      "sha256": "BE180C5A5078EDDE8555722E3FCCA490DC88632252CA4883A66EBB05A4A80213"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/pageFilteredOfAccessUserSummaryDto.ts",
      "sha256": "B8A6939D01FF1CC5E7F57664BFFD438CC585E767D07401F8FA97ED65DB9B06D2"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/pageFilteredOfAccessRoleSummaryDto.ts",
      "sha256": "C86414C9B1BEED6D415593F4356B94904C628F6D04887F447C88BB7EEBB88CE0"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/getApiAccessUsersParams.ts",
      "sha256": "FE23D530CA6494391978E6887643E167D9FD56BC8EC38B14F0CAB903BE2D0472"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/getApiAccessRolesParams.ts",
      "sha256": "AF9170F1D48EE340F682AF2189C0E9A09C16F9EA34D8B8D6310125A68348494B"
    },
    {
      "path": "src/EYMManagement.Web/src/services/http.ts",
      "sha256": "A69D36605F2A852646843E59CCB62444D31E42A3921A24FCF8FDB09BD9835B88"
    },
    {
      "path": "src/EYMManagement.Web/vite.config.ts",
      "sha256": "C9A08F59740D7467351DBE456C5EE0FDF5B3FCD8F63C12A9FA1CC6D89579738E"
    },
    {
      "path": "src/EYMManagement.Web/src/App.tsx",
      "sha256": "D76F41D2B7B9F5E6743711C8BB3B9BA6B10D16161B7D3F7EFD220511A1C41946"
    },
    {
      "path": "src/EYMManagement.Web/src/routes/index.tsx",
      "sha256": "D7D1CD91ADD2C98A0E7C23BE4C6ED822839725CA341E612325190428F35FB876"
    },
    {
      "path": "src/EYMManagement.Web/src/layouts/WorkspaceLayout.tsx",
      "sha256": "4F051811EB68591A50B2F8C242650096B7B7A071CEE24ED3E6C46452430B940B"
    },
    {
      "path": "src/EYMManagement.Web/src/components/navigation/WorkspaceHeader.tsx",
      "sha256": "12880C671FA378CE13C6CE46A975805220AE1C9922669F2CAC97BBE42DEF3E54"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/accessTypes.ts",
      "sha256": "13F6DE712E4B0257F697540BDD3F47165578B3F7CEB3399B404242978B53C58A"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/accessSchema.ts",
      "sha256": "D57C3DA23B1D6A83E30FB1113CF14E202F4220825ED3A935E0FA728B0A7F38C2"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/accessService.ts",
      "sha256": "EDD9EBBB42511C1DACC31606A456C2F844F35E88CFEC618EE12AE47305C21295"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/accessSession.ts",
      "sha256": "EEF450119CF6842A29F67997960B0E34A2F7D73BBBD103CC61D4BC97442F6235"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/permissions.ts",
      "sha256": "A35F978CA18136DD67995C57F6386AB09DAF583DEA6ABAB82D9E2C88AB64D5AE"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/AccessProvider.tsx",
      "sha256": "FF46DD082E10615B0B0EF63B35FA152187F9390ADB61A6C1E4BCA6F5138793E7"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/AccessBoundary.tsx",
      "sha256": "22D9AD88577702361763AB8D4547FA0272CDF18F6A944B52B6B0121290AE3C2E"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/LoginPage.tsx",
      "sha256": "F5145C31CE2C39C94D7A9848C655F914D31379871F4F96DF1ABF4DB89F328710"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/AccountsWorkspace.tsx",
      "sha256": "7294D75373B7A718A705431749A6221ABC79D8B464315F7E9E98CC39F912B55E"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/AccountCreateDialog.tsx",
      "sha256": "00C2C7B1083FEEFAA72EA07789D8FAABCD2BFD548D5383CBF439B94778EBFB92"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/AssignRoleDialog.tsx",
      "sha256": "E412E8B407699C811C541399D758EE710BE19736CAD4CAD4ED0AF6CF37BBBE25"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/RolesWorkspace.tsx",
      "sha256": "73209C449426AD9154209A5C7FAD853BA3327F1C02522A30519BCEB8735FB201"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/RoleCreateDialog.tsx",
      "sha256": "B22688777711D1FFCE206CBEF87729307E87A0E095E800DF1639FA3B37FC12ED"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/RolePermissionsPanel.tsx",
      "sha256": "8C365CDA28AB9878C4966B84DAC849D3D0AA3E3D8E4D15DF9AE03C3B45B58BAF"
    },
    {
      "path": "src/EYMManagement.Web/src/features/access/index.ts",
      "sha256": "3E649CECBB2B9913CCF0BE0BE923ACA1F1C6178B0B23D2934B1ECA486E78F117"
    },
    {
      "path": "src/EYMManagement.Web/src/pages/LoginPage.tsx",
      "sha256": "36D7D94146858A08620DF2B4FC6C7B74E0EEAF1284578268361D6DF97459A1A6"
    },
    {
      "path": "src/EYMManagement.Web/src/pages/AdminAccountsPage.tsx",
      "sha256": "1A1144B13334D078A61184A93E21EB6FDE6131FD2179EC6C1A991A69DB3D8479"
    },
    {
      "path": "src/EYMManagement.Web/src/pages/AdminRolesPage.tsx",
      "sha256": "136B2C39392E007B4BB5D244899914BEF9DC393F825BA4E97EA43E0E8EAECEA4"
    },
    {
      "path": "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
      "sha256": "82517857C5BECA1851A07CF5246DDFAD9DF55C5655377053DE9D3396BE2E66FF"
    },
    {
      "path": "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx",
      "sha256": "D2783C782FC48F2AC3F6F4839A4C7F2E007E2D20EE9878B64B0160CC2FF24E88"
    },
    {
      "path": "src/EYMManagement.Web/src/data/mocks/dashboardFixtures.ts",
      "sha256": "B39A78E786FCD1D585831DE5C3EFF754C4880F408229022D0EDCBE47099E1982"
    },
    {
      "path": "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
      "sha256": "D459829F734B42692AC68A702BB9499600EDE3F20DFD4475CD1C23987AC97E6C"
    },
    {
      "path": "src/EYMManagement.Web/src/features/catechists/CatechistsWorkspace.tsx",
      "sha256": "4D8861F83EDF9E7E8C988DF575585B9DF5A595E195D413A5D98E8D6B2DF04BCC"
    },
    {
      "path": "src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx",
      "sha256": "0699DA8D7480EBE0550A0FF43DB0DCE747DF658F8A7C9886EB57BA467A4A0875"
    },
    {
      "path": "src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx",
      "sha256": "FE886D0F8DD7F5FF0AF62EA2F1546AC91A9D4EDD5272E050355033758DBC460C"
    },
    {
      "path": "src/EYMManagement.Web/src/features/divisions/DivisionsWorkspace.tsx",
      "sha256": "5F8AF0DD0638A8D836E959ACA1C215A401601CA88D09D1EABC4564B2C9551BBB"
    },
    {
      "path": "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentsWorkspace.tsx",
      "sha256": "45ECC54498EC6940B26B88EBFC44494FFA5ED5793FBBDB5686D449983EF8BF1D"
    },
    {
      "path": "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
      "sha256": "AE985EBB88389531C73DAF377979E9C6875861BE6471D5C9FB5928C36FEBADA4"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/WebAccess/AccessMeTests.cs",
      "sha256": "C09D3EA6EE68CDB90489C809EB991DDB08462C0DDCF93AE532690EF632B0F289"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/WebAccess/AccessAdminReadTests.cs",
      "sha256": "7A79EEB20AC08E75ED4F078BFDB37EDA3173062628617B8315E2575797918ACB"
    },
    {
      "path": "src/EYMManagement.Web/tests/fixtures/render.tsx",
      "sha256": "8F8EA0903B0CA268CD48542DCE67CED67D7FFA100B4CF68D40546AB9E00386BB"
    },
    {
      "path": "src/EYMManagement.Web/tests/fixtures/browser.ts",
      "sha256": "47792F8322B0AC06024D94926BC0786B0B7A25268E84BCAD3217BBDBB3C2642B"
    },
    {
      "path": "src/EYMManagement.Web/tests/unit/access-service.test.ts",
      "sha256": "1D88FB1A6E69432184F4E5F2B8D9BB3179C80D398FF316888C190E5576CDBF6E"
    },
    {
      "path": "src/EYMManagement.Web/tests/unit/access-session.test.ts",
      "sha256": "702B106839FF7D3DFA487D967DC71EEB9A775D658BC2DF0B79B868E6CD0EE2EF"
    },
    {
      "path": "src/EYMManagement.Web/tests/component/login-page.test.tsx",
      "sha256": "12EC4B84546F233DE6F8D56E2EADE3B7D6BFC75857A317EBD61AF490E71441AA"
    },
    {
      "path": "src/EYMManagement.Web/tests/component/admin-accounts.test.tsx",
      "sha256": "DF5A43BDA2C858325C28037FD43329C0BD04747AABC1B58615490504CC81B58C"
    },
    {
      "path": "src/EYMManagement.Web/tests/component/admin-roles.test.tsx",
      "sha256": "4BE29FD902A50A2C19B7DBDBFBD280824EF2FAFAEF0D8D0757270239A08FE5C7"
    },
    {
      "path": "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
      "sha256": "37BA9EBBDD6715E8F56FC0088A717425963A425033E66E102C33BF0257514812"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/children.spec.ts",
      "sha256": "B4B2BD6976AC2F6FB32A6FA00D8F189FC13DFFBFCB71397FB62C78181EC9EB74"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/classrooms.spec.ts",
      "sha256": "4372E17DDA2164D348068DCA59CF5F173C43EBBA2D95B18FC86DB8FCBE9BB847"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/catechist-assignments.spec.ts",
      "sha256": "881C85F9639A945A2171E5584AA13F18E75AAC9D5B721E34D86597B5DD23070D"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/navigation.spec.ts",
      "sha256": "392CF7956D08BE216EE05F760D83D5C8152FA7BE40D8AF3FA390957EC3A97C30"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/showcase-production.spec.ts",
      "sha256": "DB3308CFBB452A31636D913001E449609526F5FBA85BB7520A48FE13AF54A62D"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/access-redirect.spec.ts",
      "sha256": "08DBDBE48C1E25A62ADA771BE4FAEDDE2EE8934FFF45BC9E407B7C36A9B1CF74"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/access-auth.spec.ts",
      "sha256": "AF124F75995A962DF9EA3E08B7789DBB66975BCB662C3F73F894CC191ED82344"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/access-admin.spec.ts",
      "sha256": "6C2FE78606B63560EE201A977ADAE1EDB27A077789D98E9A6E68AFECAB76DDA8"
    },
    {
      "path": "src/EYMManagement.Web/tests/e2e/access-permissions.spec.ts",
      "sha256": "E57A04CAE4EC6D9D949F8FC4E0FEC3DA758ED9EB319D6A58D015FFFAE3E7F53F"
    }
  ],
  "artifacts": [
    {
      "path": "docs/features/web-login-and-access/spec.business.en.md",
      "sha256": "89DCF56C5980D2A69EE27B7ACDCD3CB602ADFD06AEE02AA988A7713F43470267"
    },
    {
      "path": "docs/features/web-login-and-access/spec.technical.en.md",
      "sha256": "3E0DF40A38418689DF78AC8970F0F99AFBDE7E47F209A95DE400BB28E13724BD"
    },
    {
      "path": "docs/features/web-login-and-access/plan.en.md",
      "sha256": "6CE72EBF242D421F44FCA68727F8600611E7DEDFE5AF4271510757FD1527D4B2"
    },
    {
      "path": "docs/features/web-login-and-access/analysis.md",
      "sha256": "46AA0EBDC8B6DCB520BA53198427ED6ADC18DB57DFF9B661C8CC4FD8F21A2C49"
    },
    {
      "path": "docs/features/web-login-and-access/tasks.md",
      "sha256": "A501B9B05C178128E658EC9421AA24337DFB6FEB5AED0E6D6406D41428B8E129"
    },
    {
      "path": "docs/features/web-login-and-access/handoff-checklist.md",
      "sha256": "3A5EBE711DE4616F75712C53B66123C3ACA9363233A37E6286AC9B448CD335D0"
    },
    {
      "path": "docs/features/web-login-and-access/checklist-report.md",
      "sha256": "D464B4B34D313A358974C3530AD3271A29ECA302AB51518627BFDDD10FDADE4C"
    },
    {
      "path": "docs/features/web-login-and-access/handoff-converge.md",
      "sha256": "97C73949637455F0BCE32458D21451C46682C81FABCC65B466B724901503415F"
    },
    {
      "path": "docs/features/web-login-and-access/implementation-evidence.md",
      "sha256": "1C51FC211159B404A3C06618D0DA9613440172F6DE2C5427B80417D4AD973CAB"
    }
  ],
  "test": {
    "command": "node -e \"const {spawnSync}=require('node:child_process'); const r=(c,a)=>spawnSync(c,a,{stdio:'inherit',shell:process.platform==='win32'}).status; const api=r('dotnet',['test','tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj','--artifacts-path','.artifacts','--filter','FullyQualifiedName~EYMManagement.Api.Tests.WebAccess.']); const web=api===0?r('pnpm',['--dir','src/EYMManagement.Web','test:acceptance']):1; process.exitCode=api===0&&web===0?0:1\"",
    "exitCode": 0,
    "evidence": {
      "path": "docs/features/web-login-and-access/test-output.log",
      "sha256": "6386E9B6F7273932A1536141E624D037ECFB3C3ECE63A27D6785068A56E3360A"
    }
  }
}
```
