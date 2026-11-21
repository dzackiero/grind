# apps/web

The Next.js 15 App Router app that runs in production. It still owns the database schema, the migrations, the MCP server, email and the intervals.icu sync. Commands are in the root `AGENTS.md`.

## Code map

- `src/app`: `(app)/` is the signed-in app, `api/` the route handlers, plus sign-in, consent (MCP OAuth) and email unsubscribe pages.
- `src/server`: server-only logic, one folder per domain: `plans`, `intervals`, `mcp`, `email`, `habits`, `strength`, `history`, `progress`, `profile`, `account`, `auth`, `db`. Nested rules: `src/server/mcp/AGENTS.md`, `src/server/email/AGENTS.md`.
- `src/server/db/schema`: the Drizzle schema. `drizzle/`: generated SQL migrations (skill `add-migration`).
- `src/lib`: web-only helpers (auth client, PWA, app shell). Domain logic is in `@grind/core`, imported as `@grind/core/plan`, `@grind/core/matching`, …
- `src/components/ui`: shadcn components. `src/components/kilo`: app components.
- `src/functions`: Neon functions (the email cron trigger, declared in the root `neon.ts`).
- `scripts/`: smoke tests, the migration runner, `design-check.mts`.

## Conventions

- UI work: read the root `DESIGN.md` first. Use its semantic tokens, never raw colours, and change `DESIGN.md` and `src/app/globals.css` together (`pnpm design:check` compares them).
- UI uses shadcn components and their variants (`@shadcn/lint` rules are errors). Add a variant rather than restyling at the call site.
- Pure logic an app other than this one could use goes in `packages/core`, not `src/lib`.
- Local env files live in this folder (`apps/web/.env.local`), and the embedded database in `apps/web/.data/`.
- Tests that touch the database use in-memory PGlite with every migration applied. `server-only` is stubbed in `vitest.config.ts`.
