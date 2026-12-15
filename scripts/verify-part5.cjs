// Replay the real CLI. Never put captured logs inside the directory seen by dir.
const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const { join } = require("node:path");

const root = join(__dirname, "..");
const temp = fs.mkdtempSync(join(os.tmpdir(), "svg-part5-"));
const baseline = join(temp, "final");
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const cases = [
  { name: "cli-1", profile: "default", config: "plugins.config.json", file: "demo.svg" },
  { name: "cli-star", profile: "star", config: "plugins.star.json", file: "card.svg" },
];
if (process.argv.includes("--all")) {
  cases.push(
    { name: "cli-box", profile: "all", config: "plugins.all.json", file: "flowchart-box.svg" },
    { name: "cli-plugins", profile: "all", config: "plugins.all.json" },
  );
}

function extractFinal() {
  fs.mkdirSync(baseline);
  const input = execFileSync("git", ["archive", "refs/tags/final", "src", "tsconfig.json"], { cwd: root });
  execFileSync("tar", ["-xf", "-", "-C", baseline], { input });
}

function replay(source, args, cwd, input, file) {
  const { error, status, stdout, stderr } = spawnSync(process.execPath,
    ["-r", require.resolve("ts-node/register/transpile-only"), join(source, "src/cli/Repl.ts"), ...args],
    {
      cwd, input, timeout: 30000,
      env: { ...process.env, NODE_PATH: join(root, "node_modules"), TS_NODE_PROJECT: join(source, "tsconfig.json") },
    });
  if (error) throw error;
  assert.equal(status, 0, stderr.toString());
  const result = { stdout, stderr };
  if (file && fs.existsSync(join(cwd, file))) {
    result.svg = fs.readFileSync(join(cwd, file));
    fs.unlinkSync(join(cwd, file)); // restore the same starting directory for the next run
  }
  return result;
}

function verify({ name, profile, config, file }) {
  const input = fs.readFileSync(join(root, "doc/transcript", name + ".txt"));
  assert.doesNotMatch(input.toString(), /^\s*svg>/m);
  const cwd = join(temp, name);
  fs.mkdirSync(join(cwd, "docs"), { recursive: true });
  fs.copyFileSync(join(root, "fixtures/other.svg"), join(cwd, "other.svg"));
  const a = replay(root, ["--code", profile], cwd, input, file);
  const b = replay(root, ["--config", join(root, config)], cwd, input, file);
  assert.deepEqual(a, b, name + " code/config output differs");
  if (a.stderr.length) throw new Error(a.stderr.toString().trimEnd());
  assert.deepEqual(fs.readdirSync(cwd).sort(), ["docs", "other.svg"]);
  const text = a.stdout.toString();
  if (name === "cli-1") {
    assert.deepEqual(a, replay(baseline, [], cwd, input, file), "output differs from final");
    assert.match(text, /read other\.svg \(7 elements\)/);
  } else {
    assert.doesNotMatch(text, /^svg> error:/m);
  }
  if (file) assert.ok(a.svg?.length, "missing " + file);
  if (name === "cli-star") {
    assert.match(text, /rect#card .*fill=red \*\n.*text#caption .*"待办"\n/);
    assert.match(text, /svg> svg \(800x600\)\n└── g#layer\n.*fill=blue\n/);
  }
  if (name === "cli-box") {
    assert.match(text, /g#n2 \(box\) \*\n.*rect#n2-rect .*fill=#f5a623 \*\n.*text#n2-label .*"处理数据" \*/);
    assert.match(a.svg.toString(), /data-kind="box"/);
  }
  if (name === "cli-plugins") {
    assert.equal(text.match(/\[DIR\] +docs\n\[FILE\] +other\.svg\n/g)?.length, 3);
    assert.match(text, /\(total 0, containers 0\)/);
    assert.match(text, /rect: 1 +circle: 1 +\(total 2, containers 1\)/);
    assert.match(text, /rect: 1 +\(total 1, containers 1\)/);
  }

  const expected = join(root, "doc/part5/expected", name + ".json");
  const evidence = { stdout: text.split("\n"), stderr: "", stdoutSha256: hash(a.stdout) };
  if (file) evidence[file] = hash(a.svg);
  if (process.argv.includes("--record")) {
    fs.writeFileSync(expected, JSON.stringify(evidence, null, 2) + "\n");
  } else if (profile !== "all" || fs.existsSync(expected)) {
    assert.deepEqual(evidence, JSON.parse(fs.readFileSync(expected, "utf8")), name + " expected output changed");
  }
  console.log(`PASS ${name}  ${name === "cli-1" ? "final = " : ""}A = B  ${a.stdout.length} bytes  ${evidence.stdoutSha256}`);
}

try {
  extractFinal();
  for (const spec of cases) {
    try {
      verify(spec);
    } catch (error) {
      console.error(`FAIL ${spec.name}\n${error.message}`);
      process.exitCode = 1;
    }
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
