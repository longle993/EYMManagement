# Business spec — Assign a catechist to an account

Status **Pending approval of this English artifact**

## Outcome and scope

A current Administrator can link an existing catechist record to an existing account through the API. The link identifies the account's owner. The Administrator can inspect the current link in the account list and correct an assignment by unlinking before assigning a new pair. This release covers API operations. Assignment and unlink preserve existing role memberships and effective permissions.

## Rules and examples

### Access and visibility

- Assigning and unlinking require current Administrator access. An Administrator who knows the account and catechist IDs can manage the link independently of `CATECHIST:VIEW`. Catechist catalog reads continue to require their existing permission.
- The existing Administrator account list includes the linked catechist ID for each returned account. The value is null when the account has no link. The list retains its current authorization, account selection, and other fields.

### Assignment

- Each account can link to at most one catechist. Each catechist can link to at most one account. Either record may remain unlinked.
- A new assignment requires an existing active account and an existing catechist. An active account remains eligible during a temporary sign-in lockout.
- Repeating an assignment for the same pair succeeds as a no-op and preserves the original assignment audit. If the account or catechist already belongs to a different pair, the requested assignment fails with a conflict and leaves existing links intact.
- When concurrent eligible requests compete for the same unlinked account or catechist, one pair is saved and the competing request fails with a conflict. The one-to-one rule applies to every committed state.
- The existing audit records the assigning Administrator's account ID and the time of a successful new assignment.

### Unlink and record lifecycle

- To unlink, the Administrator supplies the account ID and the expected catechist ID. The operation removes the link if the pair matches the account's current link and preserves both records. An existing account with no link yields a successful no-op. A different current link yields a conflict and is preserved. A later assignment is a separate request subject to the normal eligibility and conflict rules.
- An existing link survives account inactivation and keeps that catechist linked until an Administrator explicitly unlinks the pair. An Administrator can unlink an inactive account using the account and catechist IDs.
- Deleting a linked catechist fails with the existing resource-in-use outcome until an Administrator explicitly unlinks the pair. Existing catalog deletion blockers still apply after unlinking.
- The internal audit records the Administrator's account ID, the time, and the removed account and catechist IDs for each actual unlink. The audit record is retained through subsequent reassignment. A successful unlink no-op leaves the audit unchanged.
- A request to assign a pair with an unknown account or catechist ID, or to unlink an unknown account, fails with the existing resource-not-found outcome and leaves links unchanged.

## Acceptance criteria

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-01 | A current Administrator, an active unlinked account and an existing unlinked catechist | The Administrator assigns the catechist to the account through the API | The system saves the pair and records the assigning Administrator and assignment time in the existing audit. |
| AC-02 | An account and a catechist are linked | The Administrator tries to link that account to another catechist, or that catechist to another account | The request fails with a conflict. The original pair is preserved and the other record remains unlinked. |
| AC-03 | A caller lacks current Administrator access | The caller attempts to assign or unlink a catechist, or read the Administrator account list | Access is denied, no link changes, and no link data is returned. |
| AC-04 | An account has role memberships and effective permissions, or has none | The Administrator assigns or unlinks a catechist | The account retains the same role memberships and effective permissions. |
| AC-05 | An inactive unlinked account and an active unlinked account under temporary sign-in lockout | The Administrator requests an assignment for each account with a different eligible catechist | The inactive account remains unlinked. The active account links successfully. |
| AC-06 | An account and a catechist are linked | The Administrator explicitly unlinks the matching pair and later assigns one eligible record to a different eligible record | The unlink removes the association and preserves both records. The subsequent assignment creates the new pair. |
| AC-07 | The Administrator account list includes both a linked and an unlinked account | The Administrator reads the list | The linked account has its catechist ID and the unlinked account has a null catechist ID. Other account-list fields and behavior remain available. |
| AC-08 | A successful assignment has an Administrator and time recorded in the audit | An Administrator requests the same assignment again | The request succeeds, retains one link, and preserves its original assignment audit. |
| AC-09 | Two otherwise eligible requests compete for the same unlinked account or catechist | They run concurrently | One pair is saved. The other request fails with a conflict and leaves the saved pair intact. |
| AC-10 | A catechist is linked to an account | A caller with catalog delete permission attempts deletion, then an Administrator unlinks the pair and the caller tries again | The first attempt reports resource in use and preserves the pair. The later attempt can succeed once all existing catalog blockers are cleared. |
| AC-11 | A linked account becomes inactive | An Administrator attempts to assign its catechist to another eligible account, then unlinks the inactive account using the expected pair | The first request conflicts and preserves the original link. The unlink succeeds and frees the catechist for a separate assignment. |
| AC-12 | An account has no current link, or has a current link to a different catechist | An Administrator requests unlink using the expected catechist ID from a previous link | The request succeeds without changes for the unlinked account. It conflicts and preserves the link for the account linked to a different catechist. |
| AC-13 | An account and a catechist are linked | An Administrator unlinks the pair, retries while the account is unlinked, and an Administrator later assigns a new pair | The internal audit retains the original unlink's actor, time, and both removed IDs. The no-op retry adds no unlink record and the later assignment leaves the existing unlink audit intact. |
| AC-14 | A current Administrator lacks `CATECHIST:VIEW` and knows both record IDs | The Administrator manages the link and requests a catechist catalog read | The Administrator can assign and unlink by those IDs and read the link in the Administrator account list. The catalog read is denied by its existing permission requirement. |
| AC-15 | A current Administrator supplies an unknown account or catechist ID for assignment, or an unknown account ID for unlink | The Administrator submits the request | The API reports resource not found and leaves all links unchanged. |
