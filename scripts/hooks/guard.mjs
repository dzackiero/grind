// PreToolUse hook for Edit, Write and MultiEdit. Blocks what an agent must never do by hand. Exit code 2 blocks the
// call and shows the message to the agent.
import { existsSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const file = input.tool_input?.file_path;
if (!file) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const rel = relative(root, resolve(root, file)).replaceAll("\\", "/");
const name = rel.split("/").pop() ?? "";
const block = (why) => {
  console.error(`Blocked: ${why}`);
  process.exit(2);
};

if (/^\.env(\..+)?$/.test(name) && !name.endsWith(".example")) {
  block(`${rel} holds secrets. Change the matching .env.example and tell the owner what to set.`);
}
// Migrations run against production on merge. drizzle-kit writes new ones; nobody edits an existing one.
if (/(^|\/)drizzle\/meta\//.test(rel)) {
  block(`${rel} is drizzle-kit's journal. Change the schema and run \`pnpm db:generate\`.`);
}
if (/(^|\/)drizzle\/[^/]+\.sql$/.test(rel) && existsSync(resolve(root, rel))) {
  block(
    `${rel} is an existing migration. Never edit one; change the schema and run \`pnpm db:generate\`.`,
  );
}
if (name === "pnpm-lock.yaml") {
  block("pnpm-lock.yaml is generated. Use `pnpm add` or `pnpm install`.");
}
