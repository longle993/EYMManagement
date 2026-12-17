# Business spec — JWT access tokens with ASP.NET Core Identity

## Outcome and scope

Existing account holders sign in with their ASP.NET Core Identity credentials and receive an application-issued, signed JWT access token for the Access and Catalog APIs. API clients keep the existing login request, response fields, and `Authorization: Bearer <accessToken>` header. Clients treat the JWT as a credential and protect it from disclosure.

| Actor | Access |
| --- | --- |
| Account holder | Signs in with an existing username and password and uses protected endpoints according to current permissions. |
| Administrator | Continues to manage accounts, roles, memberships, and catalog grants through existing endpoints. |
| Deployment operator | Rolls out the change and communicates the one-time sign-in requirement to existing clients. |

## Rules and examples

- A successful `POST /api/access/login` returns HTTP `200` with `tokenType` set to `Bearer`, `accessToken` containing the signed JWT, and `expiresIn` set to `900` seconds. The response retains `Cache-Control: no-store`. The session must be recorded successfully before a credential is returned.
- Sign-in keeps the existing Identity account eligibility, credential checks, and lockout behavior. Login failures keep their existing response contracts. Unknown accounts, inactive accounts, incorrect passwords, and locked accounts receive the same generic credential rejection.
- Protected requests accept credentials only from the Authorization header. Acceptance requires an authentic JWT intended for this API and an active session for its active Identity account. Session expiry, session invalidation, or a change to the account's Identity security stamp ends access on the next request. The JWT also stops authenticating at its own expiration.
- A missing or rejected credential receives HTTP `401` with the existing Bearer challenge and generic authentication response. An authenticated account without the required access receives HTTP `403`. Both outcomes preserve the current error contract and occur before exposing or modifying a protected resource.
- Current Administrator membership and exact catalog grants govern each protected request. For example, a role grant revoked after sign-in takes effect on the next request with the same token. Access continues when another assigned role still supplies the key. Catalog write audits continue to identify the authenticated account by its stable Identity account ID.
- This cutover retires existing opaque bearer credentials. Previously issued external credentials remain retired. Existing account credentials, roles, memberships, catalog grants, and stored data carry forward. Existing login is the path to obtain another access token after cutover or expiry. This release proposes no refresh or logout endpoint.
- API errors and diagnostic logs omit credentials, raw tokens, private identifiers, protected data, and internal exception messages. JWT content excludes passwords, Identity security stamps, and private profile data.

## Acceptance criteria

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-01 | An active Identity account with the required grant exists before deployment | Its holder signs in with the existing credentials and uses the returned JWT on that endpoint | Login returns `200`, the existing three fields with `Bearer` and `900`, and `Cache-Control: no-store`. The JWT authenticates and the grant permits the operation. |
| AC-02 | A sign-in uses an unknown account, an inactive or locked account, or an incorrect password | The caller submits the request | Login follows existing Identity lockout rules, returns the same generic credential rejection in these cases, and issues no credential. |
| AC-03 | Credentials are valid but the new session cannot be saved | The holder signs in | Login returns the existing service failure response and issues no credential. |
| AC-04 | A credential is missing, malformed, altered, expired, signed by an untrusted key, issued by an untrusted issuer, intended for another audience, or supplied only outside the Authorization header | A caller requests a protected endpoint | The API returns its generic `401` with Bearer challenge and performs no protected operation. |
| AC-05 | A JWT has been issued and the session expires or becomes inactive, the account becomes inactive, or its Identity security stamp changes | The holder retries a protected request while the JWT's own lifetime would otherwise allow it | The API returns the same `401` with Bearer challenge. |
| AC-06 | A current session belongs to an account whose Administrator membership or exact catalog grant is evaluated | The account requests a protected operation before or after a committed authorization change | The API uses current membership and grants. It returns `403` when the required access is absent and applies combined grants according to existing rules. Catalog write audit uses the stable account ID. |
| AC-07 | A client has a pre-cutover opaque token or a retired external JWT | It attempts a protected request after rollout, then signs in with its existing account | The old credential receives `401`. Existing login issues a new JWT, and prior accounts, roles, memberships, grants, catalog records, and audit values carry forward. |
| AC-08 | A caller signs in, fails to sign in, or is denied access | The API returns a result and records diagnostics | The successful login body carries the credential as defined in AC-01. Errors and diagnostic output exclude credentials, raw tokens, private identifiers, protected data, and internal exception messages. JWT content excludes passwords, Identity security stamps, and private profile data. |

## Clarifications

The candidate proposes a one-time sign-in for existing API clients at cutover, a 15-minute access token lifetime, and use of the current login endpoint to begin a new session. Refresh and logout are outside this change. Explicit user approval of this English candidate is pending.
