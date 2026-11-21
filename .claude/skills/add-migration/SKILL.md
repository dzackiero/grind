---
name: add-migration
description: Use when the Grind database schema changes (a table, column, index or constraint). Edit the Drizzle schema, generate, read and test the migration. Migrations run against production on merge.
---

# Add a migration

Merging to `main` applies every new migration to the production Neon database (the `migrate` job in `.github/workflows/ci.yml`), while the previous deploy may still be serving traffic.

1. **Change the schema** in `apps/web/src/server/db/schema` (`app.ts`, `auth.ts`, `email.ts`). Athlete data is scoped like the existing tables: a `userId` referencing `user.id` with `onDelete: "cascade"` (or a parent row that has one, such as a plan), and an index that starts with `userId` when queries filter by it (see `activity_user_date` in `app.ts`).
2. **Expand, then contract.** Add columns as nullable or with a default. Never drop or rename a column in the same PR as the code that stops using it: stop using it first, drop it in a later PR.
3. **Generate:** `pnpm db:generate`. Never write or edit a migration by hand; the guard hook blocks edits to existing ones and to `drizzle/meta`.
4. **Read the SQL** in `apps/web/drizzle/`. Check what happens to existing rows: a `NOT NULL` without a default fails on a table with data; a data fix needs its own `UPDATE`.
5. **Test.** `pnpm test:web` builds every database from empty with all migrations, so a broken migration fails here. Add a test for the new behavior, and one that another athlete can't read the new rows.
6. **Say it in the PR:** what the migration does to existing rows, and whether the old code still works against the new schema.

Two branches both added a migration? Rebase onto `main`, delete your generated files (SQL and the matching `drizzle/meta` changes) with git, and run `pnpm db:generate` again.
