# Business specification — Web sign-in and access administration

## Outcome and proposed scope

Existing internal account holders can sign in to EYMManagement Web and see the workspaces and actions allowed by their current grants. An Administrator can create internal accounts, create roles, assign roles to accounts, and grant or revoke supported permissions from the web application. Sign-in, permissions and administration use real API data. Existing catalog and attendance workspaces continue to use clearly identified fictional demo data. Their migration to live catalog APIs is a separate release unless explicitly included during clarification.

| Actor | Goal |
| --- | --- |
| Signed-out visitor | Sign in with an existing username and password. |
| Account holder | Use the permitted web workspaces, understand access denials, and sign out. |
| Administrator | Find existing accounts and roles, create accounts and roles, assign roles, and manage permissions. |
| Deployment operator | Provision the first Administrator using the existing deployment process and convey initial credentials through the established secure channel. |

## Sign-in and session

- The Vietnamese `Đăng nhập` screen accepts `Tên đăng nhập` and `Mật khẩu`. Both fields are required. Enter submits the form. An in-flight submission prevents duplicate requests. Invalid credentials and ineligible accounts show the same generic Vietnamese rejection. Temporary service failures show a retryable service message. Neither message discloses whether an account exists.
- A protected URL opened while signed out leads to sign-in. After successful sign-in and access verification, return to the requested internal route if the account can enter it. Show an access-denied screen with a link to the home view if that route is forbidden. With no valid internal destination, open the home view. The home view offers sign-out even when the account has no role or catalog grant.
- Start a session only after the API confirms login and the application can establish the current account and access. If the access information is unavailable, show retry/sign-out and keep protected content closed. Use the expiry reported by the server. The current access contract issues a 15-minute credential.
- **Proposed session behavior**. Each browser tab holds the credential for that running instance. In-app navigation preserves the session. Full reload or opening an independent tab requires sign-in. Expiry or an API authentication rejection ends local access and asks the user to sign in again. Signing out clears that browser instance's session, protected information and pending work. Server-side revocation on web sign-out and automatic refresh are outside this release. Protected pages and stale session state must not reappear after sign-out through browser Back or an in-flight response.
- Distinguish expired or invalid sessions from an authenticated permission denial. An access denial shows `Bạn không có quyền truy cập chức năng này.` and keeps the valid session. Web messages, navigation and diagnostics exclude credentials and internal error text. Initial passwords are never displayed in a result, notification or list.

## Accounts, roles and grants

- Display `Quản trị` to a current member of the built-in Administrator role. Offer two entries, `Tài khoản` and `Vai trò và phân quyền`. Protect their direct URLs using the same eligibility. A custom role with catalog grants alone has no administration access.
- `Tài khoản` shows actual account usernames and role memberships with search, paging and empty/error states. `Thêm tài khoản` requires a username and initial password. The backend applies its existing username and password rules. Case variants of an existing username receive duplicate feedback. The account starts with zero roles, and assigning roles is a separate confirmed action. An Administrator selects accounts and roles by name through authoritative lists. An account can hold multiple roles. A repeated assignment leaves one membership.
- `Vai trò và phân quyền` lists existing roles and supports creating an empty role with a unique name. A repeated or case-variant name is rejected. Selecting a role shows its actual granted permissions. The matrix displays supported operation/function pairs only. A user can grant or revoke an individual permission and sees the committed state after success. A failed write cannot be presented as a saved change. When the result is uncertain, the screen refreshes before showing the current state or permitting another edit.
- The Administrator role follows the existing backend contract. Current membership controls access administration. Catalog operations require their exact grants, including for an Administrator. Revoking a catalog grant does not revoke administration membership. Role permissions are additive across current memberships, with no implied action grants. For example, `CLASS:VIEW` permits reading classrooms. It does not grant classroom editing. A classroom grant held through two roles remains effective until both grants are removed.
- The current backend permits login, account creation, role creation, role assignment and permission grant/revoke. The proposed administration screens require additional authenticated read capabilities for current identity/effective access and administrator-only reads for accounts, roles, memberships, supported permission pairs and existing grants. Treat these reads as deliverable prerequisites. No fake list or inferred grant state is acceptable. Existing mutation contracts remain the authority.

## Workspace visibility and operation permissions

- A workspace list and its navigation entry require that function's `VIEW`. A direct URL without `VIEW` is denied before rendering the list or loading its data. Inside a visible workspace, actions require their own keys. For example, a role granting `CLASS:CREATE` alone does not open the classroom list in this web release. The API continues to evaluate that standalone write key according to its own contract.
- Use the backend's supported permission pairs. The initial product matrix uses the following rows. List and detail share `VIEW`. Missing pairs are unavailable for assignment.

| Function | UI label | Supported actions |
| --- | --- | --- |
| `ACADEMIC_YEAR` | Năm học | `VIEW`, `CREATE`, `UPDATE`, `DELETE` |
| `DIVISION` | Ngành | `VIEW`, `CREATE`, `UPDATE`, `DELETE` |
| `CLASS` | Lớp học | `VIEW`, `CREATE`, `UPDATE`, `DELETE`, `IMPORT`, `EXPORT` |
| `CHILD` | Thiếu nhi | `VIEW`, `CREATE`, `UPDATE`, `DELETE`, `IMPORT`, `EXPORT` |
| `CATECHIST` | Giáo lý viên | `VIEW`, `CREATE`, `UPDATE`, `DELETE`, `IMPORT`, `EXPORT` |
| `CATECHIST_ASSIGNMENT` | Phân công giáo lý viên | `VIEW`, `CREATE`, `DELETE` |
| `LESSON_SCHEDULE` | Đăng ký lịch điểm danh | `VIEW`, `CREATE`, `UPDATE`, `CANCEL` |

- Dashboard figures, lists and widgets derived from a function require its `VIEW`. Empty navigation groups and unauthorized projections are omitted. During access loading or after a failed refresh the application does not treat missing information as a grant. The web application refreshes access before entering protected workspaces and when an API authorization denial signals changed permissions. A committed grant or revocation is reflected on the next successful refresh without requiring a new login. The backend applies current grants to the next protected API request.
- The demo workspaces support exercising these navigation and action rules on fictional data only. Existing simulated Excel operations retain their simulated behavior. Administrative changes are real and use real permission keys. Every live operation continues to require server authorization. Backend catalog migration, public sign-up, password recovery or reset, account and role deletion/deactivation, role removal from an account, new role presets, and linking accounts to catechist records are outside the proposed release.

## Acceptance criteria

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-01 | An existing eligible account and a signed-out visitor on a protected internal URL | The visitor signs in successfully | The API authenticates the account, current access loads, and the web app restores the requested route only if permitted. A signed-in account with zero roles has a safe home view and sign-out. |
| AC-02 | Sign-in is submitted with missing fields, rejected credentials, or a temporary service failure | The form handles the result | Missing fields show validation. Unknown, inactive, locked and wrong-password accounts share generic credential feedback. Temporary failures allow retry. A pending request prevents duplicate submissions and no failure opens a protected workspace. |
| AC-03 | A valid session and previously displayed protected information exist | The user signs out, the server rejects authentication, the session expires, or the user reloads | The prior session's credential and protected state cannot be reused by the web instance. Back navigation or a late result reveals no prior protected content. A permission-only denial keeps a current session signed in. |
| AC-04 | An Administrator and a signed-in non-Administrator exist | Each visits administration through menu or direct URL and attempts a protected admin operation | The Administrator can access real administration data. The other account receives no protected administration content or successful mutation, even if it holds catalog grants. |
| AC-05 | An Administrator enters a valid new username and initial password | The Administrator creates an account and then assigns it an existing role | The account starts with zero roles and the assignment is a separate operation. Case-insensitive duplicate registration is rejected without changes. Repeating an assignment does not duplicate it. Credentials appear in no result or list. |
| AC-06 | An Administrator selects or creates a role | The Administrator grants or revokes a supported pair and opens the role again, including after signing in from a reload | The screen initially shows the actual saved grants, displays only available pairs, and reflects committed changes when reopened. Unknown targets, failed writes and unsupported pairs never appear as successful changes. |
| AC-07 | An account has `CLASS:VIEW`, has no classroom update key, and has no `CHILD:VIEW` | The account attempts to use those workspaces and their Dashboard projections | The classroom list and permitted controls appear. Classroom editing is unavailable. The child menu, direct page and child projections are unavailable. A client-side display decision grants no API access. |
| AC-08 | An account's current session receives the same action key from two roles | An Administrator revokes the grant from the first role and then the second | Current protected API authorization retains access after the first change and denies it after the second. Subsequent successful web access refresh reflects each result without requiring sign-in. |
| AC-09 | Authenticated access data or an administration read is unavailable | The user visits a protected route or permission screen | The app shows a safe loading or retry state, withholds protected data or actions whose access is unverified, and never substitutes fictional account, membership or grant data. |

## Decisions for approval

- Confirm the two scope boundaries in this draft. Real sign-in, real administration and effective web permission visibility are included. Existing catalog workspaces retain labeled fictional data, and migration of catalog operations to live APIs is deferred. Additional read capabilities needed by the Access screens are included.
- Confirm the proposed tab-local session. A reload or independent tab requires sign-in, with no automatic refresh or server revocation on web sign-out in this release. If continuity across reloads or devices is required, clarify what users should experience before approving the candidate.

## Existing requirements

- [Identity and role permissions](../identity-role-permissions/spec.business.en.md)
- [JWT access tokens with ASP.NET Core Identity](../jwt-identity/spec.business.en.md)
- [Lesson scheduling](../lesson-scheduling/spec.business.en.md)
