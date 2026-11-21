## Why

<!-- The goal in one or two sentences. Plan: docs/plans/<file>.md, or "none" for a fix, refactor or docs. -->

## What changed

<!-- Grouped by area. Name the real functions, routes, tables or tools. -->

## Blast radius

<!-- What else this can affect: existing plans, migrations on existing rows, MCP clients, emails, the mobile app's AppType. "None" if none. -->

## Verification

- [ ] `pnpm verify` passes. Last line:
  ```
  verify passed (…s)
  ```
- [ ] Seen working in the running app (skill `verify-app`): <!-- what you opened and what you saw, or N/A and why -->
- [ ] Plan engine: `pnpm plan:matrix` diff explained <!-- or N/A -->
- [ ] Migration: what it does to existing rows <!-- or N/A -->
- [ ] MCP tool changed: `docs/mcp-connector.md` updated, `pnpm mcp:smoke` run <!-- or N/A -->

## Not in this PR

<!-- What waits for later. -->
