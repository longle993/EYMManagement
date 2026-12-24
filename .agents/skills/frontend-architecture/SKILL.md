---
name: frontend-architecture
description: "Use when adding modules or changing dependency boundaries in EYMManagement Web."
---

# Frontend architecture

Map the affected routes, shared components, features and data sources using the [frontend context](../../../docs/context/technical/frontend.en.md). Keep route composition in pages and private behavior inside the feature. Put shared infrastructure in the root layers only when it has reusable ownership. Expose feature public exports, keep wire DTOs in services and prefer a smaller API. Verify imports in both TypeScript and Vite.
