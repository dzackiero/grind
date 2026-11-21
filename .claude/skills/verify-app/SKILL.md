---
name: verify-app
description: Use to prove a Grind change works in the running app, the way an athlete or Claude would use it (a screen, a flow, an API route, an MCP tool), before saying done or when reviewing. Launch, check, drive, capture evidence, clean up.
---

# Verify in the running app

Tests show branches; this shows the feature. Use the real path an athlete takes, never a test-only shortcut.

## Launch

- **Web app:** `pnpm dev` from the root (run it in the background). Ready when `http://localhost:3000/sign-in` answers 200. With no env it uses PGlite in `apps/web/.data/pglite` and migrates itself, so it starts from an empty data folder too.
- **API:** `pnpm dev:api`. Ready when `http://localhost:8787/health` returns `{"ok":true}`.
- If port 3000 is already taken, check whether it's the owner's own dev server before you use or stop it. Don't share their session; start yours on another port (`pnpm --filter @grind/web exec next dev --turbopack -p 3100`).

## Check before you drive

- The page answers, and the server log shows no errors on start.
- You're on the code you think: `git log -1 --oneline` in the checkout that runs the server.

## Drive

- **Screens:** open the page in the session's browser tool. Sign up a throwaway athlete (`verify-<timestamp>@kilo.test`) through `/sign-in`, go through `/onboarding` to get a plan, then use the feature. Check the mobile width too (390 px): it's a PWA used on phones.
- **HTTP routes:** call them with `curl` using the session cookie from sign-in. The route handlers are in `apps/web/src/app/api`.
- **End to end:** `pnpm smoke` (auth, plans, workouts) and `pnpm mcp:smoke` (OAuth and every MCP tool). Both check rows directly in Postgres, so they need a Postgres `DATABASE_URL` in `apps/web/.env.local` (the Neon `dev` branch); with PGlite only, they can't run. Say so if that's the case.
- **intervals.icu sync** needs a real API key. Don't connect a real athlete's account. The owner's dev seed (`INTERVALS_DEV_API_KEY`) is theirs to run.

## Evidence

Capture the action and the resulting state: a screenshot before and after, the response body, or the smoke output. Save screenshots in the session's scratchpad folder and show them with absolute paths. Name what each one proves. For data changes, show the data, not only the screen.

## Clean up

Stop only the servers you started. Delete throwaway athletes you made in a shared Postgres database (the smoke scripts clean up after themselves). Never delete `apps/web/.data` unless you created it in this session.

If something blocked you, say exactly what you didn't verify and why. Never present unverified work as checked.
