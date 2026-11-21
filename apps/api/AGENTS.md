# apps/api

The Hono API that will serve the mobile app and replace the Next.js backend. Today it has a health route only; features move here from `apps/web/src/server` one at a time. Commands are in the root `AGENTS.md`.

## Conventions

- **One chained app.** Routes chain on the Hono instance in `src/app.ts` (or on sub-apps mounted with `.route()`), so `AppType` carries every route's types for the mobile app's `hc<AppType>` client. A route registered with a separate statement drops out of `AppType`.
- **Validate at the boundary.** Parse every body, query and param with zod before it reaches logic (add `@hono/zod-validator` with the first route that takes input). Inside, trust the types.
- **Logic lives elsewhere.** A handler parses input, calls `@grind/core` or a server module, and shapes the response. Domain rules never live in a handler.
- **`userId` comes from the session**, never from the request body or params.
- **Port, don't fork.** When moving a feature from `apps/web/src/server`, move its tests with it and keep the behavior identical. Delete the old copy in the same change once nothing calls it.
- `src/server.ts` is the local dev server only. The deploy target is not chosen yet; don't add platform-specific code without a plan.

## Tests

`app.request(path, init)` drives the app in-process, with no server or port: see `src/app.test.ts`. Run `pnpm test:api`.
