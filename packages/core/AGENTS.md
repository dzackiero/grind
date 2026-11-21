# packages/core

`@grind/core`: the domain logic every app shares. The plan engine (`src/plan`: generate, validate, edit, personalize, templates), matching, coaching, habits, efforts, points, strength logs and the weekly review. Commands are in the root `AGENTS.md`.

## Rules

- **Pure TypeScript only.** No database, network, file system, `process.env`, React or framework imports. Only `zod` as a dependency. It must run unchanged in Node, Next.js and React Native.
- **Import paths are the public API.** Apps import `@grind/core/<module>` (`@grind/core/plan`, `@grind/core/plan/dates`), mapped by `exports` in `package.json`. Inside the package, use relative imports.
- **Every behavior has a test** next to it (`*.test.ts`). These are the fastest tests in the repo; keep them free of IO.
- **Plan engine changes** (templates, paces, the validator, personalization) follow the skill `change-plan-engine`: run `pnpm plan:matrix` before and after, and explain any difference.
