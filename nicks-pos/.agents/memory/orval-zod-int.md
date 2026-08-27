---
name: Orval + Zod v3 int() issue
description: Orval generates zod.int() for OpenAPI integer types, but Zod v3 has no .int() method.
---

**Rule:** When using Orval with Zod v3, use `type: number` rather than `type: integer` for API values, including nullable numeric fields (`type: ["number", "null"]`).

**Why:** Orval v8+ generates `zod.int()` which is a Zod v4 API. The project uses Zod v3 (3.25.x). This causes TypeScript errors and breaks the typecheck step in codegen.

**How to apply:** Any time `pnpm --filter @workspace/api-spec run codegen` fails with "Property 'int' does not exist on type 'typeof...zod'", normalize the affected OpenAPI numeric fields to `number` and regenerate. Do not hand-patch generated output.
