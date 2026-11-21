---
name: add-mcp-tool
description: Use when you add or change a tool on Grind's MCP server (what Claude can read or propose as a coach). Scopes, userId, proposals, the result envelope, tests, smoke and docs.
---

# Add or change an MCP tool

Real Claude clients depend on tool names and result shapes: treat them as a public API. Read `apps/web/src/server/mcp/AGENTS.md` first.

1. **Pick the file** by area: `server.ts` (plan and activities), `coaching-tools.ts`, `habit-tools.ts`, `strength-tools.ts`.
2. **Register inside the right scope block.** Read tools under `plan:read`; anything that writes only when the token has `plan:write`.
3. **Input:** a zod schema with a `.describe()` on every field. Never a user or athlete id: use `userId` from the context.
4. **Writes propose, never apply.** A plan change creates a proposal through `apps/web/src/server/plans/changes.ts`, validated first, and takes `expectedRevision`. A stale revision is a `CONFLICT`.
5. **Result:** wrap the handler in `mcpGuard` and return `mcpText` or `mcpFail` from `result.ts`. Set `readOnlyHint`, `destructiveHint` and `idempotentHint` honestly.
6. **The description is a prompt.** Say when Claude should call it and what to confirm with the athlete first.
7. **Compatible changes only.** Add optional fields or a new tool; never rename or remove one.
8. **Test** next to the tools (see `habit-tools.test.ts`): the happy path, a missing scope, another athlete's data, a stale revision for writes. Run `pnpm --filter @grind/web exec vitest run src/server/mcp src/server/plans`.
9. **Smoke:** with `pnpm dev` running and a Postgres `DATABASE_URL` in `apps/web/.env.local`, `pnpm mcp:smoke`. If you can't run it, say so in the PR.
10. **Docs:** update the tool list in `docs/mcp-connector.md`.
