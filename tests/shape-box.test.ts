import assert from "assert";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { createApp } from "../src/host/createApp";
import { ConfigPluginLoader } from "../src/host/ConfigPluginLoader";
import { ExtensionRegistry } from "../src/plugin/ExtensionRegistry";
import { AttributeHandler } from "../src/plugin/types";
import { Rect } from "../src/model/Rect";
import { Group } from "../src/model/Group";
import { TextShape } from "../src/model/TextShape";
import boxPlugin, { BoxAttributeHandler } from "../src/plugins/shape-box";
import { SvgReader } from "../src/io/SvgReader";
import { SvgWriter } from "../src/io/SvgWriter";

const contributes = {
  shapes: ["box"],
  decorators: ["box-type-label"],
  attributes: ["box-attributes"],
};

function makeApp() {
  return createApp({ codePlugins: [{ plugin: boxPlugin, contributes }] });
}

function run(): void {
  const app = makeApp();
  app.commands.dispatch("init 800 600");
  assert.strictEqual(
    app.commands.dispatch('create box n1 120 100 160 60 "开始"'),
    "box#n1 created (g#n1 + rect#n1-rect + text#n1-label)"
  );
  const doc = app.ctx.requireDocument();
  const box = doc.getShape("n1") as Group;
  const rect = doc.getShape("n1-rect") as Rect;
  const label = doc.getShape("n1-label") as TextShape;
  assert.strictEqual(box.getDataKind(), "box");
  assert.strictEqual(box.isCompositeShape(), true);
  assert.strictEqual(rect.getAttr("fill"), "#4a90d9");
  assert.strictEqual(label.getAttr("x"), 140);
  assert.strictEqual(label.getAttr("y"), 135);
  assert.match(app.commands.dispatch("tree n1"), /^└── g#n1 \(box\)/);

  assert.strictEqual(
    app.commands.dispatch("move n1 0 100"),
    "box#n1 moved by (0,100)"
  );
  assert.strictEqual(rect.getAttr("y"), 200);
  assert.strictEqual(app.commands.dispatch("undo"), "box#n1 moved back by (0,-100)");
  assert.strictEqual(rect.getAttr("y"), 100);
  app.commands.dispatch("set n1 fill #f5a623");
  assert.strictEqual(rect.getAttr("fill"), "#f5a623");
  app.commands.dispatch("undo");
  assert.strictEqual(rect.getAttr("fill"), "#4a90d9");
  app.commands.dispatch("redo");
  assert.strictEqual(rect.getAttr("fill"), "#f5a623");
  app.commands.dispatch('set n1 label "处理数据 v2"');
  assert.strictEqual(label.getAttr("text"), "处理数据 v2");
  app.commands.dispatch("undo");
  assert.strictEqual(label.getAttr("text"), "开始");
  app.commands.dispatch("redo");
  assert.strictEqual(label.getAttr("text"), "处理数据 v2");
  assert.throws(() => app.commands.dispatch("ungroup n1"), /cannot ungroup composite shape/);

  app.commands.dispatch('create box n2 520 100 160 60 "处理数据"');
  app.commands.dispatch("create line edge 280 130 520 130 black");
  app.commands.dispatch("group flow n1 n2 edge");
  app.commands.dispatch("move n2 0 100");
  assert.strictEqual((doc.getShape("n2-rect") as Rect).getAttr("y"), 200);
  app.commands.dispatch("undo");
  assert.strictEqual((doc.getShape("n2-rect") as Rect).getAttr("y"), 100);

  const svg = new SvgWriter().write(doc);
  assert.match(svg, /<g id="n1" data-kind="box">/);
  const restored = new SvgReader(app.registry).read(svg).document;
  const restoredBox = restored.getShape("n1") as Group;
  assert.strictEqual(restoredBox.getDataKind(), "box");
  assert.strictEqual(restoredBox.isCompositeShape(), true);
  assert.strictEqual(
    (restored.getShape("n1-label") as TextShape).getAttr("text"),
    "处理数据 v2"
  );
  assert.throws(
    () =>
      new SvgReader(app.registry).read(
        '<svg><g id="bad" data-kind="box"><rect id="bad-rect"/></g></svg>'
      ),
    /malformed box: bad/
  );
  assert.throws(
    () =>
      new SvgReader(app.registry).read(
        '<svg><rect id="same"/><circle id="same"/></svg>'
      ),
    /id already exists: same/
  );
  const importedWithoutFill = new SvgReader(app.registry).read(
    '<svg><g id="plain" data-kind="box"><rect id="plain-rect"/><text id="plain-label">plain</text></g></svg>'
  ).document;
  assert.strictEqual(
    (importedWithoutFill.getShape("plain-rect") as Rect).getAttr("fill"),
    "#4a90d9"
  );

  // A duplicate derived id must fail before any part of the new tree registers.
  app.commands.dispatch('create text n3-rect 0 0 "occupied"');
  const before = doc.countElements();
  assert.throws(
    () => app.commands.dispatch('create box n3 0 0 10 10 "x"'),
    /id already exists: n3-rect/
  );
  assert.strictEqual(doc.countElements(), before);
  assert.strictEqual(doc.hasId("n3"), false);

  const savePath = path.join(os.tmpdir(), `shape-box-acceptance-${process.pid}.svg`);
  try {
    assert.match(app.commands.dispatch(`save ${savePath}`), /^saved to /);
    assert.match(fs.readFileSync(savePath, "utf8"), /data-kind="box"/);
  } finally {
    if (fs.existsSync(savePath)) fs.unlinkSync(savePath);
  }

  testPartialFailureRollback();
  testHandlerConflict();
  testConfigPackageWrapper();
  console.log("shape-box tests passed");
}

function testPartialFailureRollback(): void {
  const app = makeApp();
  app.commands.dispatch("init");
  app.commands.dispatch('create box n1 0 0 10 10 "x"');
  const doc = app.ctx.requireDocument();
  const rect = doc.getShape("n1-rect") as Rect;
  const originalSetAttr = rect.setAttr.bind(rect);
  let shouldThrow = true;
  rect.setAttr = (name: string, value: string): void => {
    originalSetAttr(name, value);
    if (name === "fill" && shouldThrow) {
      shouldThrow = false;
      throw new Error("simulated setter failure");
    }
  };
  const handler = new BoxAttributeHandler();
  assert.throws(() => handler.apply(doc, "n1", "fill", "red"), /simulated setter failure/);
  assert.strictEqual(rect.getAttr("fill"), "#4a90d9");
  app.commands.dispatch("undo");
  assert.strictEqual(doc.hasId("n1"), false);
  app.commands.dispatch("redo");
  assert.strictEqual(
    (doc.getShape("n1-rect") as Rect).getAttr("fill"),
    "#4a90d9"
  );
}

function testHandlerConflict(): void {
  const app = makeApp();
  app.commands.dispatch("init");
  app.commands.dispatch('create box n1 0 0 10 10 "x"');
  const conflicting: AttributeHandler = {
    name: "test-conflict",
    handles: (_doc, id, attr) => id === "n1" && attr === "fill",
    apply: () => ({ message: "must not run", undo: () => undefined }),
  };
  app.registry.registerAttributeHandler(conflicting);
  assert.throws(
    () => app.commands.dispatch("set n1 fill red"),
    /attribute handler conflict for n1\.fill: box-attributes, test-conflict/
  );
  assert.strictEqual(
    (app.ctx.requireDocument().getShape("n1-rect") as Rect).getAttr("fill"),
    "#4a90d9"
  );
}

function testConfigPackageWrapper(): void {
  const configPath = path.join(os.tmpdir(), `shape-box-${process.pid}.json`);
  try {
    for (const module of ["./src/plugins/shape-box", "./plugins/shape-box"]) {
      const registry = new ExtensionRegistry();
      const errors: string[] = [];
      const loader = new ConfigPluginLoader(registry, process.cwd(), (line) => errors.push(line));
      fs.writeFileSync(
        configPath,
        JSON.stringify({ plugins: [{ module }] }),
        "utf8"
      );
      loader.loadFromFile(configPath);
      assert.deepStrictEqual(errors, [], `config load failed for ${module}`);
      assert.deepStrictEqual(registry.snapshot(), {
        shapes: ["box"],
        commands: [],
        decorators: ["box-type-label"],
        attributes: ["box-attributes"],
      });
    }
  } finally {
    if (fs.existsSync(configPath)) fs.unlinkSync(configPath);
  }
}

run();
