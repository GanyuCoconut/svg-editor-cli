const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const { createApp } = require("../src/host/createApp");
const { default: plugin, ModifiedStar } = require("../src/plugins/tree-modified-star");
const { contributes } = require("../src/plugins/tree-modified-star/package.json");
const { Document } = require("../src/model/Document");
const { Group } = require("../src/model/Group");
const { Rect } = require("../src/model/Rect");
const star = { plugin, contributes };

function session(t, codePlugins = [star]) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "part5-star-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const app = createApp({ codePlugins, log: line => assert.fail(line) });
  const run = line => app.commands.dispatch(line);
  return { run, file: '"' + path.join(cwd, "test doc.svg") + '"' };
}

test("standalone decorator compares content and survives a change of label text", () => {
  const doc = new Document(40, 30);
  const group = new Group("group");
  const leaf = new Rect("r", 1, 2, 3, 4);
  group.addChild(leaf);
  doc.registerTree(group);
  doc.getRoot().addChild(group);
  const decorator = new ModifiedStar();
  const suffix = (shape, baseLine = "") => decorator.decorate({ doc, shape, baseLine });
  decorator.onCheckpoint(doc);
  assert.equal(suffix(group, "unrelated label"), "");
  leaf.moveBy(2, 3);
  for (const row of [null, group, leaf]) assert.equal(suffix(row), "*");
  leaf.moveBy(-2, -3);
  for (const row of [null, group, leaf]) assert.equal(suffix(row), "");
});

test("new nodes, save, edit, undo to checkpoint, redo and same-path save", t => {
  const { run, file } = session(t);
  run("init");
  assert.equal(run("tree"), "svg (800x600)");
  run("create g g1");
  run("create rect r 1 2 3 4 red in g1");
  run("create g sibling");
  assert.equal(run("tree").split(" *").length - 1, 4);
  run("save " + file);
  const saved = run("tree");
  assert.doesNotMatch(saved, / \*$/m);
  run("set r fill blue");
  const changed = run("tree");
  assert.match(changed, /^svg \(800x600\) \*\n├── g#g1 \*\n│   └── rect#r .*fill=blue \*\n└── g#sibling$/);
  assert.match(run("tree g1"), /^└── g#g1 \*\n    └── rect#r .* \*$/);
  run("undo");
  assert.equal(run("tree"), saved);
  run("redo");
  assert.equal(run("tree"), changed);
  run("save");
  run("move r 3 4"); // No tree between save and move.
  assert.match(run("tree r"), /fill=blue \*$/);
  run("undo");
  assert.equal(run("tree"), saved.replace("red", "blue"));
});

test("a failed save or read keeps the previous checkpoint, read and init replace it", t => {
  const { run, file } = session(t);
  run("init");
  run("create text t 5 6 \"title\"");
  assert.throws(() => run("save"), /no path/);
  assert.match(run("tree t"), / \*$/);
  run("save " + file);
  const clean = run("tree");
  run("move t 1 2");
  const dirty = run("tree");
  const missing = file.slice(0, -1) + '/missing.svg"';
  assert.throws(() => run("save " + missing), /cannot write/);
  assert.throws(() => run("read " + missing), /cannot read/);
  assert.equal(run("tree"), dirty);
  run("init 40 50");
  run("read " + file);
  run("move t 1 2");
  assert.equal(run("tree"), dirty);
  run("undo");
  assert.equal(run("tree"), clean);
  run("set t fill blue"); // fill is not printed on this row
  assert.match(run("tree t"), /"title" \*$/);
  run("init 10 20");
  assert.equal(run("tree"), "svg (10x20)");
});

test("reordering, reparenting, removal, no-op edits and canvas size", t => {
  const { run, file } = session(t);
  for (const line of ["init", "create g a", "create g b", "create g c in a",
    "create g d in a", "save " + file]) run(line);
  const clean = run("tree");
  run("move a 0 0");
  assert.equal(run("tree"), clean);
  run("front c");
  assert.match(run("tree a"), /^└── g#a \*\n    ├── g#d\n    └── g#c$/);
  run("undo");
  assert.equal(run("tree"), clean);
  run("addto b c");
  assert.match(run("tree"), /g#a \*\n.*g#d\n.*g#b \*\n.*g#c \*$/);
  run("undo");
  assert.equal(run("tree"), clean);
  run("delete c");
  assert.match(run("tree"), /^svg \(800x600\) \*\n├── g#a \*\n.*g#d\n└── g#b$/);
  run("undo");
  assert.equal(run("tree"), clean);
  run("canvas 100 200");
  assert.equal(run("tree"), clean.replace("(800x600)", "(100x200) *"));
  run("canvas 800 600");
  assert.equal(run("tree"), clean);
});

test("decorators are per activation, labels concatenate in registration order", t => {
  // A suffix-only test double. Does not import or implement the shape plugin.
  const label = {
    plugin: { name: "test-label", activate(ctx) {
      ctx.registerTreeDecorator({
        name: "test-label", decorate: ({ shape }) => shape?.isContainer() ? "(box)" : "",
      });
    } },
    contributes: { decorators: ["test-label"] },
  };
  const first = session(t, [label, star]);
  const second = session(t, [star, label]);
  const disabled = session(t, []);
  for (const { run } of [first, second, disabled]) {
    run("init");
    run("create g n");
  }
  assert.equal(first.run("tree n"), "└── g#n (box) *");
  assert.equal(second.run("tree n"), "└── g#n * (box)");
  assert.equal(disabled.run("tree n"), "└── g#n");
  first.run("save " + first.file);
  assert.equal(first.run("tree n"), "└── g#n (box)");
  assert.equal(second.run("tree n"), "└── g#n * (box)");
});

test("a plugin command named save does not record a built-in save checkpoint", t => {
  const shadow = {
    plugin: { name: "shadow", activate(ctx) {
      ctx.registerCommand({
        name: "save", requiresDocument: true,
        build: () => ({ execute: () => "no write", clearsHistory: false, isEdit: false }),
      });
    } },
    contributes: { commands: ["save"] },
  };
  const { run } = session(t, [star, shadow]);
  run("init");
  run("create g pending");
  assert.equal(run("save"), "no write");
  assert.equal(run("tree pending"), "└── g#pending *");
});
