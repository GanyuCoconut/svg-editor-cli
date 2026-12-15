const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

// Phase 1 readiness check only. Full assignment replay belongs to stage 2.
const root = path.resolve(__dirname, "..");
const baselineArg = process.argv.indexOf("--baseline");
assert(baselineArg >= 0 && process.argv[baselineArg + 1],
  "Usage: node scripts/check-part2-readiness.cjs --baseline <built-final-directory>");
const baseline = path.resolve(process.argv[baselineArg + 1]);
const baselineSource = spawnSync("git", ["show", "final:src/cli/Repl.ts"], { cwd: root });
assert.equal(baselineSource.status, 0, "final must exist");
assert.equal(fs.readFileSync(path.join(baseline, "src/cli/Repl.ts"), "utf8").replace(/\r\n/g, "\n"),
  baselineSource.stdout.toString("utf8").replace(/\r\n/g, "\n"), "baseline entry must match final");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "svg-part2-readiness-"));
const config = path.join(root, "plugins.config.json");
const entries = JSON.parse(fs.readFileSync(config, "utf8")).plugins;
assert(entries.length > 0 && entries.every(entry => entry.enabled === false), "all optional plugins must be disabled");

function run(repo, args, input) {
  const entry = path.join(repo, "dist/cli/Repl.js");
  assert(fs.existsSync(entry), `Run npm ci and npm run build in ${repo}`);
  const result = spawnSync(process.execPath, [entry, ...args], {
    cwd: temp, input, encoding: "utf8", timeout: 15000, windowsHide: true,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "", "startup must have no stderr");
  return result.stdout;
}

const input = [
  "help", "init 800 600", "create g shapes",
  "create rect r1 0 0 10 20 red in shapes",
  "create circle c1 20 20 5 blue in shapes",
  "create ellipse e1 40 40 8 4 green in shapes",
  "create line l1 0 0 30 30 black in shapes",
  'create text t1 10 15 "阶段一" in shapes', "tree", "",
].join("\n");
const expectedErrors = ["stats", "dir", "init 100 100", 'create box b1 0 0 20 20 "title"', "tree", ""].join("\n");
const runs = [
  { name: "final", repo: baseline, args: [] },
  { name: "default", repo: root, args: [] },
  { name: "disabled-config", repo: root, args: ["--config", config] },
];
const outputs = runs.map(item => ({ name: item.name, output: run(item.repo, item.args, input) }));
for (const item of outputs) {
  assert(!item.output.includes("error:"), `${item.name} readiness input must succeed`);
  assert(item.output.includes("阶段一"), "UTF-8 text must survive");
  assert.equal(item.output, outputs[0].output, `${item.name} output must equal final bytes`);
}
for (const item of runs.slice(1)) {
  const output = run(item.repo, item.args, expectedErrors);
  assert(output.includes("error: unknown command: stats"));
  assert(output.includes("error: unknown command: dir"));
  assert(output.includes("error: unknown shape type: box"));
  assert(output.includes("svg (100x100)"), "REPL remains usable after rejected input");
}
const { createApp } = require(path.join(root, "dist/host/createApp.js"));
assert.deepEqual(createApp().registry.snapshot(), {
  shapes: ["circle", "ellipse", "g", "line", "rect", "text"],
  commands: [], decorators: [], attributes: [],
});
console.log(JSON.stringify({
  status: "passed",
  scope: "stage-1 readiness smoke, not full Phase 1 regression",
  node: process.version,
  optionalPluginsDisabled: entries.length,
  modes: outputs.map(item => item.name),
  successfulInputOutputEqual: true,
  sixDefaultShapesRegistered: true,
  optionalCommandsAndBoxUnavailable: true,
  replUsableAfterExpectedErrors: true,
}, null, 2));
// Only exact files created by this script would be removed here. The temporary
// directory is left in the system temp area for inspection after the check.
