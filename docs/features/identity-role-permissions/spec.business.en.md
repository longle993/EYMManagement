# Business spec — Identity and role permissions

## Outcome and scope

An administrator can register internal accounts, create roles, assign accounts to roles, and grant or revoke a role's catalog permissions. Registered users sign in through the application and can perform catalog operations allowed by their roles. This feature covers the backend API and the cutover of all six existing catalog groups to application-managed accounts backed by ASP.NET Core Identity.

| Actor | Access |
| --- | --- |
| Deployment operator | Provisions the first Administrator account through the deployment process. |
| Administrator | Registers accounts and manages roles, assignments, and catalog grants. Starts with explicit grants for all catalog operations. |
| Registered user | Signs in and accesses catalog operations allowed by currently assigned roles. |

## Rules and examples

### Registration and sign-in

- Only an authenticated member of the built-in Administrator role may register an account. A newly registered account starts with zero roles and permissions. Registration cannot set its roles or grants.
- An administrator registers an account with a unique username and initial password. Usernames are case-insensitive for registration and login. A duplicate username or invalid registration input is rejected without changing existing accounts. The account holder receives their initial credentials through the operator's secure process and can sign in using their username and password.
- Successful login returns session credentials for the registered account. An unknown username and an incorrect password receive the same generic rejection. Registration responses and diagnostic logs omit passwords and session credentials. User-facing errors and diagnostic logs omit private identifiers, protected catalog details, and internal exception messages.
- A trusted deployment process provisions the first Administrator using explicitly supplied credentials. Provisioning is safe to repeat and preserves existing account credentials, memberships, and any later grant changes.
- Account and role administration in this release consists of registration, login, role creation, role assignment, and grants and revocations of catalog permissions on roles. Account recovery, user and role removal, and links to Child or Catechist records are separate feature candidates.

### Catalog permissions and roles

- A Function names a catalog area. A SystemAction names an operation. An ActionInFunction pairs one Function with an available SystemAction. A Permission grants that pair to a role.
- The application supplies the available catalog keys in the table below. Administrators can grant and revoke these keys on roles. Each catalog endpoint declares its exact required key. List and detail reads share the same `VIEW` key within a group.
- Only an authenticated member of the built-in Administrator role may create roles, assign roles, or grant and revoke role permissions. A created role has a unique name, starts empty, and can be assigned to multiple accounts. Role names are case-insensitive for uniqueness. Role assignment and permission grants are explicit.
- A user may hold multiple roles. A request is allowed if at least one currently assigned role grants the endpoint's exact key. No other action or function is implied. The built-in Administrator role is seeded with every listed key. Catalog access for an Administrator also requires the matching grant.
- Repeating a role assignment or a permission grant produces one effective assignment or grant. Revoking an already absent grant leaves it absent. Unknown user and role targets and unknown permission keys are rejected without partial changes.
- Grant and revocation changes apply to the next protected request after the change commits, including requests using an existing login session. Revoking a key from one role leaves access in effect for an account that still holds that key through another role.
- Protected catalog and administration operations reject unauthenticated callers and callers presenting only retired external JWTs. They deny authenticated callers who lack the required grant or Administrator membership, as applicable. The denial occurs before protected data is disclosed, a resource is looked up, or a change is made. A catalog endpoint with a missing or unrecognized permission declaration denies access.
- Catalog write auditing records the stable ID of the authenticated account as the actor. The account comes from the authenticated session. Existing catalog audit values remain readable after the cutover.

| Catalog group under `/api/catalog` | List or detail | Create | Update | Delete |
| --- | --- | --- | --- | --- |
| `/academic-years` | `ACADEMIC_YEAR:VIEW` | `ACADEMIC_YEAR:CREATE` | `ACADEMIC_YEAR:UPDATE` | `ACADEMIC_YEAR:DELETE` |
| `/classrooms` | `CLASS:VIEW` | `CLASS:CREATE` | `CLASS:UPDATE` | `CLASS:DELETE` |
| `/divisions` | `DIVISION:VIEW` | `DIVISION:CREATE` | `DIVISION:UPDATE` | `DIVISION:DELETE` |
| `/children` | `CHILD:VIEW` | `CHILD:CREATE` | `CHILD:UPDATE` | `CHILD:DELETE` |
| `/catechists` | `CATECHIST:VIEW` | `CATECHIST:CREATE` | `CATECHIST:UPDATE` | `CATECHIST:DELETE` |
| `/academic-years/{academicYearId}/catechist-assignments` | `CATECHIST_ASSIGNMENT:VIEW` | `CATECHIST_ASSIGNMENT:CREATE` | | `CATECHIST_ASSIGNMENT:DELETE` |

For example, a role holding `CLASS:VIEW` lets its members list classrooms and open classroom details. Those members need a separate grant to change a classroom or open a Child record. A user with `CHILD:CREATE` can submit a new Child record. Retrieving Child records requires `CHILD:VIEW`.

## Acceptance criteria

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-01 | A new deployment has an explicitly configured first-administrator account | The operator provisions it | The account can sign in, use the administration operations, and has every listed catalog grant through the built-in Administrator role. |
| AC-02 | The first Administrator exists and credentials or catalog grants have since changed | The deployment provisioning runs again | The existing account, its credentials, its memberships, and the current grants are preserved. |
| AC-03 | An Administrator supplies valid credentials for an unused username | The Administrator registers the account | The account can sign in and has zero roles and permissions. |
| AC-04 | The registration input is invalid, proposes grants or role membership, or uses an existing username with any casing | An Administrator attempts registration | The input is rejected and existing accounts, memberships, and grants are preserved. |
| AC-05 | A registered account exists | Its holder signs in with valid credentials | The holder receives session credentials that authenticate subsequent protected requests. |
| AC-06 | A caller supplies an unknown username or incorrect password | The caller attempts to sign in | Both attempts receive the same generic rejection and issue no session credentials. |
| AC-07 | A caller lacks a current application session or is signed in without Administrator membership | The caller tries to register an account, create a role, assign a role, grant a permission, or revoke a permission | Access is denied before a protected target is disclosed or any change is made. |
| AC-08 | An Administrator has an unused role name | They create a role and assign it to an existing account | The account holds that role and acquires no catalog permission until a grant is added to it. A case variation of the name cannot create a second role. |
| AC-09 | A role and an applicable catalog key exist | An Administrator grants the key, then repeats the grant and the account's assignment to that role | The role has one effective grant for that key, and the account has one effective membership in that role. |
| AC-10 | An Administrator submits an unknown user or role target or unknown key | They attempt an assignment, grant, or revocation involving that value | The request is rejected without any partial role, membership, or grant changes. |
| AC-11 | A registered user without Administrator membership has the exact key in the catalog table through a role | The user attempts the matching catalog operation | The operation is authorized. A different valid key alone grants no access to that operation. |
| AC-12 | A registered user lacks the exact key, or an endpoint declaration is absent or unrecognized | The user attempts the catalog operation | Access is denied before the operation discloses resource or validation details or makes a change. |
| AC-13 | The caller is anonymous or holds only a token issued under the retired external JWT setup | The caller requests any protected endpoint | The caller is treated as unauthenticated and receives no protected data. No change is made. |
| AC-14 | A signed-in user holds a role that currently grants the only matching key | An Administrator revokes that grant and the user retries with the same session | The request is denied. The same request is authorized again after the grant is restored. |
| AC-15 | A signed-in user holds two roles that both grant a key | An Administrator revokes the key from one role | Access continues through the second grant. Once the second grant is revoked, the same session loses that access. |
| AC-16 | An Administrator's role no longer grants one catalog key, and the account has no other role that grants it | The Administrator attempts that catalog operation and then opens an access administration operation | Catalog access is denied for that operation. The Administrator can still administer roles and restore the grant. |
| AC-17 | Catalog records contain audit values recorded before the cutover and a signed-in user has a write grant | That user creates or updates a catalog record | The applicable creation and update audit fields identify the authenticated account's stable ID. Existing records preserve their original creation attribution. |
| AC-18 | A request to register or sign in fails, or a protected request is denied | The service returns an error and records diagnostic information | The response and diagnostic output contain no passwords, tokens, private identifiers, private catalog data, or internal exception messages. |

## Clarifications

The user confirmed the following scope decisions.

1. Registration is administrator-managed. New accounts start without permissions. The first Administrator is provisioned through deployment.
2. Application-managed authentication and operation-specific permissions apply across all catalog groups. Retire external JWT access and seed the built-in Administrator role with explicit grants for existing catalog operations.
3. Administrator APIs support creating roles, assigning roles, and granting and revoking seeded catalog permissions.

The username and password rules, precise endpoint key map, combined role grants, effect of changes on existing sessions, handling of repeated requests, and audit and error behavior are proposed details in this candidate. Approval of this exact English document is pending.
