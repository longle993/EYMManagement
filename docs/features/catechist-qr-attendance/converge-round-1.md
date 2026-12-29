Status: FAIL

# Catechist QR attendance · Independent Converge review

Hard Stage 8, Codex profile, round 1. Reviewer context [QR attendance · Independent Converge review](t3-thread://v2/00397ef7-5f01-4291-acb2-b334503fab22/mcp:launch:402de7e412628d87c097e60e8fc1a5159b2fee639275bb6da36bfd5f8b819557). This fresh chat is separate from the coordinator and final integration author (`56140dce-67ad-4375-90d1-6eef2434a87c`), the original Checklist chat (`mcp:launch:eed933419d698adbd46ef37c9f05dfd8cd3691f56d890d034a3ce9504d3e896c`), and the generated-scope follow-up.

Workflow-Snapshot-SHA256: 7E4B04A57EDFE8540A9FA0E98892910E6099A356684B24B442DADC8C2E85C299

## Blocking findings

### CV8-01 · Key ring accepted when the existing certificate is unavailable

**High · TC-10, with consequences for AC-02 through AC-05.** The readiness check verifies that existing key XML contains encrypted material. It then protects and unprotects a fresh probe. That round trip can use a newly generated key even when the configured certificate cannot read the previously issued keys. Issue and reissue rely on this readiness check before allowing writes. A deployment with an incomplete certificate rotation can therefore accept QR writes while losing the ability to render existing codes, contrary to the requirement to reject unreadable key material and preserve codes. The successful rehearsal retained the previous certificate and exercised a different configuration. [Protector initialization](../../../src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrPayloadProtector.cs#L158) · [Readiness probe](../../../src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrPayloadProtector.cs#L190) · [Write entry points](../../../src/EYMManagement.Infrastructure/Catalog/CatechistQr/SqlCatechistQrStore.cs#L93) · [Recovery contract](spec.technical.en.md#qr-key-isolation-and-recovery)

**Observed on the tested Infrastructure assembly.** I invoked the real singleton's `EnsureAvailable` from PowerShell in a disposable directory with two generated certificates. The provisioned ring had one encrypted key and passed a restart with its original certificate. I then configured the second certificate, with initialization disabled and the original certificate omitted. Readiness succeeded and the ring grew from one key to two. The temporary directory and certificate files were removed. Require evidence that existing QR key material can be read before readiness can generate a key or permit a QR write. On re-review, use the certificate omission case to verify a 503 and unchanged ring and code state, with digest-based scans and workbook imports still available.

### CV8-02 · Print export can omit the catechist's given name

**Medium · AC-03 and TC-03.** The renderer caps wrapping at three lines and returns as soon as the cap is reached, discarding the rest of the name. The catechist model and create validation allow multiword names long enough to hit this limit. Two distinct eligible names can therefore produce indistinguishable printed labels, making it possible to hand the QR card to the wrong person. [PDF renderer](../../../src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrRenderer.cs#L75) · [Wrapping logic](../../../src/EYMManagement.Infrastructure/Catalog/CatechistQr/CatechistQrRenderer.cs#L115) · [Catechist validation](../../../src/EYMManagement.Application/Catalog/Catechists/CreateCatechist.cs#L13)

**Observed on the tested Infrastructure assembly.** I rendered A4 PDFs in memory through the real `RenderPdf` method. With the same synthetic QR payload, two synthetic names sharing a 98-character prefix and differing in the given name yielded identical SHA-256 hashes of the decoded page content. The short-name control yielded different hashes. The fix should retain the full name within the page layout and preserve the scannable quiet zone. Re-review should include a long-name PDF whose rendered label distinguishes the two names.

## Scope, approvals and test provenance

- Verified the frozen [Converge handoff](handoff-converge.md) at SHA-256 `155B64B9348E044986C954C525BDF55FDA07CD0AE66D156F6DDBA53F978F22B0` and all 20 hashes it lists. The [before manifest](converge-before.json) is `B30A7CEAD84ED61BC265A7AD3D0C12FCAD8777CD50928F2B2BC0D77463BE972F` and the [after manifest](converge-after.json) is `A030DEB1576CBD57D84623F9F198FCA5F752128E6D9251BAACD4FDE42A4E7D3F`.
- Compared the protected before and after directories against the 111 unique paths in [Tasks](tasks.md). Both sets of file bytes and absent paths matched their manifests. The before fingerprints also matched the original and supplemental Checklist records for all 111 paths. The after fingerprints matched the live checkout. The scoped comparison contains 52 modifications, 56 additions, and three unchanged entries. Scoped whitespace review emitted no whitespace diagnostics. Used Graphify to locate surrounding SQL and authorization dependencies and verified the relevant paths against English source.
- `PreviewSnapshot` reproduced the digest above. `CheckApprovals` and all 12 `CheckTestLock` checks exited 0. The active QR lock points to QA's [replacement approval](test-review-barrier.en.md), digest `B748107E92568E4CA85B502CD4D22E5FB686651D5A46C2D181B5077D68D1F61B`. The frozen concurrency fixture matches the QA-approved hash `D7F7A7985ABA37E04CCE31C39308FB801DA539D38886C7CF50F88ABE9580B7E8`. The waiter-chain refinement retains the two pending requests and the outcome assertions. [Test lock](test-lock.json)
- Verified the exact command in the script and lock, `node scripts/verify-catechist-qr-attendance.mjs`. Its exit marker is 0. The log hash matches `5193CA8F5B243D29F5B6FD82A4FFD6BBA9B2E83B6F4405E9076192D5F3D2B487`. The log begins with the reproduced snapshot digest and shows 835 + 20 + 18 + 23 API tests, 139 web unit/component tests, 68 web acceptance browser tests, a production web build and two authenticated QR browser tests passing. The recorded earlier registration timeout was followed by a successful exact run. I read the completed run and used focused component checks for this review. The probes used the Infrastructure assembly shared by the API and locked API test outputs, SHA-256 `E8046113263F6B7C0D94EE7D335DF33E074B4B72E0B17B88DA4A1EF30532A550`. [Locked run record](../../../.artifacts/qr-final/locked-result.en.md)
- Verified the saved log fingerprints for web verification, authenticated QR, management, rollout and configured HTTP checks against the implementation evidence. The recorded `409`, `413` and `415` checks passed with `no-store`. For the deferred oversized PDF check, source inspection confirmed the 8 MiB guard runs before base64 encoding and maps to `422 export_capacity_exceeded`. The >8 MiB runtime case was outside the focused probes. [Implementation evidence](implementation-evidence.md)

## Acceptance reconciliation

| Criterion | Review evidence and outcome |
| --- | --- |
| AC-01 | The route matrix checks exact grants, roster OR admission and denial of unrelated actions. Authenticated scanner and management runs exercise scan-only and issue-only access. Supported. |
| AC-02 | The lifecycle test checks missing-only issuance and repeated batches. Current-code uniqueness and the competing-issue test support one winner. Code issuance during a failed recovery is covered by CV8-01. |
| AC-03 | The lifecycle and live browser checks support code preservation, scannable PNG and ordinary named PDF output. CV8-02 blocks the full-name requirement. CV8-01 affects render availability after a deployment with missing decryption material. |
| AC-04 | Lifecycle, concurrent reissue and missing-certificate tests support old-copy invalidation and preservation on known failure. CV8-01 blocks safe reissue under unreadable-ring recovery. |
| AC-05 | Lifecycle tests confirm current-link lookup, reissue and unlink against real SQL. The browser log verifies authenticated Blob display and Escape cleanup. CV8-01 affects display of existing codes after a bad rotation. |
| AC-06 | Self status derives unissued or unlinked from the live link and left join. The lifecycle test and management evidence cover the relevant states. Supported. |
| AC-07 | The migration cascade and single/bulk deletion test establish invalidation and no scan write for the deleted code. Supported. |
| AC-08 | The locked registration browser test creates, reloads, edits and cancels a persisted recurrence. API tests preserve conflict and edit restrictions. Supported. |
| AC-09 | `QrScanTests` covers the Vietnam date, eight-date horizon, finished and cancelled exclusions and touching lesson times. Supported. |
| AC-10 | Fixed clock cases verify both inclusive edge minutes, neighboring rejection and zero allowance. Supported. |
| AC-11 | Fixed and advanced clock cases cover midnight clipping and exact finish, including a write delayed past closure. Supported. |
| AC-12 | The live scanner suite exercises a chosen occurrence with overlapping windows. Workspace source verifies zero/one/multiple dispatch and revalidation before acquisition. Supported. |
| AC-13 | The live browser decodes a server-issued code and observes confirmed feedback. The SQL writer returns name and Vietnam time after the paired commit. Supported. |
| AC-14 | Scan and concurrency tests check manual duplicates and at-most-one concurrent QR record. Existing manual attendance regressions pass with the shared insert. Supported. |
| AC-15 | The SQL acceptance case deletes one record and then the last, verifying denial and then a successful QR scan. Supported. |
| AC-16 | The route matrix, invalid-token test, and in-transaction occurrence checks support denial without an attendance record or disclosure of attendee identity in the unusable-code response. Supported. |
| AC-17 | Browser evidence covers camera retry and track teardown. The held-response probe confirms a dismissed lesson selection cannot start the camera. Supported. |
| AC-18 | The live browser covers uncertainty with no confirmed feedback. The server's duplicate check and post-commit acknowledgment evidence support safe retry. Supported. |
| AC-19 | The SQL acceptance case verifies a literal distinct total of 12, exact top ten, repeat rows, stable ties and isolation from another lesson. Grant-matrix evidence covers denial. Supported. |
| AC-20 | The locked SQL tests cover both scan/reissue commit orders and competing issues/reissues. The shared catechist lock and reread preserve one current code and the prior check-in. Supported. |
| AC-21 | Management evidence covers grant isolation, mixed-group skips, download and both cancelled and confirmed replacement. The scoped roster uses parameterized filtering before paging. Supported. |
| AC-22 | The live and mocked browser suites plus schedule API tests cover list controls, details and durable writes. Registration uses its live service with retry and the Dashboard retains its own demo data source. Supported. |
| AC-23 | Live scanner and SQL wait tests cover pinned occurrence, loss of eligibility or grant, and teardown. Session generation and per-occurrence cancellation keep late results scoped. Supported. |

## Technical contract and boundary reconciliation

| Contract | Review evidence and outcome |
| --- | --- |
| TC-01 | Five pairs and bootstrap counts verified in locked tests. Roster reads use the named Access policy. Staff actions use individual Catalog permissions and self identity comes from the authenticated claim. Supported. |
| TC-02 | One QR row per catechist, unique digest and cascading FK. Issue, reissue and scan serialize on the catechist row. Scan rereads the code after taking the lock and commits the attendance pair once. Supported for atomicity. See CV8-01 for key readiness. |
| TC-03 | The export reads one selection, preserves order when assembling the PDF and skips missing or unissued rows. PNG/PDF rendering passed the live sample. CV8-02 blocks full-name rendering. |
| TC-04 | Both self reads join the live account link to its code. The request takes no catechist ID. The browser keys the popup by session generation and revokes the image URL. Supported for authorization. |
| TC-05 | Schedule SQL uses a fixed sort mapping and retains the existing default order. Additive fields keep numeric compatibility and round-trip exact bigint/time values. Existing and live registration suites passed. Supported. |
| TC-06 | One window evaluator governs the reader and writer. Both scope by schedule ID and Vietnam date, and the write checks the window after provisioning and again before commit. Supported. |
| TC-07 | The schedule gate and catechist lock protect the same occurrence and two physical writes. Final live grant check precedes the pair insert. Receipt follows commit. Known rollback and ambiguous acknowledgment are distinguished in the implementation evidence. Supported. |
| TC-08 | Summary uses one statement for the distinct count and latest check-ins scoped to the requested occurrence, with deterministic ties and a minimal payload. Locked SQL coverage passed. Supported. |
| TC-09 | Authenticated browser evidence confirms session-scoped camera, retry, confirmed result and access-loss behavior. The correction guards late lesson-selection results and clears tracks. Supported. |
| TC-10 | Static problems, bounded requests, private responses, additive SQL deployment, backup restore, valid certificate rotation and binary rollback were traced. The rehearsal demonstrates two-way workbook preview and confirmation, QR image continuity and digest scan during configured ring failure. CV8-01 blocks the unreadable-existing-ring contract. |

## Prior findings and closure

Checklist C5-01, C5-02 and C5-03 remain resolved. The scope manifests preserve the Checklist baseline and generated scope supplement, the exact AC-19/TC-08 assertions remain locked, and the schedule regressions and Dashboard isolation remain represented. The preliminary scan-commit and dismissed-selection corrections are present. The saved rollback and late-result evidence applies to those paths. CV8-01 and CV8-02 are new findings from this independent round. [Checklist report](checklist-report.md) · [Generated follow-up](checklist-generated.en.md) · [Implementation evidence](implementation-evidence.md)

Closure is withheld pending verified fixes for both findings. The report is the only project deliverable written in this review.
