// `pnpm verify`: everything "done" means, in lanes that run side by side. A lane stops at its first failure.
// Output of a step that passed is hidden; a failed one is shown whole. Same checks as CI, plus the repo-rule scripts.
import { spawn } from "node:child_process";

const lanes = [["pnpm check", "pnpm build"], ["pnpm test --maxWorkers=2"]];

const seconds = (since) => `${((Date.now() - since) / 1000).toFixed(1)}s`;

function run(command) {
  return new Promise((resolve) => {
    const start = Date.now();
    const chunks = [];
    const child = spawn(command, { shell: true, env: { ...process.env, FORCE_COLOR: "0" } });
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.stderr.on("data", (chunk) => chunks.push(chunk));
    child.on("error", (error) =>
      resolve({ command, ok: false, took: seconds(start), output: String(error) }),
    );
    child.on("close", (code) =>
      resolve({
        command,
        ok: code === 0,
        took: seconds(start),
        output: Buffer.concat(chunks).toString("utf8"),
      }),
    );
  });
}

async function runLane(steps) {
  const results = [];
  for (const step of steps) {
    const result = await run(step);
    console.log(`${result.ok ? "ok    " : "FAILED"} ${step} (${result.took})`);
    if (!result.ok) console.log(`\n${result.output}\n`);
    results.push(result);
    if (!result.ok) break;
  }
  return results;
}

const start = Date.now();
const results = (await Promise.all(lanes.map(runLane))).flat();
const failed = results.filter((result) => !result.ok);
console.log(
  failed.length
    ? `\nverify failed: ${failed.map((r) => r.command).join(", ")}`
    : `\nverify passed (${seconds(start)})`,
);
process.exit(failed.length ? 1 : 0);
