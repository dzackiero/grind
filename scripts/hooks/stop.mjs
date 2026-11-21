// Stop hook. Before the agent says it is done, run the checks that match what it changed. If one fails, exit 2: the
// message goes back to the agent, which keeps working instead of declaring victory.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
// Already continuing because of this hook: don't loop forever
if (input.stop_hook_active) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const run = (cmd) => spawnSync(cmd, { cwd: root, shell: true, encoding: "utf8" });

const changed = run("git status --porcelain")
  .stdout.split("\n")
  .filter(Boolean)
  .map((line) => line.slice(3).replaceAll('"', ""));
const touches = (re) => changed.some((f) => re.test(f));

const checks = [];
if (touches(/\.(ts|tsx|mts|mjs|js|css|json)$|^DESIGN\.md$/))
  checks.push(["pnpm check", "pnpm check"]);
else if (touches(/(AGENTS|CLAUDE|SKILL)\.md$/))
  checks.push(["agent instructions", "node scripts/check-agents-md.mjs"]);

for (const [label, cmd] of checks) {
  const res = run(cmd);
  if (res.status !== 0) {
    console.error(
      `${label} fails. Fix it before you finish.\n\n${(res.stdout + res.stderr).slice(-3000)}`,
    );
    process.exit(2);
  }
}
