---
name: change-plan-engine
description: Use when you change how Grind generates or validates plans (templates, paces, phases, run or strength sessions, personalization, goal distances, the validator). Measure every plan before and after.
---

# Change the plan engine

The engine is `packages/core/src/plan`. A small change to a template or rule moves workouts in every athlete's next plan, so the proof is a before-and-after over every input, not one sample.

1. **Baseline first.** On the unchanged code, save the matrix:
   `pnpm plan:matrix > "$TMPDIR/matrix-before.txt"` (use the session scratchpad on Windows). `pnpm plan:sample` prints one plan in full when you need to read one.
2. **Make the change** in `packages/core/src/plan`. Keep it pure; the rules in `packages/core/AGENTS.md` apply.
3. **Test the rule** next to it (`plan.test.ts`, `personalize.test.ts`, `workout-validation.test.ts`, …). Assert what an athlete would see (distances, days, phases), not internal steps.
4. **Measure after:** run the matrix again and diff the two files. Every difference must be one you meant. Explain each in the PR, and paste the diff or its summary.
5. **Validator changes** affect plans that already exist: an edit or proposal that used to pass may now fail. Search `apps/web/src/server/plans` and the MCP tools for callers, and say in the PR what happens to existing plans.
6. `pnpm verify`.
