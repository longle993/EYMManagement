# Technical spec for retiring legacy Access login

[Business spec](spec.business.en.md)

## Contracts

| ID | Business criteria | Observable contract | Verification |
|---|---|---|---|
| TC-01 | AC-01 | Remove the route registration and standalone issuance code. A request to `POST /api/access/login` returns HTTP 404 without creating a credential, session, or cookie. | Exercise the former route with correct fixture credentials against both configured and disabled renewal. |
| TC-02 | AC-02 | Remove the retired operation from runtime OpenAPI and the canonical checked-in snapshot. Regenerate the typed client with Orval. Keep the reusable login request and response shapes where the current session routes use them. | Assert runtime path absence and retained current verbs. Run the live snapshot and generated artifact drift checks against the configured Development API. |
| TC-03 | AC-03, AC-06 | JWT identity resolution requires an active, unexpired access session with a matching active account and a valid renewable family. The family must belong to the account, use the current account stamp and renewal epoch, and be unrevoked and unexpired. A familyless session receives the normal HTTP 401 challenge, including when the signed JWT itself is still valid. | Preserve a historical standalone row and exercise its original signed JWT. Test a separately issued renewable credential through the same protected endpoint and verify the historical row remains intact. |
| TC-04 | AC-04 | Renewed, fixed-cookie, and prepared login attempts retain current semantics. Protected operations still need a valid renewable bearer and the same permissions. Bearer logout targets the verified renewable family and keeps existing revoked, expired, and not-found outcomes. A familyless row is ineligible for bearer logout and is not mutated. | Run current lifecycle, replacement, and cutover suites. Keep explicit proof that logout affects only the target and that failed writes publish no credentials. |
| TC-05 | AC-05 | When both renewal settings are unset, API startup behavior stays the same and sign-in fails with HTTP 403 and no credential or cookie at the current endpoint. Retain rejection of partial or malformed settings. Require the existing canonical HTTPS origin and nonempty epoch for usable sign-in. | Test with renewal settings removed and document configuration and migration prerequisites. |
| TC-06 | AC-06 | Keep the nullable family foreign key, stored audit records, and existing migrations. Retirement has no schema migration or standalone data cleanup step. | Review the authorized diff for schema changes, preserve migration ledger assertions, and verify retained rows with the historical migration fixture. |

## Design decisions

Keep `IAccessSessionStore` as a single-purpose lookup and delete its standalone creation method. Use a required-family join in `AccessSessionStore.FindCurrentAccountAsync` with the existing predicates for active account and family state. It remains the authoritative lookup after JWT validation. In `RevokeByAccessDigestAsync`, return the existing not-found result if the row has no family. Keep the family lock and transaction outcomes for renewable bearer logout.

Remove `AccessEndpoints.Login`, the route-specific OpenAPI transform, the authorization validator exception and `SessionTokenIssuer.LoginAsync`. Remove the unused `LoginRenewableAsync` and `IAccessSessionLifecycleStore.OpenRenewableAsync` forwarding methods after verifying the only other references are their implementation and test decorators. Preserve the prepared issuance path, credential verification, registration and common OpenAPI helpers.

An alternative is a separate renewable bearer lookup interface or adapter. It would expose the stricter boundary in its name, but JWT validation is the only production lookup caller and no other behavior would survive behind the old interface. Updating the existing contract keeps resolution in one place and avoids a second DI binding.

Test-only setup may seed historical session records and JWT test cases in disposable databases. It must preserve a real valid renewable control for JWT validation cases. General authenticated fixtures use the existing renewable HTTPS login path for obtaining a bearer. Tests for browser replacement continue to use the prepared-attempt flow. Test-only configuration and certificates stay isolated from deployed configuration.

The CI contract job obtains its bearer through the current HTTPS sign-in using the same canonical origin in renewal settings and the Origin header. The job trusts only its own ephemeral loopback certificate as an additional CA. Update the API runbook and the project C# reference to describe the supported sign-in.
