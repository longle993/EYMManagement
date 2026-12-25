# EYMManagement Web

The React and Vite workspace includes the dashboard and sample children management. It uses fictional data and resets the sample on document reload. The development showcase is available at `/design-system`.

## Local setup

Use Node 22.22.2 and pnpm 10.32.1. If pnpm is unavailable on PATH, run `corepack enable pnpm` in an environment where Corepack can install its shim.

```sh
cd src/EYMManagement.Web
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm dev
```

Open the URL printed by Vite. The production bundle is built with `pnpm build` in `dist/`. Configure the static host to serve `index.html` for app routes and serve static assets at their own paths.

## Verification

| Command                                 | Scope                                                      |
| --------------------------------------- | ---------------------------------------------------------- |
| `pnpm typecheck` and `pnpm lint`        | Type and source checks                                     |
| `pnpm test:acceptance`                  | Offline Vitest and Chromium acceptance suite               |
| `pnpm build` and `pnpm test:production` | Production build and route behavior                        |
| `pnpm api:check`                        | Drift in generated output from the checked-in API document |
| `pnpm verify`                           | Frontend checks from an installed checkout                 |

The [OpenAPI runbook](openapi/README.md) describes the isolated .NET export and live generated-client verification. See the [frontend instructions](AGENTS.md) for code conventions and the [design system](../../design-system/eymmanagement/MASTER.md) for shared patterns.
