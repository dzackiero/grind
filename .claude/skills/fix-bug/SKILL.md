---
name: fix-bug
description: Use when something in Grind behaves wrong (a wrong plan, a missed match, a sync gap, a broken screen, an MCP tool error). Reproduce, find the root cause, land a failing test before the fix.
---

# Fix a bug

Every line you ship traces to evidence. A change that "might help" is a hypothesis, not a fix.

1. **Reproduce it yourself.** The cheapest surface that shows it: a unit test in `packages/core` for plan, matching or coaching logic; a PGlite test in `apps/web` for server logic; the running app (skill `verify-app`) for UI or flows. Ask the owner only for what you can't reach (their account's data, their watch), and say why.
2. **Find the first place it goes wrong.** List the candidate causes, then rule them out with evidence: a log, a value read at runtime, a smaller input. `git log -p` on the code shows when and why it changed. Don't guess.
3. **Write the failing test** at the lowest level that shows the bug, and see it fail for the right reason.
4. **Fix the cause, not the symptom.** A guard is a fix only when the state it handles is legitimate. Revert anything an earlier, disproved hypothesis added.
5. **Verify on the surface where it was reported.** The original repro now passes, and `pnpm verify` passes.
6. **Commit the test before the fix** (two commits), then open the PR: what was broken, the root cause, the fix, and the failing-then-passing output.
