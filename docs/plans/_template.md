---
feature: <name>
status: draft # draft | building | shipped
created: <yyyy-mm-dd>
---

# <Feature>

## Goal

Two sentences: what an athlete can do when this ships, and why it matters.

## Data shape

The types and tables this adds or changes, in the words of the code, and where each lives. Pure rules go in `packages/core`.

## Steps

Each step ends in a state `pnpm verify` can prove. Tick a step in the PR that finishes it.

- [ ] 1. …

## Not in this plan

What waits for later, and why.

## Questions for the owner

Only what an athlete sees or may do. Each with the answer the code builds.

## Done when

- [ ] `pnpm verify` passes
- [ ] New behavior has tests; a plan-engine change shows its `pnpm plan:matrix` result
- [ ] Seen working in the running app (skill `verify-app`): <what to open and what you should see>
