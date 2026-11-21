# AGENTS.md

Instructions for coding agents working on Grind. Read this file, then the `AGENTS.md` of the folder you work in. Keep it under about 120 lines: every line loads into every session.

## Product

Grind is one training plan for running and strength. An athlete picks a goal (5K, 10K, half, marathon, or a custom distance), Grind generates a rule-based plan, syncs what their watch recorded from intervals.icu, matches runs to planned workouts, and lets Claude act as a coach through an MCP connector.

The principle behind most design decisions: **the athlete stays in control.** Claude reads training data and _proposes_ changes; nothing in an existing plan changes until the athlete accepts a proposal. Every plan change passes the validator.

## Glossary

- **Plan:** a generated block of weeks for one goal, built from templates in `packages/core/src/plan`. One active plan per athlete.
- **Phase / week / workout:** a plan has phases (base, build, peak, taper), weeks, and workouts (run or strength) on calendar days.
- **Activity:** something recorded, synced from intervals.icu or logged manually. Not the same as a workout.
- **Match:** linking an activity to a planned workout, which marks it done (`packages/core/src/matching.ts`). Extra training never completes a different planned workout.
- **Proposal / plan change:** a pending edit to the plan, created by MCP tools or the app, applied only when accepted (`apps/web/src/server/plans/changes.ts`).
- **`planRevision`:** optimistic-concurrency counter on the plan. Writers pass it as `expectedRevision`; a stale value is a conflict, not a silent overwrite.
- **Coaching profile:** athlete preferences (produce warnings) and constraints (block changes), with its own `coachingRevision`.
- **Strength focus:** `push`, `pull`, `legs`, `upper`, `lower`, `full`, `core`, `posterior_chain`, `chest_back`, `shoulders_arms`, `legs_core`.
- **Habit:** a recurring non-workout check-in with a schedule and streak.

## Workspace

| Folder          | What it is                                                                                   | Rules                     |
| --------------- | -------------------------------------------------------------------------------------------- | ------------------------- |
| `apps/web`      | The Next.js 15 app in production: pages, route handlers, server logic, DB schema, migrations | `apps/web/AGENTS.md`      |
| `apps/api`      | Hono API, being built to replace the Next.js backend for the mobile app                      | `apps/api/AGENTS.md`      |
| `packages/core` | `@grind/core`: pure domain logic shared by every app (plan engine, validator, matching, …)   | `packages/core/AGENTS.md` |
| `docs/`         | Runbooks, architecture, and `docs/plans/` (one plan per feature)                             | `docs/plans/README.md`    |
| `DESIGN.md`     | The design system (tokens and rules), shared by every app                                    |                           |

## Commands

Run everything from the repo root. These are the commands you need; don't invent others.

| To                                                      | Run                                                                             |
| ------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Run the web app (http://localhost:3000, PGlite, no env) | `pnpm dev`                                                                      |
| Run the API (http://localhost:8787)                     | `pnpm dev:api`                                                                  |
| **Check everything before a PR**                        | `pnpm verify`                                                                   |
| Lint, format, types, design tokens, agent docs          | `pnpm check` (repair formatting: `pnpm format`)                                 |
| All tests / one package                                 | `pnpm test --maxWorkers=2` / `pnpm test:web`, `pnpm test:api`, `pnpm test:core` |
| One test file while iterating                           | `pnpm --filter @grind/web exec vitest run src/server/plans`                     |
| Build                                                   | `pnpm build`                                                                    |
| New migration after editing the schema                  | `pnpm db:generate`                                                              |
| After changing plan templates or the validator          | `pnpm plan:matrix`                                                              |
| End to end against a running `pnpm dev`                 | `pnpm smoke` / `pnpm mcp:smoke`                                                 |
| DESIGN.md against the spec (needs network)              | `pnpm design:lint`                                                              |

**Done means:** `pnpm verify` passes. A schema change includes its generated migration. A behavior change has a colocated `*.test.ts`. A plan-engine change shows its `pnpm plan:matrix` result in the PR.

## How to work

- **Name the data shape first.** Before logic, write the types and where they live. Domain rules go in `packages/core` as pure functions with tests; apps only do IO.
- **Smallest change that solves it.** Delete before you add. No compatibility layers you'll have to remove later.
- **Prove it works on the real thing.** Tests passing is not the same as working. For behavior an athlete sees, run the app (skill `verify-app`) and show the evidence. Say what you didn't run.
- **Bugs: reproduce first.** A failing test lands before the fix (skill `fix-bug`).
- **Features start with a plan** in `docs/plans/` (skill `add-feature`). Build after writing it; the owner reviews plan and code together.
- **Long work: one step at a time.** Finish a step, run `pnpm verify`, commit, report. Don't start the next phase of a multi-phase plan unasked.
- **A lesson learned twice becomes a check**, not a new line here: a lint rule, a test, a hook or a script. Add it to the table below.

Skills in `.claude/skills/`: `add-feature`, `fix-bug`, `add-migration`, `add-mcp-tool`, `change-plan-engine`, `verify-app`, `review-pr`.

## What to do without asking

- **Do it:** install, tests, `pnpm verify`, `pnpm db:generate`, dev servers, local PGlite, commits on your branch, opening a PR.
- **Ask first:** pushing, merging, anything that reaches production (Neon, Vercel, Resend, real intervals.icu accounts), editing `.env*`.
- **Decide technical choices yourself** and write them in the plan or PR. Ask the owner only what an athlete sees or may do.

## Rules that bite

- Every query on user data is scoped by `userId`. MCP tools get `userId` and `scopes` from the token; never accept a user id from tool input.
- Don't bypass the plan validator or the proposal flow to change an existing plan.
- Server code that touches the DB or secrets imports `"server-only"`. Never prefix secrets with `NEXT_PUBLIC_`.
- Migrations are forward-only and run against production on merge. Prefer expand-then-contract: old code briefly runs against the new schema.
- Units: workout distance in km, step distance in metres, pace in seconds/km, durations in seconds.
- Don't add Vercel crons (the Hobby plan rejects them). Scheduling runs through a Neon Function Trigger.
- Bump `VERSION` in `apps/web/public/sw.js` when changing precached content.

### What enforces them

| Rule                                                | Enforced by                                                       |
| --------------------------------------------------- | ----------------------------------------------------------------- |
| No secrets read or written                          | `.claude/settings.json` deny list, `scripts/hooks/guard.mjs`      |
| No edits to an existing migration or `drizzle/meta` | `scripts/hooks/guard.mjs`; tests apply every migration from empty |
| No hand-edited lockfile                             | `scripts/hooks/guard.mjs`                                         |
| Formatting                                          | `scripts/hooks/format.mjs` on every edit, `pnpm check`, CI        |
| Don't finish with failing checks                    | `scripts/hooks/stop.mjs` runs `pnpm check`                        |
| No push to `main`, force push or `--no-verify`      | `.claude/settings.json` deny list                                 |
| Design tokens, no raw colours, no restyled shadcn   | `@shadcn/lint` rules, `pnpm design:check`                         |
| Commands and paths in these docs exist              | `scripts/check-agents-md.mjs` (in `pnpm check` and CI)            |
| `userId` scoping, proposal flow, validator          | Review and tests only. Add a check when one is possible           |

## Workflow

- Trunk-based: a branch per change, a PR to `main`, never push to `main`. Use `.github/pull_request_template.md`.
- CI (`.github/workflows/ci.yml`) must pass. Merging to `main` deploys `apps/web` to Vercel and applies migrations to production.
- Never run `db:migrate`, `neon deploy` or anything else against production. CI does that.

## Read more

- `docs/architecture.md`: how data flows from intervals.icu to plans and MCP.
- `docs/deployment.md`: environments, CI/CD, production setup.
- `docs/email.md`: email flows and the Neon scheduler runbook.
- `docs/mcp-connector.md`: connecting Claude and the tool reference.
- `docs/pwa.md`: install and service worker.
- `docs/agent-readiness.md`: roadmap for agent tooling.
