// PostToolUse hook for Edit, Write and MultiEdit. Formats the file that was just changed, so formatting is never the
// agent's job. Skips the folders .oxfmtrc.json ignores.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const file = input.tool_input?.file_path;
if (!file) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const abs = resolve(root, file);
const rel = relative(root, abs).replaceAll("\\", "/");

if (
  /\.(ts|tsx|mts|mjs|js|jsx|css|json|md|yml|yaml)$/.test(rel) &&
  !rel.startsWith("..") &&
  !/(^|\/)(node_modules|\.next|\.data|\.expo|drizzle|public|docs|promo)\//.test(rel) &&
  !rel.endsWith("pnpm-lock.yaml")
) {
  spawnSync(`pnpm exec oxfmt "${abs}"`, { cwd: root, stdio: "ignore", shell: true });
}
