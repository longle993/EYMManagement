# Retire legacy Access login

## Outcome and scope

Access accepts sign-ins through the current renewable session flow. Retire the former standalone login and bearer credentials issued by that flow. Existing browser users with valid renewable sessions continue to use Access under the current session and permission rules. Users with standalone credentials sign in again through the current flow.

The change covers backend Access behavior, the published API contract, and in-repository callers and verification that depend on it. Frontend work is limited to contract and caller compatibility. Account administration, roles, permissions, database structure, stored session records, and historical migrations are outside the retirement scope.

## Rules and examples

- `POST /api/access/login` is retired. Access no longer issues standalone sign-in credentials or advertises this operation in OpenAPI.
- A standalone bearer issued before the change no longer grants protected access, even within its original lifetime. Keep its stored record. An active user can establish a new renewable session using the current sign-in flow.
- The current login attempt, login, refresh, logout, and session replacement flows retain their behavior. A bearer from an active renewable session remains usable for protected API calls under the current permissions and validity rules.
- Deployments must configure the existing HTTPS origin and renewal epoch before relying on sign-in. Missing renewal settings leave sign-in unavailable, with no legacy fallback. Update operational guidance for the deployment prerequisite and client transition.

## Acceptance criteria

| ID | Given | When | Then |
|---|---|---|---|
| AC-01 | A caller sends a request to the former login route | The caller posts credentials to `POST /api/access/login` | The route returns HTTP 404 and issues no credential. |
| AC-02 | A published API contract describes the current Access surface | An in-repository client is generated from that contract | The retired operation is absent and the renewable session operations remain available. |
| AC-03 | An account has an otherwise unexpired standalone bearer from the former login flow | The caller presents it to a protected endpoint | The request returns HTTP 401. The account can sign in again using the current flow. |
| AC-04 | The deployment has valid renewal settings and the account has the required access | The user signs in, calls a protected API with the issued bearer, and uses refresh, replacement, or logout | Each current operation continues to follow its existing session and permission rules. |
| AC-05 | Renewal is disabled because both settings are absent | A caller attempts to sign in | Access issues neither a renewable nor a standalone credential. The runbook documents how to enable sign-in. |
| AC-06 | The database contains standalone and renewable session records from earlier releases | The replacement API is deployed | The schema and historical migrations are retained, and the deployment does not delete stored session records as part of retirement. |

## Decisions to confirm

Approval confirms immediate rejection of previously issued standalone credentials, with users directed to the current sign-in flow. It also confirms that deployments and external consumers need to move to the current flow before rollout, and that stored records remain in place.
