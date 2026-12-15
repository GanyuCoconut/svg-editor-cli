const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const { createApp } = require("../src/host/createApp");

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "part5-loader-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const configPath = path.join(root, "plugins.json");

  function writePlugin(dir, source, contributes = {}, main = "index.cjs") {
    const entry = path.join(root, dir, main);
    fs.mkdirSync(path.dirname(entry), { recursive: true });
    fs.writeFileSync(path.join(root, dir, "package.json"), JSON.stringify({ main, contributes }));
    fs.writeFileSync(entry, source);
    return { module: "./" + dir };
  }

  function label(name) {
    return writePlugin(name, `exports.default = {
      name: "${name}",
      activate(ctx) {
        ctx.registerTreeDecorator({ name: this.name, decorate: () => this.name });
      }
    };`, { decorators: [name] });
  }

  function start(options) {
    const logs = [];
    const app = createApp({ ...options, log: line => logs.push(line) });
    return { app, logs };
  }

  function load(config) {
    fs.writeFileSync(configPath, typeof config === "string" ? config : JSON.stringify(config));
    return start({ configPath });
  }

  function loadCode(entries) {
    const codePlugins = entries.map(entry => {
      const dir = path.join(root, entry.module);
      return {
        plugin: require(dir).default,
        contributes: require(path.join(dir, "package.json")).contributes,
        options: entry.options,
      };
    });
    return start({ codePlugins });
  }

  return { writePlugin, label, load, loadCode };
}

test("invalid JSON or entry rejects the entire config before loading any plugin", t => {
  const { label, load } = fixture(t);
  const first = label("first");
  const invalid = [null, {}, { module: " " }, { module: 42 }, { module: "./a", enabled: 1 },
    { module: "./a", options: null }, { module: "./a", options: [] }];
  const configs = ["{", "null", {}, { plugins: {} }, ...invalid.map(bad => ({ plugins: [first, bad] }))];
  for (const config of configs) {
    const { app, logs } = load(config);
    assert.deepEqual(logs, ["error: invalid plugin config"]);
    assert.deepEqual(app.registry.snapshot(), createApp().registry.snapshot());
  }
});

test("relative TS directory, installed package, options, order and disabled entries", t => {
  const { writePlugin, load, loadCode } = fixture(t);
  const local = writePlugin("local", `export default {
    name: "local",
    activate(ctx: any) {
      ctx.registerTreeDecorator({ name: "local", decorate: () => "local" });
    }
  };`, { decorators: ["local"] }, "index.ts");
  const installed = writePlugin("node_modules/@test/nested", `exports.default = {
    name: "nested",
    configure(options) { this.label = options.label; },
    activate(ctx) {
      const label = this.label;
      delete this.label;
      ctx.registerTreeDecorator({ name: "nested", decorate: () => label });
    }
  };`, { decorators: ["nested"] }, "lib/index.cjs");

  const options = { label: "configured" };
  const config = load({ plugins: [
    { module: "./does-not-exist", enabled: false },
    { module: "@test/nested", options },
    local,
  ] });
  const code = loadCode([{ ...installed, options }, local]);
  for (const { app, logs } of [config, code]) {
    assert.deepEqual(logs, []);
    app.commands.dispatch("init");
    assert.equal(app.commands.dispatch("tree"), "svg (800x600) configured local");
  }
});

test("missing module, no default, evaluation and dependency failures are distinct", t => {
  const { writePlugin, label, load } = fixture(t);
  const { app, logs } = load({ plugins: [
    { module: "./missing" },
    writePlugin("named", 'exports.name = "named"; exports.activate = () => {};'),
    writePlugin("eval", 'throw new Error("evaluation failed");'),
    writePlugin("dependency", 'require("./missing-dependency");'),
    label("later"),
  ] });
  assert.deepEqual(logs, [
    "error: plugin not found: ./missing",
    "error: plugin has no default export: ./named",
    "error: plugin failed to activate: ./eval (evaluation failed)",
    "error: plugin failed to activate: ./dependency (Cannot find module './missing-dependency')",
  ]);
  assert.deepEqual(app.registry.snapshot().decorators, ["later"]);
});

const staged = { shapes: ["temp"], commands: ["temp"], decorators: ["temp"], attributes: ["temp"] };
const mismatch = "error: plugin manifest mismatch: bad " +
  "(declared: shapes=[] commands=[] decorators=[] attributes=[], " +
  "registered: shapes=[temp] commands=[temp] decorators=[temp] attributes=[temp])";

for (const [failure, manifest, action, expected] of [
  ["manifest mismatch", {}, "", mismatch],
  ["activation exception", staged, 'throw new Error("boom");', "error: plugin failed to activate: bad (boom)"],
  ["duplicate registration", staged, 'ctx.registerTreeDecorator({name: "first"});',
    "error: duplicate registration: decorators/first"],
]) {
  test(`${failure} rolls back all categories, keeps prior plugins and continues`, t => {
    const { writePlugin, label, load, loadCode } = fixture(t);
    const bad = writePlugin("bad", `exports.default = {
      name: "bad",
      activate(ctx) {
        ctx.registerShape({ typeName: "temp" });
        ctx.registerCommand({ name: "temp" });
        ctx.registerTreeDecorator({ name: "temp" });
        ctx.registerAttributeHandler({ name: "temp" });
        ${action}
      }
    };`, manifest);
    const plugins = [label("first"), bad, label("later")];
    for (const { app, logs } of [load({ plugins }), loadCode(plugins)]) {
      assert.deepEqual(logs, [expected]);
      assert.deepEqual(app.registry.snapshot(), {
        ...createApp().registry.snapshot(), decorators: ["first", "later"],
      });
      app.commands.dispatch("init");
      assert.equal(app.commands.dispatch("tree"), "svg (800x600) first later");
    }
  });
}

test("code and config select the same modules, order, manifests and options before activation", async () => {
  const { profiles } = require("../src/host/assembleCodePlugins");
  for (const [profile, filename] of [
    ["default", "plugins.config.json"], ["star", "plugins.star.json"], ["all", "plugins.all.json"],
  ]) {
    const code = await profiles[profile]();
    const entries = require("../" + filename).plugins.filter(entry => entry.enabled !== false);
    assert.equal(code.length, entries.length);
    entries.forEach(({ module: id, options }, index) => {
      const dir = path.resolve(__dirname, "..", id);
      const { contributes } = require(path.join(dir, "package.json"));
      assert.equal(code[index].plugin, require(dir).default);
      assert.deepEqual(code[index].options, options);
      for (const key of ["commands", "shapes", "attributes", "decorators"]) {
        assert.deepEqual(code[index].contributes[key] ?? [], contributes[key] ?? []);
      }
    });
  }
});
