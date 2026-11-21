// Keeps the agent instructions true. Every `pnpm <script>` named in an AGENTS.md, CLAUDE.md or skill exists in the
// root package.json, and every repo path named in backticks exists. Run by `pnpm check`, `pnpm verify` and CI.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const skip = new Set(["node_modules", ".git", ".next", ".data", ".expo", "dist", "promo"]);
// pnpm's own commands, which are not scripts
const builtins = new Set([
  "install",
  "exec",
  "add",
  "remove",
  "run",
  "dlx",
  "approve-builds",
  "why",
  "outdated",
]);

function agentFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (skip.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return agentFiles(path);
    return name === "AGENTS.md" || name === "CLAUDE.md" || name === "SKILL.md" ? [path] : [];
  });
}

const scripts = new Set(
  Object.keys(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts),
);
const problems = [];

for (const file of agentFiles(root)) {
  const text = readFileSync(file, "utf8");
  const name = relative(root, file).replaceAll("\\", "/");

  // `pnpm --filter <pkg> <script>` runs a package's own script, which this check does not track
  for (const [, cmd] of text.matchAll(/\bpnpm (?!--filter|-r\b|-s\b)([a-z][a-z0-9:-]*)/g)) {
    if (!scripts.has(cmd) && !builtins.has(cmd))
      problems.push(`${name}: \`pnpm ${cmd}\` is not a script in the root package.json`);
  }

  for (const [, raw] of text.matchAll(
    /`((?:apps|docs|packages|scripts|\.claude|\.github)\/[^`\s]*)`/g,
  )) {
    if (/[<>*{}]/.test(raw)) continue;
    // Secret files are ignored by git, but the instructions may name them
    if (/(^|\/)\.env(\.|$)/.test(raw)) continue;
    const path = raw.replace(/[.,:;]+$/, "").replace(/:\d+$/, "");
    if (!existsSync(join(root, path))) problems.push(`${name}: path \`${raw}\` does not exist`);
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`agent instructions are true (${scripts.size} scripts known)`);
