# Plans

One file per feature or multi-step change: `docs/plans/<yyyy-mm-dd>-<name>.md`, started from [`_template.md`](_template.md). A plan is the contract an agent builds against. It's written before the code and reviewed by the owner together with the code, in the same PR.

## When to write one

- A new feature, a change an athlete will notice, a schema change, or work that spans several PRs: write a plan.
- A bug fix, a refactor that keeps behavior, or docs: no plan. The PR description is enough.

## Rules

1. **Build after writing it.** The code doesn't wait for a separate approval. Technical choices are the author's and go in the plan. Questions only the owner can answer (what an athlete sees or may do) go under **Questions for the owner**, each with the answer the code builds.
2. **Name the data shape.** Types, tables and columns in the words of the code, and where each lives (`packages/core`, `apps/web/src/server`, `apps/api`).
3. **Steps end in a check.** Each step of **Steps** finishes in a state `pnpm verify` can prove. In a multi-step plan, do one step, verify, tick it, commit, and report before the next.
4. **Done when is a checklist anyone can verify**, including how to look at it in the running app.
5. **When it ships**, set `status: shipped` and `shipped: <date>` in the PR that finishes it.
