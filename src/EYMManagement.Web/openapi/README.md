# OpenAPI client handoff

The snapshot comes from the Development API at repository revision
`1ef5fb341afbca99939266e13a38b5a42ad6e318`, using .NET SDK 10.0.405, a
disposable SQL Server Catalog database and test-only bootstrap settings. The
Development endpoint is `GET /openapi/v1.json`. The snapshot has no deployment
address. Export reduces the base server URL to its path, sorts object keys,
preserves arrays and rejects external schema references.

From the web package, install with `pnpm install --frozen-lockfile`. Set
`EYM_API_BASE_URL` to the isolated Development API origin and run these commands.

```sh
pnpm api:export
pnpm api:generate
pnpm api:check
```

`api:generate` uses the pinned Orval version and the canonical snapshot. The
transform adds operation names where the API omits them and rejects collisions.
Make client changes in the source contract, transform, generator configuration
or shared transport. Orval writes the files under `src/services/generated`.

`api:check` compares a fresh generation with the checked-in file names and
contents, normalizing line endings. With `EYM_API_BASE_URL` set, it also compares
a fresh export from that API against the canonical snapshot. The frontend CI
job runs the check offline. The dedicated contract job provisions SQL Server,
starts the API from the checkout and checks both artifacts.

`pnpm api:verify` runs a Node-only smoke test through
`readChildrenContractPage` and the generated `GET /api/catalog/children/paged`
client. It requires `EYM_API_BASE_URL` and `EYM_API_BEARER_TOKEN` for an isolated
account with children view permission. Keep the test token in the test process
environment. The browser dashboard and children list use a fictional repository
independently of this client.

See the [API runbook](../../EYMManagement.Api/README.md) for local SQL Server,
Development and test account setup.
