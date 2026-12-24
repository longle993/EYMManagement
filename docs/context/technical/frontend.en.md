# Frontend technical context

The independently built React and Vite app lives at [src/EYMManagement.Web](../../../src/EYMManagement.Web/README.md). Its [approved technical specification](../../features/frontend-foundation/spec.technical.en.md) defines the frontend foundation.

| Location under app `src/` | Responsibility |
|---|---|
| `App.tsx`, `main.tsx`, `routes/`, `pages/` | Entry points, routing, navigation metadata and feature composition |
| `layouts/`, `components/`, `styles/`, `assets/` | App shell, shared controls, semantic tokens and static assets |
| `features/` | Workflow, validation, list query state, services, hooks and private UI for each feature |
| `data/mocks/` | Deterministic fictional fixtures |
| `services/` | Shared transport and generated Orval models and calls |
| `context/`, `hooks/`, `lib/`, `utils/` | Shared providers, reusable React logic, library integration and pure helpers |
| `config/`, `constants/`, `types/` | Configuration, stable constants and types with shared consumers |

Create folders as they become useful. Feature entry points expose UI and domain operations used by callers. Keep URL codecs and TanStack Query keys next to their owners. Keep server-shaped DTOs at the feature service boundary and map their results before rendering. Mock routes use the in-memory demo service, while a separate contract verification path uses the generated client.

The [design system](../../../design-system/eymmanagement/MASTER.md) holds EYM design rules. The [skill registry](../../../workflow/SKILLS.md#frontend-bindings) maps frontend tasks to their shared agent instructions.
