---
name: review-pr
description: Review a Grind pull request with an independent reviewer, every finding checked against the code, and a ranked verdict. Can also post the review, fix the findings and merge. Use when the user asks to review, re-review or check a PR, asks if it can merge, or says "review #31", "cek PR ini", "bisa di-merge belom".
argument-hint: <PR number or URL> [post] [fix] [merge]
---

# Review a PR

Arguments: `$ARGUMENTS`. Without `post`, `fix` or `merge` (or the same in plain words, like "benerin" or "kasih komen"), review and report in chat only, and change nothing.

## 1. Read it

- `gh pr view <n> --json title,body,baseRefName,headRefName,headRefOid,mergeable,files,reviews,comments` and `gh pr diff <n>`. Inline comments: `gh api repos/dzackiero/grind/pulls/<n>/comments --paginate`.
- Read the root `AGENTS.md`, the `AGENTS.md` of every folder the diff touches, and the plan in `docs/plans/` it names.
- On a re-review, mark each earlier comment Fixed, Partly fixed or Open.

## 2. Start the independent reviewer first

Before your own pass, so the two stay independent: `delegate_task` with `target: { providerInstanceId: "codex", model: "gpt-6.1-sol", options: { reasoningEffort: "high" } }`, `role: "review"`, `mode: "async"`, and only this brief:

> Review https://github.com/dzackiero/grind/pull/<n>. REVIEW ONLY: do not edit files, commit, push, comment on GitHub or merge. Read AGENTS.md, the AGENTS.md of the folders touched and the plan the PR names, then the diff, and check its claims against the code. For each finding: severity (must fix, should fix, small), file:line, the defect in one sentence, and a concrete scenario with real values. Report only what you can show.

If it can't start, say so and continue. Don't silently swap in another model.

## 3. Your own pass

Look hardest at what tests miss in this codebase:

- **Isolation:** every query scoped by `userId`; no user id from a request or tool input.
- **Athlete control:** plan changes go through proposals and the validator; `expectedRevision` is checked; nothing writes workouts directly.
- **Matching:** extra training never completes a different planned workout.
- **Migrations:** what happens to existing rows; expand-then-contract; old code against the new schema.
- **MCP:** tools registered in the right scope block; no renamed or removed tools or fields; honest annotations.
- **Email:** goes through the outbox; idempotent; rechecks preferences at delivery.
- **Boundaries:** `packages/core` stays pure; `server-only` on server code; no `NEXT_PUBLIC_` secrets.
- **Plan engine:** a template or validator change shows its `pnpm plan:matrix` diff, and every difference is explained.
- **UI:** `DESIGN.md` tokens; empty, loading and error states; works at 390 px.
- **Claims:** the PR does what its body says, and its verification was really run.

## 4. Verify, then merge the findings

Check every finding yourself against the code, the reviewer's included; drop what doesn't hold. Run a test or the app (skill `verify-app`) when reading can't settle it. Combine duplicates and note who found what.

## 5. Report in chat

Casual Indonesian, code terms as they are. Start with the verdict: **approve**, **request changes**, or **bisa merge dengan catatan**, and what you didn't run. Then **Must fix**, **Should fix**, **Small**, each with `file:line`, the defect, and an example with real values. When approving, add **Sudah dicek**: what you verified. Product decisions come last with options and your recommendation, answerable in one line (`1A, 2B`).

## 6. Post (only with `post`)

In English, as the owner's review: one review through `gh api repos/dzackiero/grind/pulls/<n>/reviews` with inline comments on exact lines. `COMMENT` on the owner's own PRs (GitHub refuses the others there). Read it back to confirm it landed. No local file paths.

## 7. Fix (only with `fix`)

On the PR branch in its own worktree. A failing test before each behavior fix. `pnpm verify` before pushing. Never force-push.

## 8. Merge (only with `merge`, in this request)

Only when no must-fix is open, CI is green on the final commit, and the PR is `MERGEABLE`: `gh pr merge <n> --merge`. Merging deploys production and runs its migrations, so say afterwards what wasn't verified.
