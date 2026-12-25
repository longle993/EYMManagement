# Technical specification — Web sign-in and access administration

[Approved business spec](spec.business.en.md) · [Implementation plan](plan.en.md)

## Current entry points

`SessionTokenIssuer` verifies Identity credentials through `AccessUseCases`, records the session through `IAccessSessionStore`, and returns the existing bearer response. API authentication checks the active session and Identity account before authorization. `AccessEndpoints` applies the separate Administrator policy to writes. `CatalogPermissionHandler` checks the endpoint's declared key through `IAccessPolicyReader`. `AccessPolicyReader` joins active users, memberships, roles, grants, functions, actions and pairs.

The web composition starts in `App.tsx` and `routes/index.tsx`, with workspace layout in `layouts/WorkspaceLayout.tsx`. Generated Access functions call the adapter in `services/http.ts`. Catalog workspaces and Dashboard read from `DemoDataContext` and TanStack Query. Dashboard currently starts summary queries before permission checks, and some widgets combine inputs from multiple workspaces.

## Access API contracts

Keep `POST /api/access/login`, its existing bearer response, and all existing account, role and grant mutations. Add read-only contracts in the Access area, using explicit response DTOs.

| Proposed read | Authorization | Response |
| --- | --- | --- |
| `GET /api/access/me` | Current bearer principal | `username`, `isAdministrator`, `permissions[]` of `{ function, action }`. Derive the account from the authenticated principal. The endpoint accepts no account selector. |
| `GET /api/access/users` | Current built-in Administrator policy | Bounded `q`, `page`, `pageSize` query. Return `items`, `page`, `pageSize`, `totalCount` with each item containing the account's `id`, `username` and current membership role summaries `{ id, name }`. |
| `GET /api/access/roles` | Current built-in Administrator policy | Bounded `q`, `page`, `pageSize` query. Return a page of `{ id, name }` for role list and assignment pickers. |
| `GET /api/access/roles/{roleId}` | Current built-in Administrator policy | The selected role's `{ id, name, supportedPermissions[], grantedPermissions[] }`, with both key collections as `{ function, action }` pairs. A missing authorized target returns the existing sanitized not-found response. |

- Reuse the API paging shape and bounds, order account and role lists consistently by normalized name then ID, and apply paging in the store. Retrieve membership labels for the returned accounts in bounded queries. Use the same case normalization as account and role lookups. Search text stays out of client route URLs. Avoid logging request targets or query values in Access diagnostics.
- Use read-only EF projections. A shared store query applies the existing effective-grant predicates for both current-user projection and the point check. Deduplicate pairs across roles and intersect with `CatalogPermissionKeys.Pairs`. Do not infer any catalog permission from Administrator membership. The Administrator-only role projection uses the same supported pair universe as mutation validation and reports that role's persisted grants without taking the viewing Administrator's effective grants as a proxy.
- Require bearer authentication explicitly for `/me` and reuse the existing Administrator policy for every list and role-detail read. Deny access before handler execution, target lookup or disclosure. Keep the login route's existing anonymous behavior and keep all server write enforcement in place.
- Apply `Cache-Control: no-store` to Access responses, including challenges and errors. Reuse the early `OnStarting` pattern because the existing problem handler clears response headers. Return only allowlisted response fields. Keep token/session information, credential data, internal details and identifying request parameters out of telemetry. Use IDs for authorized selections and transport only. Publish new read contracts in OpenAPI and regenerate the client from an isolated Development API.

## Web service and screen boundaries

- Use relative same-origin `/api` requests from the browser. Document the static host's `/api` reverse proxy and the Development proxy to an explicitly configured server-side origin. Keep the proxy separate from SPA fallbacks and browser-provided destinations. Use HTTPS in deployment. The Access browser transport must reject redirects before following them, including credential-bearing login and account-creation POSTs. Use the generated client with a browser transport configured for Fetch redirect rejection and verify actual browser behavior. The configured proxy must also reject upstream redirects, never follow them, and forward no `Location` from a rejected Access response. Exclude Access target and query values, body and Authorization header from proxy logs. No cross-origin allowance is needed for this design.
- Keep Access response validation and DTO mapping inside the feature service. Attach the bearer only to the trusted same-origin Access client and only through memory-owned request context. Allowlist safe API error codes against expected statuses and map to Vietnamese messages. Never return raw Axios objects, backend problem text, credential-bearing request details or raw DTOs to presentation. Distinguish credential rejection, validation, duplicates, unavailable service, expired session and forbidden access. Existing callers retain their sanitized error behavior.
- Place the sign-in page outside the protected workspace layout. Use shared field and feedback controls and clear password values after submission and unmount. Keep passwords out of query and mutation caches. The account creation and role forms use current `AccessRules` validation with server authority. Username/role duplicates remain server responses, not preflight promises.
- Place Administrator account and role workflows in an Access-owned feature with thin route pages. Reuse the list, form and confirmation controls with accessible loading, empty/error, keyboard and responsive behavior. Restrict access in route policy before mounting queries. Confirm role assignment by resolved names, including the built-in Administrator target. Use the existing idempotent mutations. Refetch lists and role detail after committed changes, then refresh current access if a role-related write can change it. Label catalog screens and all simulated file operations visibly as demo.
- After a definitive response, use a fresh read before presenting committed role state or reopening editing. If a grant or revocation has an ambiguous outcome, such as a timeout, network error or ambiguous server failure, keep the affected role read-only for the remainder of the session generation. Store this unresolved state independently of the selected role and route. Show a Vietnamese unresolved notice. Later reads are observations of persisted state only and cannot prove the original request settled, clear the notice, or unlock an opposing edit. Never infer failure from an unchanged first read, use a timer as evidence, or automatically replay the write. The next session reads current state afresh under the same server checks.

## Protected route admission and session lifetime

Register `/login` as public, `/` as verified-session home, `/admin/accounts` and `/admin/roles` as Administrator routes, and each catalog leaf with its `VIEW` key. A single route registry supplies both the route admission requirement and desktop/mobile navigation. Protect the existing development showcase with its development-only boundary. Test fixtures may inject authorized access for existing demo regressions through test composition only.

The route and page callers use the following interfaces. Signatures are design sketches.

```tsx
protectedRoute("/classrooms", catalogView("CLASS"), <ClassroomsPage />)
protectedRoute("/admin/accounts", administrator, <AccountsPage />)

type AccessRequirement =
  | { kind: "session" }
  | { kind: "administrator" }
  | { kind: "catalog"; permission: PermissionKey }

interface WebAccessSession {
  state(): SessionState
  subscribe(listener: () => void): () => void
  signIn(credentials: LoginCredentials): Promise<SignInResult>
  admit(route: ProtectedRouteId, signal: AbortSignal): Promise<Admission>
  retryAccess(): Promise<void>
  signOut(): void
}
```

- Create one browser-document session controller at `App` composition. The private state owns the bearer and deadline. The public state exposes only status, display username, verified capabilities and a credential-free generation. The controller and Access feature services share an internal request boundary. The token never appears in a route, query key, storage, component props or context value exposed to general callers.
- State transitions are signed out → signing in → verifying → verified, with a retryable access state when login succeeds but `/me` cannot be read. Keep the bearer provisional while that read is pending. Suppress duplicate form submits. Derive a conservative local deadline from the server-returned `expiresIn` and request start. Check on timer, request, admission and page resume. The API remains responsible for actual bearer validity.
- A protected leaf loader performs admission with fresh `/me` on entry to a different workspace. Keep protected data loading in admitted component descendants because matched route loaders may run in parallel. The render boundary withdraws the old protected outlet while admission or access verification is pending. Same-workspace lists can update filters, sort and paging without starting a separate admission when current access stays verified. Only a recognized internal route can be a post-login destination. A forbidden destination gets a denial view and a home link. An unrecognized destination falls back to home.
- Keep a scoped QueryClient and demo store for each confirmed browser session. Preserve the store through ordinary navigation, but associate protected work and its ability to publish results with session generation and access revision. At session end, invalidate the generation before aborting requests, clearing cached state and feedback, unmounting the session subtree and replacing navigation with `/login`. Close stale forms and abort affected work on loss of a grant. Recheck ownership after asynchronous reads and writes, including when an obsolete `401`, `403`, success or error arrives. Browser Back, reload and page restoration cannot revive an ended session.
- On a current authenticated `401`, end the local session. On a current `403`, keep the credential, withdraw affected content, revalidate access once for the current session and route, and reuse the sanitized denial feedback. If access refresh fails, display Retry and Sign out with affected protected content closed. Never replay a mutation automatically. Current catalog grant changes are reflected in the UI on successful access refresh, and every live request remains independently checked by the API.

## Catalog projection policy

- Use one web route/action map keyed by typed server pairs. Demo workspaces are admitted only with their `VIEW`. Each action requires the exact key, including `IMPORT` and `EXPORT` on the three supported rows and `LESSON_SCHEDULE:CANCEL` for cancellation. Apply the same checks to action callbacks as to visible controls. Empty navigation groups disappear. Unknown or missing keys grant no affordance.
- Filter Dashboard widgets before mounting their queries and before rendering restored widgets. Filter mixed activity by each item's source. A widget derived from multiple sources requires the `VIEW` keys for all disclosed values. The lesson card and calendar use `LESSON_SCHEDULE:VIEW`. Each admitted widget owns its loading or error state, and an account with no catalog grants gets the neutral home with sign-out.
- Existing editors can consume minimal fictional relationship labels needed by their admitted operation. These labels do not enable another module's full list, search, counts or commands. Keep catalog business and data paths on the existing demo services. Use the current server as the authority for any real admin request.

## Acceptance evidence

| Contract | Spec criteria | Required checks |
| --- | --- | --- |
| Current access admission | AC-01, AC-07, AC-09 | Check allowed, forbidden, unavailable and no-role accounts. An unauthorized leaf starts no resource query. Reject unrecognized return destinations. Dashboard never queries or displays a forbidden projection. |
| Credential handling | AC-02, AC-03, AC-05 | Test missing fields, generic rejection, temporary failure, double submission, expiry, reload, independent tab, Back and a late response from a previous session. Distinguish authenticated 401 and 403. Inspect that credentials stay out of URLs, storage, rendered errors and caches. Exercise 307/308 at the browser and upstream-proxy boundaries with synthetic login and account-creation inputs and assert that the redirect receiver gets no request or body. |
| Administrator account management | AC-04, AC-05, AC-09 | Real API tests verify Administrator-only reads and writes, minimal data, no-store responses, initial zero roles and idempotent assignment. Web cases verify search, role selection and confirmed assignment. |
| Role permission management | AC-04, AC-06, AC-08 | Verify the authoritative pair matrix, committed grant refresh, same-session combined grants and revocation of the last grant. Simulate a timeout, an old-state read, then delayed server commit and a later read. Neither observed state is presented as the operation result or enables opposing edits in the same session, including after leaving and reopening the role. Check the Administrator flag remains independent of catalog grants. |
