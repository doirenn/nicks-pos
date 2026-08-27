---
name: React Query in workspace libs
description: Using @tanstack/react-query hooks from a shared workspace lib requires specific setup to avoid "Invalid hook call" errors.
---

**Rule:** Two things must both be true for React Query hooks in a workspace lib to work:
1. The lib's `package.json` must declare `@tanstack/react-query` as a `peerDependency` (NOT a regular `dependency`).
2. The consuming app's `App.tsx` must wrap the tree in `<QueryClientProvider client={queryClient}>`.
3. The consuming app's `vite.config.ts` must include `@tanstack/react-query` in `resolve.dedupe`.

**Why:** If react-query is a regular dependency, pnpm installs a private copy inside the lib's node_modules, giving the app two separate react-query instances. React's hook system checks that hooks are called from the same React copy — two copies causes "Invalid hook call". The dedupe ensures Vite resolves to one instance even when importing from workspace source.

**How to apply:** Any time a workspace lib exports hooks and those hooks crash with "Invalid hook call", check these three points.

**Also:** the peerDependency alone breaks `pnpm -w run typecheck:libs` (TS2307 Cannot find module '@tanstack/react-query'). The lib must ALSO list react-query, react, and @types/react as `devDependencies` (catalog:) so pnpm links them for typechecking. Peer+dev together is the correct pattern.

**Known wart:** generated hooks' `{ query: { enabled } }` options fail strict typecheck with "Property 'queryKey' is missing" across the POS frontend — a pre-existing Orval/react-query v5 typing mismatch, harmless at runtime.
