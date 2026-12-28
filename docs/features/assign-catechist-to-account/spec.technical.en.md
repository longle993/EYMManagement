# Technical spec — Assign a catechist to an account

[Approved business spec](spec.business.en.md) · [Implementation plan](plan.en.md)

## Caller contract

An Administrator with the user and catechist IDs calls `PUT /api/access/users/{userId}/catechists/{catechistId}` to assign the pair and `DELETE` on the same URI to unlink that expected pair. Both operations take their inputs from the route and return `204 No Content` with `Cache-Control: no-store` for a successful change or an idempotent retry. Two practical sequences are:

- After assigning Alice's catechist to her account, retry the same PUT if its response was lost. Read `GET /api/access/users?q=alice&page=1&pageSize=25` to verify the stored ID.
- To correct Alice's link, DELETE the expected pair, then PUT the intended pair. A delayed DELETE naming the old catechist conflicts if Alice is currently linked to a different catechist.

| ID | Business criteria | Observable contract | Verification |
| --- | --- | --- | --- |
| TC-01 | AC-01, AC-03, AC-04, AC-06, AC-14 | The existing Administrator policy protects both mutations. The store rechecks current Administrator membership after entering the writer gate. Existing Catalog permissions govern all Catalog reads and deletes. Link writes are scoped to the association and audit data. | HTTP calls as anonymous, ordinary and Administrator users, including an Administrator without `CATECHIST:VIEW`. Compare an existing session's `/me`, role membership, grants, and access before and after both writes. |
| TC-02 | AC-01, AC-02, AC-05, AC-08, AC-09, AC-15 | PUT creates a link for an existing active account and existing catechist when both slots are free. Temporary sign-in lockout is irrelevant. Replays of the saved pair return 204 and preserve its creation audit, including when the account has since become inactive. Occupied slots return 409. An otherwise eligible pair with an inactive account returns 409 with its own code. | HTTP status and committed link/audit checks for eligible, inactive, locked, absent, repeated and conflicting targets. Exercise both contention directions and same-pair retries against SQL Server. |
| TC-03 | AC-06, AC-11, AC-12, AC-13, AC-15 | DELETE uses the expected catechist ID. A matching link is removed for an existing account of either status. An unlinked account returns 204. A different saved link returns 409. A matching unlink adds durable audit evidence in the same transaction as removal. | Exercise wrong expected IDs, repeated removal, inactive cleanup, reassignment, and an injected unlink audit write failure. |
| TC-04 | AC-03, AC-07, AC-14 | Each `GET /api/access/users` item includes `catechistId` as a UUID string or explicit JSON `null`. The existing account page criteria, ordering, totals, role ordering and Administrator authorization apply. The payload consists of `id`, `username`, `roles` and `catechistId`. | Assert both JSON values, the four-field allowlist, existing paging and role results, and the live OpenAPI schema. |
| TC-05 | AC-02, AC-09, AC-10, AC-11, AC-13 | SQL Server enforces one current link per account and catechist. Catalog deletion of a linked catechist returns 409 `resource_in_use`. Restrictive FKs enforce the invariant at persistence. A committed unlink frees the slot and its audit survives both later assignment and catechist deletion. | Race assign against delete, exercise the existing classroom-assignment blocker, verify SQL constraints directly, and check audit after a committed deletion. |
| TC-06 | AC-01, AC-02, AC-05, AC-07, AC-10, AC-13, AC-15 | The additive migration starts with empty link and history tables. Previously stored accounts and catechists can be linked using their existing IDs. | Verify clean startup and upgrade from the preceding migration with representative rows, then check the EF model against the migration snapshot. |

### Status and validation

| Outcome | Status and code |
| --- | --- |
| Successful change or allowed retry | 204 |
| Either route value fails `AccessRules.RequireId` | 400 `validation_failed` with `userId` or `catechistId` |
| Caller needs to authenticate | 401 `unauthenticated` |
| Authenticated caller lacks current Administrator access for either write | 403 `forbidden` |
| PUT references an absent account or catechist, or DELETE references an absent account | 404 `resource_not_found` |
| PUT collides with a different pair or DELETE names a different pair from the account's current link | 409 `account_catechist_link_conflict` |
| PUT targets an inactive account with otherwise available slots | 409 `account_inactive` |
| Catalog deletion encounters any applicable reference blocker | 409 `resource_in_use` |
| The established SQL Server gate or recognized lock failure yields the storage-busy outcome | 503 `storage_busy` |

Endpoint authorization runs before route-ID validation. Both IDs use the existing Access GUID parsing convention. The store checks actor eligibility under the gate, then resource existence. On PUT it checks exact replay, occupancy and finally account status. On DELETE the stored catechist ID is the comparison value. The expected ID is syntactically validated, which allows an unlink retry after the original catechist has been deleted. Failures use the existing sanitized `application/problem+json` envelope.

## Module and type sketch

`AccessEndpoints` owns the Administrator routes and typed results. `AccessUseCases` validates both route IDs and passes the pair to the store. `AccessReadStore.ListUsersAsync` selects the nullable ID using a scalar PK lookup in the existing paged account query. Role memberships use the existing batch query. The Catalog delete handler checks the relation alongside its classroom-assignment check inside its current transaction.

```csharp
// Application.Access
public readonly record struct AccountCatechistPair(Guid AccountId, Guid CatechistId);

public interface IAccountCatechistLinkStore
{
    Task AssignAsync(AccountCatechistPair pair, CancellationToken ct);
    Task UnlinkAsync(AccountCatechistPair expectedPair, CancellationToken ct);
}

// Application.Catalog
public interface ICatechistAccountLinkReader
{
    Task<bool> IsLinkedAsync(Guid catechistId, CancellationToken ct);
}
```

`AccessUseCases.AssignCatechistAsync` and `UnlinkCatechistAsync` take two route strings and a cancellation token. `AccountCatechistLinkStore` implements the two interfaces and owns EF queries, audit insertion, and transaction sequencing for Access writes. Register both interfaces against the same scoped store. `ICatechistAccountLinkReader.IsLinkedAsync` uses the caller's Catalog transaction without opening another gate.

## Persistence and transitions

| Table | Shape |
| --- | --- |
| `AccountCatechistLinks` | `AccountId` as `PK_AccountCatechistLinks`, `CatechistId` as `AK_AccountCatechistLinks_CatechistId`, and the existing audited-record fields. Both IDs use `uniqueidentifier`. Named FKs `FK_AccountCatechistLinks_AccessUser_AccountId` and `FK_AccountCatechistLinks_Catechists_CatechistId` use SQL Server `NO ACTION` and EF `ClientNoAction`. Row presence represents the current link. `CreatedBy` and UTC `CreatedAt` give the assignment evidence. |
| `AccountCatechistUnlinkAudit` | A fresh GUID PK, the removed `AccountId` and `CatechistId`, and the existing audited-record fields. Historical IDs are scalar values so evidence outlives both records. `CreatedBy` and UTC `CreatedAt` identify the removing Administrator and time. Successful unlink is the append path. |

Both Access mutations acquire `IUnitOfWork.BeginWriteAsync` before reading the actor's authorization or either slot. It uses the existing SQL Server `EYMManagement.Catalog.Write` transaction-owned gate. The authenticated subject comes from `ICurrentActor`, and the existing audit interceptor stamps inserted records in UTC. Both tables use the existing mapping conventions and active record status.

- **Assign.** Recheck Administrator membership with `IAccessPolicyReader`, read account/status and catechist, then classify the slots. An exact replay exits without a save. For eligible empty slots, insert the current link and commit its audited save before returning 204.
- **Unlink.** Recheck Administrator membership and load the account's link by PK regardless of account status. On a match, stage the historical row from the stored IDs, remove the tracked link, save once, and commit. A failed save or commit rolls back both changes. A no-op produces no audit record.
- **Delete.** The Catalog handler checks the link and its existing assignment blocker after acquiring the same gate. A restrictive FK also enforces link protection at SQL execution time.
- **Native error translation.** Extend `SqlServerUnitOfWork` using named constraint and tracked-entry guards. SQL 2627 for the new PK or alternate key on an added link maps to `account_catechist_link_conflict`. SQL 547 for either named FK on an added link maps to `resource_not_found`. SQL 547 for the named catechist FK on a deleted `Catechist` maps to `resource_in_use`. The existing translation governs other errors, including `storage_busy` and request cancellation.
- **Concurrency.** The shared gate orders the supported association and Catalog deletion writes by database transaction. After a successful competitor, a different pair observes the occupied slot and an exact same pair observes its saved row. If a delete commits first, a later assign sees the missing catechist. This plan evaluates account status when deciding a new assignment. The current API has no account inactivation write path. A future application status writer should participate in the same gate.

## Design decision

P-Stack Architect compared a dedicated current-link table with a nullable unique FK on the Identity account. The dedicated table was selected by the coordinator and the independent arena judge. The existing sign-in lockout path can save a tracked Identity account outside the Catalog gate. A dedicated row keeps link ownership and assignment stamps in one place, with one additional indexed scalar lookup in the account page. The account-FK option depended on special EF save metadata and targeted updates to protect the link against whole-account Identity saves.

The selected design incorporates the account-FK candidate's explicit Identity/session regression coverage, populated-database upgrade probe, and direct SQL checks. During rollout, deploy the new error handling on the API instances that can delete catechists before starting to create links. The first feature migration is additive. After links exist, rollback planning must preserve both current links and unlink evidence.
