Status: PASS

# Catechist QR attendance · Independent Converge review

Hard Stage 8, Codex profile, round 2. The independent reviewer used the [named reviewer role](../../../.codex/agents/reviewer.toml) in [QR attendance · Independent Converge round 2](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:6d9287208a2a3cf47867d3d20bdcbe9c88aad33ac5afacbb1115ac9d24ddbb86), a fresh project chat distinct from the coordinator and round 2 fixer, the original Checklist and generated-scope follow-up, and the round 1 reviewer.

Workflow-Snapshot-SHA256: 93E05D04DD4BC41486E7300E11A0A5CC1B067DBBF2F8CB6FC6BF09ABE92EF342

## Reviewed scope

I verified the handoff SHA-256 `683C6B7ED73B2D3E21DE912D4776905FDF1BBD6D3CB176AD506746F11B220EB0` and all 24 frozen artifact fingerprints. Each protected directory matched its complete manifest and the 111 unique authorized Tasks paths, with 109 present files and two explicit absences per round. The round 1 manifest reproduces the archived review's snapshot digest `7E4B04A57EDFE8540A9FA0E98892910E6099A356684B24B442DADC8C2E85C299`. The round 2 manifest also matches the live checkout and the pre-run digest input. The only differences are the two authorized C# files. Both patch comparisons produced no whitespace diagnostics. I used the existing Graphify index for the error-handler boundary and inspected the QR source directly because the index lacks the changed symbols. [Round 1 manifest](converge-after.json) · [Round 2 manifest](converge-after-round-2.json) · [Archived verdict](converge-round-1.md)

## Finding disposition

| Finding | Criteria | Independent verification |
| --- | --- | --- |
| CV8-01 · Verified fixed | TC-10, AC-02 through AC-05. Also rechecked TC-02 write entry points and the TC-04 self-image caller. | The protector creates an encryptor for each persisted key before running the readiness probe and treats load failure as unavailable. Issue and reissue check readiness before writes. Staff and linked-account rendering use the same protector, and the personal route still derives identity from the live account link. The focused HTTP rerun returned `503 qr_render_unavailable` for issue, reissue and staff image render with the predecessor certificate omitted. It compared the encrypted ring byte for byte, recovered the same issued PNG after restoration, and confirmed the pending catechist still had no code. Digest scans and workbook preview and confirmation passed during the outage. The rerun also passed valid rotation with the retained certificate, pre- and post-rotation rendering after restart, binary rollback, and rejection of the shared import ring. [Protector](../../../src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrPayloadProtector.cs#L207) · [Write callers](../../../src/EYMManagement.Infrastructure/Catalog/CatechistQr/SqlCatechistQrStore.cs#L93) · [Self-image caller](../../../src/EYMManagement.Infrastructure/Catalog/CatechistQr/SqlCatechistQrStore.cs#L299) |
| CV8-02 · Verified fixed | AC-03 and TC-03. Also rechecked AC-21 export handling. | The renderer wraps complete labels to fit the card, including long words at grapheme boundaries, reduces the font to the 8-point floor when needed, and preserves the QR geometry and quiet zone. The focused HTTP rerun extracted both complete long Vietnamese names with distinct given names and raster-decoded each printed QR to the same value as its issued PNG. A deliberately oversized label produced `422 export_capacity_exceeded` and the original PNG remained byte-identical. The export still assembles its ordered selection from one read, preserves row skips, and applies the existing 8 MiB guard before base64 encoding. [Renderer](../../../src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrRenderer.cs#L73) · [Export caller](../../../src/EYMManagement.Infrastructure/Catalog/CatechistQr/SqlCatechistQrStore.cs#L243) · [Problem mapping](../../../src/EYMManagement.Api/Errors/CatalogProblemHandler.cs#L78) |

I verified the frozen rollout log and its zero exit marker, read the assertions in the rehearsal and PDF helper, and independently reran the same disposable HTTP rehearsal. All nine checks passed with exit 0. The rerun used the Infrastructure assembly with SHA-256 `4324DE2ACFEABFD8B68D7B3EDB9F3AC81F4FFE41D310C60C15AA19EB3C9163AF`, which matches the assembly in the locked main API test output. The linked-account image failure path was traced in source, with the staff image path exercised directly. The extreme-label probe covers layout capacity. The 8 MiB byte-size guard was verified by source inspection. [Frozen rollout log](../../../.artifacts/qr-final/converge-round-2/rollout.log)

## Gates and locked run

- `CheckMode` confirmed Hard at Converge. `CheckApprovals` and all 12 feature `CheckTestLock` checks passed. The QR lock still points to the approved concurrency-barrier baseline, digest `B748107E92568E4CA85B502CD4D22E5FB686651D5A46C2D181B5077D68D1F61B`. Both Checklist verdicts and the previously resolved C5-01 through C5-03 carry forward against the unchanged scope and locked tests. The unaffected criteria and preliminary scan-commit and scanner-session findings carry forward from the archived review. [Checklist](checklist-report.md) · [Generated-scope follow-up](checklist-generated.en.md) · [QA approval](test-review-barrier.en.md)
- `PreviewSnapshot` reproduced the digest above. The feature configuration, QA lock, runner and run record all specify `node scripts/verify-catechist-qr-attendance.mjs`. I independently verified the recorded execution, including the zero exit marker, the matching digest at the start of the raw log, and the raw log SHA-256 `5E2D7154E209A0A6131B78BD4C8420D84B262BABBF154244CB5A18BE926D3002`. Its results are 896 API tests (835 + 20 + 18 + 23), 139 web unit and component tests, 68 browser acceptance tests, a production web build and two authenticated browser scenarios. [Locked run record](../../../.artifacts/qr-final/converge-round-2/locked-result.en.md) · [Raw log](../../../.artifacts/qr-final/converge-round-2/locked-verification.log)

Both findings are closed for the reviewed candidate. The coordinator owns archiving and `CheckClosure`.


```json workflow-closure
{
    "status":  "pass",
    "round":  2,
    "blockers":  [

                 ],
    "checklistChat":  "t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:eed933419d698adbd46ef37c9f05dfd8cd3691f56d890d034a3ce9504d3e896c",
    "convergeChat":  "t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:6d9287208a2a3cf47867d3d20bdcbe9c88aad33ac5afacbb1115ac9d24ddbb86",
    "coordinatorChat":  "t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/56140dce-67ad-4375-90d1-6eef2434a87c",
    "authorChat":  "t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/56140dce-67ad-4375-90d1-6eef2434a87c",
    "reviewTarget":  {
                         "kind":  "snapshot",
                         "before":  {
                                        "path":  "docs/features/catechist-qr-attendance/converge-after.json",
                                        "sha256":  "A030DEB1576CBD57D84623F9F198FCA5F752128E6D9251BAACD4FDE42A4E7D3F"
                                    },
                         "after":  {
                                       "path":  "docs/features/catechist-qr-attendance/converge-after-round-2.json",
                                       "sha256":  "518FB3B4BA9839F609E502751832EC394B0ECF3719B2A238B3F1F26A87093622"
                                   }
                     },
    "snapshot":  [
                     {
                         "path":  "scripts/verify-catechist-qr-attendance.mjs",
                         "sha256":  "73DABAF98445585574F56A7444907FCABCCF68D0500DF6A2B4BE28D07FDC10C0"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Access/AccessEndpoints.cs",
                         "sha256":  "8CB6ADFABD8FD1BB500BB13EB90697735F123A5C2EA28589CA08673581A30726"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Access/CatechistQrAccessEndpoints.cs",
                         "sha256":  "79D79C42E277DD1CCF3376B8163936205DE39A26E6506F99629FD701DD7AB7EF"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/CatalogEndpoints.cs",
                         "sha256":  "C4E9C302BA5EDC96241F34B67FDEB01301246742F2F2826448D3AFE8DF9D08C7"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/CatechistQr/CatechistQrEndpoints.cs",
                         "sha256":  "980F32C26731F8D43C167CCF084986156565E7939C1E860F6631FA77FE4AB3AC"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleEndpoints.cs",
                         "sha256":  "3778B6A4CFF9016FA0C79764920CF9137ACCE7B22BD79A06DDDA4D4506EBE242"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleRequests.cs",
                         "sha256":  "4D4B42612C4BD50D32FB56CD5A2F998353F3927B7992BAF8C427011A024CD3C9"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Catalog/QrAttendance/QrAttendanceEndpoints.cs",
                         "sha256":  "969E34E00CC9C2D6E1525824810839C8A3646C0B06F39DDC1D25B40130D81184"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
                         "sha256":  "B93C1AE98AE4AB48C546568D8107BAA25EED09A55A4172AEFDD00286A056D19C"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Program.cs",
                         "sha256":  "FFDF3BD1B0918506DF69A50DB87E334734EBA969A3B18D4C4D41E27316A9827C"
                     },
                     {
                         "path":  "src/EYMManagement.Api/README.md",
                         "sha256":  "925E0B85057C5DA2146F483F209F8E33D39C55FE46F3FC7E8E1C669E3717FF41"
                     },
                     {
                         "path":  "src/EYMManagement.Api/Security/AccessAuthorization.cs",
                         "sha256":  "95CAC4F312EBE0EE3970DAB4E1A8AAA319961D4CA5DF4D48BE91D5E41DC1FC19"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Access/CatalogPermissionKeys.cs",
                         "sha256":  "E669FD3D543587473B30E91F60795B783D30D1F5B8936981B70C3CB8AB863875"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/CatechistQr/CatechistQrContracts.cs",
                         "sha256":  "DDE468319524EF0F23A392FC81915B1434A779F5CDDD3D1EB3C44AA74E08441D"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/CatechistQr/CatechistQrHandlers.cs",
                         "sha256":  "D043C6B3DE58DDBA1596F92DCECA6526B674F85F9F1FCD264C5301353D5BA436"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleCommands.cs",
                         "sha256":  "EBA0B19229E076789E97AF0E9D314A90C8B4D1898B177B778F70FB951563D11C"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
                         "sha256":  "C9B9926127391850FA05730E89333FD8896ABC350DD2D439E35F7359F1408709"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleQueries.cs",
                         "sha256":  "9C7C6ADB99A3203F87DBFED6747ECC43B59181B77322F59552D6427D095ACF81"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/QrAttendance/QrAttendanceContracts.cs",
                         "sha256":  "BE480E1177A7D2F1D4FC8F3FBCA989BCD287F71F09692A5A8E3C15D8B4A2FD09"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/QrAttendance/QrAttendanceHandlers.cs",
                         "sha256":  "ADD9475D53144FE51DB527A24E6B5DFBF13C51D843E95311B94C79AA6595783C"
                     },
                     {
                         "path":  "src/EYMManagement.Application/Catalog/QrAttendance/QrAttendanceWindow.cs",
                         "sha256":  "32637D15423D827F1E244F5013D1606427819655E5C945E34EFA86B23B43D4F3"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/SqlCatechistAttendanceStore.cs",
                         "sha256":  "79EFC38DD87FE4186072B29B96BE0BAF5D431070D261F17F696A4639D0799F63"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrCode.cs",
                         "sha256":  "B6140A902761BC4E857A5EC1706BE012EBE44F2B6C5D2739EE6570216354D73F"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrModel.cs",
                         "sha256":  "F284BCCCD0FE8CE3541313B9D5D9810F9B7ACEE233FE4D948AC95094B371C252"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrPayloadProtector.cs",
                         "sha256":  "6FE3DBE13227F4A514586D2222B488D479F1534D191C44504EC7B11BED0FE40C"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrRenderer.cs",
                         "sha256":  "7798CB19AA6646BB047E2EE990C0BC733D025F0A65D2DE4A8C5AC442E0A494E2"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Catalog/CatechistQr/Fonts/BeVietnamPro-Regular.ttf",
                         "sha256":  "CD1EF6E9D7DB28AD5CDB88A65CCBE693870E60D340B791F349D248342B4FE4C3"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Catalog/CatechistQr/Fonts/OFL.txt",
                         "sha256":  "6B7F8F73609A25EA78C891E34CF37B06F8A676B7EA986E941E43B009110F2A85"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Catalog/CatechistQr/SqlCatechistQrStore.cs",
                         "sha256":  "872068B09B396D1251D1277EF2D7D42C1A7A564EA1B296AADE4771E46FE3FA82"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
                         "sha256":  "508DC0CAFD16D81E00FF6A1376F464A87C32A9AC6A20E817C4D3CFC3DA479689"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Catalog/QrAttendance/SqlQrAttendanceReader.cs",
                         "sha256":  "513CDEFA0D4885781354C01319BC56D8A49406F543B8CA7E6CC44F700EBE505F"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/DependencyInjection.cs",
                         "sha256":  "0372E35CA665C606ECDA3A73A20EB93392A88C3ACCD7B68C7F9E0C0BF05E5B12"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj",
                         "sha256":  "8756E8B5836EF5A65824E637820E3132EEC0EACD5FB732FCF80A43EF25A91470"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/CatalogDbContext.cs",
                         "sha256":  "B0AB6FBBDFF5F399961DB7B7B06280E589C158979A7C957456E7FDE4EFF7F907"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261229000000_AddCatechistQrCodes.cs",
                         "sha256":  "89E1A5487C1EC9C3A59ACD7B6E2D69A05B37679753F6F55ECB61E339B793B6B1"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/Migrations/20261229000000_AddCatechistQrCodes.Designer.cs",
                         "sha256":  "51C99E92653C27AE162CF050867D13192B0931EFF3D9A497E84C019D26AED919"
                     },
                     {
                         "path":  "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
                         "sha256":  "AA16180678AB5D86D4EBF24FFB84A298AB8E394EBF71B1E771EEBCA6B6DB6260"
                     },
                     {
                         "path":  "src/EYMManagement.Web/openapi/v1.json",
                         "sha256":  "661DFDA759AD3C8C71BF8FE15182E9304E872FB9C41109F6045349C4D41A9223"
                     },
                     {
                         "path":  "src/EYMManagement.Web/package.json",
                         "sha256":  "0A68AA8959BC81B6ED812C38E83EEA18436F3451F8529E9547F81B069CEFBF32"
                     },
                     {
                         "path":  "src/EYMManagement.Web/pnpm-lock.yaml",
                         "sha256":  "34B7D9B9AECE5D3802F2FD4B09245B67AB0266661C35370E119D16193A3485EC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/components/navigation/WorkspaceHeader.tsx",
                         "sha256":  "B591A465C64B03C7F13B5093C093A5E5FD0A359E5B9CB5D3C5D2B478A848D7FF"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/AccessBoundary.tsx",
                         "sha256":  "454057F08546D9E1B3E2252F40FD98E1D22A7225C5756E306C3C624EA7A0CA16"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/accessSession.ts",
                         "sha256":  "F8B7CAAEDDCE09C89F459369010C42EE12F27F9A7E8C5C500B247684316215A4"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/index.ts",
                         "sha256":  "388EAAFA0F117683502258A0B1ADCC2E759C5097204FA9BFE9DEF6A5C4F8DC32"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/permissions.ts",
                         "sha256":  "D3B3CCC9FCCA4E71104AA21A27E4B2E51C4761C6DE8E3AE2C45FBD3B6EDBB6AD"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleDetailDialog.tsx",
                         "sha256":  "2C985ED885A53ED941AC0FE02D42E69B53FD9119B1D24D3D69E9B20699188F9C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx",
                         "sha256":  "D2BE2B09DA66672754342774599FDA648750E9620A01F62F2062BC9F1FA62F5B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts",
                         "sha256":  "DC5AEFFAA8172B10D2AD484E3057FBD327FAD0BDA6CDCA6B355275834F7B8EAC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesLiveService.ts",
                         "sha256":  "59C32B3564733B0C6F3946F4FEBF098AC63615FE9130603548A8F633726A84AE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
                         "sha256":  "BEB1F518650F49F9D51DA46A581F19C6B556DCF30E6448DF8764D22E65021E1B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts",
                         "sha256":  "92C09BAB3A7FCBE766B5ED9054A777B6E036F7E52F8DF7AB62FE81083920BE4D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts",
                         "sha256":  "D07D7EE53445B9364D469BC8AE7DD312BA0D7C95E0F1CA91C2E8A3103D3A23B4"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-qr/catechistQrService.ts",
                         "sha256":  "C324B439B002227407979BB434344031F261C2D90B4A105CBC3C747FACC93FE3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-qr/CatechistQrWorkspace.tsx",
                         "sha256":  "D3AC1EAB180B0AE7F5ABB5F9AE692B1C4A1E1250E335878D32242678685CFA82"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-qr/CatechistSelfQr.tsx",
                         "sha256":  "0A83AF82F38CCEF0A04FC5F2CA9EBBF973DA5845411F51EF6D87196A1C5A3C70"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-qr/index.ts",
                         "sha256":  "701B181FB39508E532ACC2E355FFB5A4D6B52B6807D77D35340B9AEFA5031747"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/qr-attendance/index.ts",
                         "sha256":  "4EDAE31B42881215B3E8E3562C5BFA92291E76DBC319557F84E7E480EE81B3A0"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/qr-attendance/qrAttendanceService.ts",
                         "sha256":  "374CF1D0E79AD1DB994D931EA9EA80C65FDF5EC8D3BDDB3877B4C9DCEA96C502"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/qr-attendance/QrAttendanceWorkspace.tsx",
                         "sha256":  "52D84297A598CDE80AD453A82136010F2B60BAB5513BA056C494196722A45DA7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/qr-attendance/useQrScanner.ts",
                         "sha256":  "198B073F4B6D95BBB70315D19F1BCEA7AC82750322BE752D875EC8047DFA0142"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/layouts/WorkspaceLayout.tsx",
                         "sha256":  "526330400925082170DF2CB49FA8F05D9B0645D2BF17B5C8496E9648CE9E695A"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/CatechistQrManagementPage.tsx",
                         "sha256":  "B0661DF27B511705EBFB11749BD4773CF500094FD68694D16D677F38E4287F76"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/QrAttendancePage.tsx",
                         "sha256":  "68C45A719224603111E1EC143CE9804F52A837901A73E2717261E9371FFCB419"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/routes/index.tsx",
                         "sha256":  "BB371ED2BA4589B2E9BB80CDAFBC744E6B285AE53BC4607B89A3D6E98C12AD90"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/access/access.ts",
                         "sha256":  "6CAC346C49EB16675A1951BD6F508F16BA38113E20D0DCC43DADAAC0DDC59EB5"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/catechist-qr/catechist-qr.ts",
                         "sha256":  "4E8F638193B5B852554847A69A9AE94916DFDD21DF37A8BE1CA00B373AF9BDB8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/index.ts",
                         "sha256":  "09ED1FFC4A9EFDD1EF736871DAA0240CC5B1C56B5576EE257C9EC66C57DE09FF"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/lesson-schedules/lesson-schedules.ts",
                         "sha256":  "2580E623AE1F44941546019C78C91B48B25826844B03696DB92F3D96BE9E01EF"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/catechistQrExportResponse.ts",
                         "sha256":  "121BD1214CE4C927242E51A5A476236F7CF1DC0AB79EC0C3A5593A8D83222097"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/catechistQrExportSkip.ts",
                         "sha256":  "C75BD67C062080A8BF1F0CE6FEAA2F6A94108DD765E36325272FCB408E58C185"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/catechistQrIssueResponse.ts",
                         "sha256":  "D4B78D93CB63FF5E1D1C99E5318F89B773ED32B9589924DAA0D6F3359CE08E66"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/catechistQrIssueResult.ts",
                         "sha256":  "868CD330C0C8AE8EB6A20B12FC1877C06144E87C3C1078F1CFDD2CB7487F50E2"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/catechistQrRosterItem.ts",
                         "sha256":  "EBF9B6B14C37C65DED21EE4C7E5484166D0D203D95A11A7EAFC853352D77ADFE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/catechistQrSelectionRequest.ts",
                         "sha256":  "8BAB96B8F6FD3D4B18BA50DF62C3B0C7D3906F680759C74754E9C441C64E37DA"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/catechistSelfQrResponse.ts",
                         "sha256":  "C04E6D5E8B76EEE199C1D463C094795E5595CAB6674C91DF9CF4F090FF6391C9"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/getApiAccessCatechistQrRosterParams.ts",
                         "sha256":  "A7C36932A7694779E8A0A621825A94604C38ABA62EDCB86CE96DD472B0CBD218"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/getApiCatalogLessonSchedulesParams.ts",
                         "sha256":  "14DCB5D03DBA60AC6BFE24F3CBB899A0EA47ABA0586E245B7F5E80E2FE1812CA"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/index.ts",
                         "sha256":  "1814BB39E8DEB328155F0A91DAA6CB3ECA3FAB86244BB9428406E2B460E823F9"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleBody.ts",
                         "sha256":  "E79188780EECFA218F20407AE78B954338B8F035AD42F852793C843165FB8E9E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleDetail.ts",
                         "sha256":  "8D3B9B771BA461A980B6EA9335BB346A7BFB5D50A5EB94E072C4F353D23D75F8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleFirstLesson.ts",
                         "sha256":  null
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleSummary.ts",
                         "sha256":  "3ABE96508DC30465FD27C7402D8B6D44254BB75A0C0945039E58A1C4D4F840CA"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/lessonScheduleUpsertRequest.ts",
                         "sha256":  null
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/pageFilteredOfCatechistQrRosterItem.ts",
                         "sha256":  "3044E1FBF8881754F461F8DE90D3FD7B0B1499F973AD0E0D2F255606FB974822"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/qrAttendanceLessonsResponse.ts",
                         "sha256":  "26023E500BED766153191BBCD959F36A910679BB89DB91A8489A678223775464"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/qrAttendanceReceipt.ts",
                         "sha256":  "F8450DA810F27D2573A45C50F173FF5FC818A605B6BFFEA187BDC7F730CF3CD5"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/qrAttendanceRecentItem.ts",
                         "sha256":  "D9972AEA0494475D1C797C80921B3295F022D94EC24EAB04D5FCD776E2946686"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/qrAttendanceScanRequest.ts",
                         "sha256":  "D4C4EF22C773725237336BC1DDE7E0675E66CDC443F99CFE88231EF45CF841F7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/qrAttendanceSummary.ts",
                         "sha256":  "F4C357B15DD75351076BC0E8CAB032B813456F9178D4B41A7178CE1CA5328B6F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/models/qrLesson.ts",
                         "sha256":  "595F6F8F2DAE5003E95919193F71DAD00D554A5454C3E67BFC58B48DCA207C22"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/generated/qr-attendance/qr-attendance.ts",
                         "sha256":  "80616D1DBACDC1C25472FB6DBB9824FCD9F6FAC11933225EE2D21D6D352AA427"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/http.ts",
                         "sha256":  "E66EE995CB223B4DD9F5F173DC1479C4E4022952399D8799D1A2B2258A2E1064"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx",
                         "sha256":  "1764505E7A0AB1C7C66075A1E3D0624C59B9ECDC1173549F72604E5286DD532C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts",
                         "sha256":  "213202D9D562E70E8C42B5933F52786BA2C155E3E27874E7DB53904DD3D04A3F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/fixtures/attendanceSchedulesApi.ts",
                         "sha256":  "940DB5C840F753EB0567A35C662B9AE2D3D252104256B8FDB568622F0E583B8E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests-qr-attendance/playwright.config.ts",
                         "sha256":  "4DED90DD487DB1A9F905FABEA99C7246D4C484908F36ACC06C3AEFE6F10C4DA5"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests-qr-attendance/qr-attendance.spec.ts",
                         "sha256":  "2B3E2B7E9F359753160F5051244E13E9531794E96FD3794508E3621995E975FD"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests-qr-attendance/qrFixture.ts",
                         "sha256":  "63B6524A012D614B8105CDD484E62DCADCC60E49529A4011C789932875701F64"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonScheduleContractTests.cs",
                         "sha256":  "F74729AAE90F134C9371B2B86AD08295FB1CBFC7380C7B8240EDA8669AF951D6"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
                         "sha256":  "69F1DB3C04F9E7A16E8441856CEED5026AF859A0471C5668BB21CF7BB999BB3E"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs",
                         "sha256":  "DD893EE33B2959F4526E13B4D87F68F2EC0FAB4084F722F69A9A703A7F66FB5E"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendancePersistenceTests.cs",
                         "sha256":  "1F3E1E5098B7794362238EE6503535F77DF020BFF6C3D0B95AC12DE27371B02D"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs",
                         "sha256":  "17EE120A4551D2FDF8B2A2EB8BD64B8A7B77EA778C790BDE92A45B96CE5E306F"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrAuthorizationTests.cs",
                         "sha256":  "AAB88FC219CC1AB071E0241785231FA71DB7AE4769C18D841813DD7D9EB8AA7E"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrConcurrencyTests.cs",
                         "sha256":  "D7F7A7985ABA37E04CCE31C39308FB801DA539D38886C7CF50F88ABE9580B7E8"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrDeploymentTests.cs",
                         "sha256":  "3A0F169B1DFBC6BCC8E213FD2E9691A2B2E8BAC073C4CE3BDA433E24D542C360"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrLifecycleTests.cs",
                         "sha256":  "D3D8E1A5185729759E6EA371287E3FC7B4E92D251C2CD2810DCA7F18AF2F7825"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/CatechistQrAttendance/QrScanTests.cs",
                         "sha256":  "85947A6986DDFD86CEAFEAACC1AC406453C6D34DD5176B778C1D86EB838A7D18"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs",
                         "sha256":  "9C22A1DF0D6F78A5B95FECE2B24F75D790F53FA39C97965E27B98886725A3F65"
                     },
                     {
                         "path":  "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
                         "sha256":  "D742C0F3D7A5BDB839C3AEF12E7E5D228E45A29B37F8357208A2DF7EF1A51985"
                     },
                     {
                         "path":  "workflow.project.json",
                         "sha256":  "7BED5604A9D02479A3AD66AF8256BB016CC61891BD67EA2EED14E2FB14B89AC7"
                     }
                 ],
    "artifacts":  [
                      {
                          "path":  "docs/features/catechist-qr-attendance/spec.business.en.md",
                          "sha256":  "2185D6E00FAD7FAF8F912D6226FFA37A039BCDFCCFF54D7C7AFA58318DFDEECB"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/spec.technical.en.md",
                          "sha256":  "BC4AF0FABC098CCD23142F70BC4052F078317FD1CEFFB5B24437EB67C1974C1E"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/plan.en.md",
                          "sha256":  "C5DFAD29F2ED7BF2F9874D8DE9D14FC310620616E43A0BC73D7B55A067C13496"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/approval-business.json",
                          "sha256":  "718D5D22B96E0D0349A64BBE778D64619FB592F0E565E9C43309EE1564B0C378"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/approval-plan.json",
                          "sha256":  "24B6F3457D974E54BC3E4F4A9F36DA26652F027352A6AD7290C14EBF9A73F242"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/analysis.md",
                          "sha256":  "2FC9C19A080EC8C98C3BFBC5A7D26D44573E0F6D41963B6DE984BF3FBBBE750D"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/tasks.md",
                          "sha256":  "D4C1307461F97245F2E8EE651CEFC5CFC5FEEA42418FF9B546F54A8C6B84C555"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/handoff-checklist.md",
                          "sha256":  "9EE302EB557A53A2C4B44CB54D52CC17B55F256B52ECC701E0023910EC9A75CC"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/checklist-report.md",
                          "sha256":  "BF0BCFACD76D3F3AEC4ED7154CEBA1A23E1E7C427DEE527341B4FF3E8E9124A5"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/handoff-checklist-generated.md",
                          "sha256":  "2B75D400AC1ECF7BD1A022F4C1758FB4EB7DBDEE36963768A9465B3DDBA5DC11"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/checklist-generated.en.md",
                          "sha256":  "18A2F46EC1D1A77FCBC4B4E88DB9C0F0339A9D0FA506F050992DD0D00A129108"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/test-review.en.md",
                          "sha256":  "9B54A27A8BCAE69C794DBF1A4C9762F34B56189C741D1E9403F3B7CD25FD9DD9"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/test-review-barrier.en.md",
                          "sha256":  "978A8D938EA147E7972F16752ADAC9B9AD1A58288F81B49EB0728D824C58D69C"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/test-lock.json",
                          "sha256":  "3E46EA2EE2C1CC450ED9F694A192441CFFB5D4BFA651741F7CC1E504142EF9FD"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/before-state.json",
                          "sha256":  "3830F6F5167BFDC2F699C92064CA301F8EB8C38D65E3D458908BBD8EAE8D079F"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/before-state-generated.json",
                          "sha256":  "33B4C8B6B0E990AC35200E2E6DF915E33B757F5FB64F12F13BEBC6930F1399EF"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/converge-before.json",
                          "sha256":  "B30A7CEAD84ED61BC265A7AD3D0C12FCAD8777CD50928F2B2BC0D77463BE972F"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/converge-after.json",
                          "sha256":  "A030DEB1576CBD57D84623F9F198FCA5F752128E6D9251BAACD4FDE42A4E7D3F"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/converge-after-round-2.json",
                          "sha256":  "518FB3B4BA9839F609E502751832EC394B0ECF3719B2A238B3F1F26A87093622"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/implementation-evidence.md",
                          "sha256":  "CB9332AFD461857A1203023B5C65FEB5964EA5689A2406C54CE5691671061812"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/handoff-converge-round-1.md",
                          "sha256":  "155B64B9348E044986C954C525BDF55FDA07CD0AE66D156F6DDBA53F978F22B0"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/converge-round-1.md",
                          "sha256":  "55B530CC7BC722543A42EF134491F34E48D8CDB4DBB5B03CEFFC7DEE17C9B675"
                      },
                      {
                          "path":  ".artifacts/qr-final/converge-round-2/locked-result.en.md",
                          "sha256":  "FD31BD699203EF6F4262F593082E5A5C12D2575354850E6CA43977E9E8630C86"
                      },
                      {
                          "path":  ".artifacts/qr-final/converge-round-2/rollout.log",
                          "sha256":  "58361ECACAD7BCC9AEDC0068E87AFBE4719104CB3DCEEB9D3C768535ECF85755"
                      },
                      {
                          "path":  "docs/features/catechist-qr-attendance/handoff-converge.md",
                          "sha256":  "683C6B7ED73B2D3E21DE912D4776905FDF1BBD6D3CB176AD506746F11B220EB0"
                      }
                  ],
    "test":  {
                 "command":  "node scripts/verify-catechist-qr-attendance.mjs",
                 "exitCode":  0,
                 "evidence":  {
                                  "path":  ".artifacts/qr-final/converge-round-2/locked-result.en.md",
                                  "sha256":  "FD31BD699203EF6F4262F593082E5A5C12D2575354850E6CA43977E9E8630C86"
                              }
             }
}
```
