# EYMManagement web instructions

Follow the [repository workflow](../../AGENTS.md) and choose the matching [frontend skills](../../workflow/SKILLS.md#frontend-bindings). Read the [frontend context](../../docs/context/technical/frontend.en.md) before changing ownership boundaries. Use the [design system](../../design-system/eymmanagement/MASTER.md) for visual and interaction rules.

- Use strict TypeScript and the `@/` alias for cross-directory imports. Use PascalCase for components, camelCase for functions and a `use` prefix for hooks. Avoid explicit `any`.
- Compose routes from feature public exports. Keep decisions about data, permissions and form rules in their owning feature. Shared UI receives data and callbacks.
- Reuse existing shared controls before introducing another. Add a working development showcase example for a new shared component.
- Use TanStack Query for asynchronous application data and React Hook Form with Zod for forms. Keep list search, filters, sorting and paging in the URL. Keep ephemeral UI state close to its caller.
- Use the OpenAPI-generated client through feature services for live API work. Keep Axios and generated DTOs out of presentation. Regenerate owned files through the documented command.
- At review, verify keyboard use, responsive behavior, feedback states and the quality commands in the [runbook](README.md).
