const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test } = require("node:test");
const { createApp } = require("../src/host/createApp");
const stats = require("../src/plugins/command-stats").default;
const dir = require("../src/plugins/command-dir").default;
const { createDirPlugin } = require("../src/plugins/command-dir");
const { DirCommand } = require("../src/plugins/command-dir/DirCommand");
const { NodeFsDirectoryAdapter } = require("../src/plugins/command-dir/NodeFsDirectoryAdapter");
const box = require("../src/plugins/shape-box").default;
const star = require("../src/plugins/tree-modified-star").default;
const root = path.resolve(__dirname, "..");

function start(...plugins) {
  const logs = [];
  const app = createApp({ codePlugins: plugins.map(plugin => ({ plugin })), log: x => logs.push(x) });
  assert.deepEqual(logs, []);
  return app;
}

function temporary(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "svg-part3-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function inDirectory(cwd, run) {
  const previous = process.cwd();
  try { process.chdir(cwd); return run(); }
  finally { process.chdir(previous); }
}

test("dir substitute: mixed entries, hidden names, stable ordinal sorting, no mutation", () => {
  const entries = [
    { name: "z", kind: "file" }, { name: "b", kind: "dir" },
    { name: ".hidden", kind: "file" }, { name: "A", kind: "file" },
    { name: "a", kind: "dir" }, { name: "link", kind: "other" },
    { name: ".cache", kind: "dir" }, { name: ".", kind: "dir" }, { name: "..", kind: "dir" },
  ];
  const before = structuredClone(entries);
  const command = new DirCommand({ list: cwd => {
    assert.equal(cwd, process.cwd());
    return entries;
  } });
  const expected = "[DIR]  .cache\n[DIR]  a\n[DIR]  b\n[FILE]  .hidden\n[FILE]  A\n[FILE]  link\n[FILE]  z";
  assert.equal(command.execute(), expected);
  entries.reverse();
  assert.equal(command.execute(), expected);
  entries.reverse();
  assert.deepEqual(entries, before);
});

test("dir substitute: empty directory and normalized read failure", () => {
  assert.equal(new DirCommand({ list: () => [] }).execute(), "(empty directory)");
  assert.throws(() => new DirCommand({ list: () => { throw new Error("EACCES"); } }).execute(),
    { message: `cannot read directory: ${process.cwd()}` });
});

test("dir with real adapter uses execution cwd, includes symlinks, does not recurse", t => {
  const cwd = temporary(t);
  const adapter = new NodeFsDirectoryAdapter();
  const command = new DirCommand(adapter);
  inDirectory(cwd, () => {
    assert.equal(command.execute(), "(empty directory)");
    fs.mkdirSync("docs");
    fs.writeFileSync("docs/nested", "");
    fs.writeFileSync(".hidden", "");
    fs.writeFileSync("z.txt", "");
    fs.symlinkSync("docs", "link");
    fs.symlinkSync("missing", "broken");
    assert.equal(command.execute(), "[DIR]  docs\n[FILE]  .hidden\n[FILE]  broken\n[FILE]  link\n[FILE]  z.txt");
    assert.equal(adapter.list(cwd).find(x => x.name === "link").kind, "other");
    assert.throws(() => adapter.list(path.join(cwd, "z.txt")));
    assert.throws(() => adapter.list(path.join(cwd, "missing")));
  });
});

test("stats requires a document, counts nested groups and box leaves in first-seen DFS order", () => {
  const { commands } = start(stats, box);
  assert.throws(() => commands.dispatch("stats"), /no document/);
  commands.dispatch("init");
  assert.equal(commands.dispatch("stats"), "(total 0, containers 0)");
  commands.dispatch("create g outer");
  commands.dispatch("create g inner in outer");
  commands.dispatch("create circle c 10 10 5 in inner");
  commands.dispatch('create box b 0 0 30 20 "title" in outer');
  commands.dispatch("create rect r 0 0 10 10");
  commands.dispatch("create g empty");
  assert.equal(commands.dispatch("stats"), "circle: 1  rect: 2  text: 1  (total 4, containers 4)");
  commands.dispatch("back r");
  assert.equal(commands.dispatch("stats"), "rect: 2  circle: 1  text: 1  (total 4, containers 4)");
  commands.dispatch("undo");
  assert.equal(commands.dispatch("stats"), "circle: 1  rect: 2  text: 1  (total 4, containers 4)");
  commands.dispatch("redo");
  assert.equal(commands.dispatch("stats"), "rect: 2  circle: 1  text: 1  (total 4, containers 4)");
  assert.throws(() => commands.dispatch("stats extra"), /usage: stats/);
});

for (const failure of [false, true]) {
  test(`dir ${failure ? "failure" : "success"} preserves document, dirty labels, cwd, undo and redo`, () => {
    const plugin = createDirPlugin({ list: () => {
      if (failure) throw new Error("denied");
      return [];
    } });
    const { commands, ctx } = start(plugin, stats, star);
    const cwd = process.cwd();
    const run = () => {
      if (failure) assert.throws(() => commands.dispatch("dir"), { message: `cannot read directory: ${cwd}` });
      else assert.equal(commands.dispatch("dir"), "(empty directory)");
    };
    run(); // no document required, even on failure
    assert.equal(ctx.document, null);
    assert.throws(() => commands.dispatch("dir extra"), /usage: dir/);
    commands.dispatch("init");
    run();
    commands.dispatch("stats");
    assert.equal(ctx.history.isLocked(), true); // does not unlock an existing IO lock
    commands.dispatch("create rect r 0 0 10 10");
    const document = ctx.document;
    document.setFilePath("/some/other/directory/image.svg");
    const tree = commands.dispatch("tree");
    run();
    commands.dispatch("stats");
    assert.equal(commands.dispatch("tree"), tree);
    assert.equal(ctx.document, document);
    assert.equal(document.getFilePath(), "/some/other/directory/image.svg");
    assert.equal(ctx.history.isLocked(), false);
    commands.dispatch("undo");
    assert.equal(document.hasId("r"), false);
    run();
    commands.dispatch("stats");
    commands.dispatch("redo");
    assert.equal(commands.dispatch("tree"), tree);
    assert.equal(process.cwd(), cwd);
  });
}

test("plugins independently enabled in code and config, with matching manifests and conditional help", t => {
  const temp = temporary(t);
  for (const statsEnabled of [false, true]) for (const dirEnabled of [false, true]) {
    const enabled = [statsEnabled, dirEnabled];
    const names = ["stats", "dir"];
    const codePlugins = [stats, dir].flatMap((plugin, i) => enabled[i] ? [{
      plugin, contributes: require(`../src/plugins/command-${names[i]}/package.json`).contributes,
    }] : []);
    const configPath = path.join(temp, "plugins.json");
    fs.writeFileSync(configPath, JSON.stringify({ plugins: names.map((name, i) => ({
      module: path.join(root, "src/plugins/command-" + name), enabled: enabled[i],
    })) }));
    for (const options of [{ codePlugins }, { configPath }]) {
      const logs = [];
      const { commands, registry } = createApp({ ...options, log: line => logs.push(line) });
      assert.deepEqual(logs, []);
      const help = commands.dispatch("help");
      names.forEach((name, i) => {
        assert.equal(new RegExp(`^ *${name} +`, "m").test(help), enabled[i]);
        if (!enabled[i]) assert.throws(() => commands.dispatch(name), { message: `unknown command: ${name}` });
        else {
          const contribution = registry.getCommand(name);
          assert.equal(contribution.isEdit, false);
          assert.equal(contribution.clearsHistory, false);
          assert.equal(contribution.requiresDocument, name === "stats");
        }
      });
    }
  }
  assert.equal(require("../plugins/command-stats").default, stats);
  assert.equal(require("../plugins/command-dir").default, dir);
});

test("real CLI code/config assembly produce byte-identical output for fixed cwd", t => {
  const temp = temporary(t);
  const cwd = path.join(temp, "cwd");
  fs.mkdirSync(cwd);
  fs.mkdirSync(path.join(cwd, "docs"));
  fs.writeFileSync(path.join(cwd, ".hidden"), "");
  fs.writeFileSync(path.join(cwd, "demo.svg"), "");
  const input = "dir\ndir extra\ninit\nstats\ncreate rect r 0 0 10 10\ndir\nstats\nundo\nstats\nredo\nstats\n";
  const replay = args => {
    const result = spawnSync(process.execPath, ["-r", require.resolve("ts-node/register"),
      path.join(root, "src/cli/Repl.ts"), ...args], {
      cwd, input, encoding: "utf8", timeout: 30000,
      env: { ...process.env, TS_NODE_PROJECT: path.join(root, "tsconfig.json") },
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  const output = replay(["--code", "all"]);
  assert.equal(output, replay(["--config", path.join(root, "plugins.all.json")]));
  assert.match(output, /\[DIR\]  docs\n\[FILE\]  .hidden\n\[FILE\]  demo.svg/);
  assert.match(output, /error: usage: dir/);
  assert.match(output, /rect: 1  \(total 1, containers 0\)/);
  assert.match(output, /\(total 0, containers 0\)/);
});
