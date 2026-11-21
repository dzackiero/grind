---
name: add-feature
description: Use when you start or continue a Grind feature or a change an athlete will notice (a new screen, a plan rule, an MCP capability, a sync change). The order from plan to PR. Read it before writing code.
---

# Add a feature

1. **Branch.** `git switch -c feat/<name>` from an up-to-date `main` (or the branch the owner named). For parallel work, one git worktree per branch.
2. **Plan.** Copy `docs/plans/_template.md` to `docs/plans/<yyyy-mm-dd>-<name>.md` and fill it (rules in `docs/plans/README.md`). Then build; don't wait for approval. Product questions go under **Questions for the owner** with the answer you build.
3. **Data shape first.** Write the types before logic. Domain rules are pure functions in `packages/core` with a `*.test.ts` next to them. Prefer one structure (a table, a union, a state machine) over conditionals spread across files.
4. **Schema**, if any: the skill `add-migration`.
5. **Server.** Wire the logic into `apps/web/src/server/<domain>` (or `apps/api` for code that has moved). Scope every query by `userId`. A change to an existing plan goes through the proposal flow and the validator.
6. **MCP**, if Claude should use it: the skill `add-mcp-tool`.
7. **UI.** Read `DESIGN.md`. shadcn components and their variants, semantic tokens only. Build the empty, loading and error states.
8. **Prove it works.** `pnpm verify`, then the skill `verify-app` for what an athlete sees. Paste the evidence, and say what you didn't run.
9. **PR.** Small, ordered commits. Fill `.github/pull_request_template.md`. Tick the plan's steps that this PR finishes.

A big feature is several PRs, one per plan step, each ending green. Stop and report after each step unless the owner said to keep going.
