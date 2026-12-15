'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../dist/host/createApp');
const plugin = require('../dist/plugins/shape-box').default;
const { SvgWriter } = require('../dist/io/SvgWriter');
const { SvgReader } = require('../dist/io/SvgReader');
const root = path.resolve(__dirname, '..');
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-box-integration-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function app() { return createApp({ codePlugins: [{ plugin }] }); }
test('assignment version B produces equivalent code/config output and SVG', t => {
  const dir = fixture(t);
  const config = path.join(dir, 'plugins.json');
  // TypeScript compilation omits plugin manifests. Package the compiled entry
  // with the real contributes manifest in an isolated test directory.
  const packaged = path.join(dir, 'box-package');
  fs.mkdirSync(packaged);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src/plugins/shape-box/package.json')));
  manifest.main = 'index.js';
  fs.writeFileSync(path.join(packaged, 'package.json'), JSON.stringify(manifest));
  fs.writeFileSync(path.join(packaged, 'index.js'), 'module.exports = require(' + JSON.stringify(path.join(root, 'dist/plugins/shape-box')) + ');');
  fs.writeFileSync(config, JSON.stringify({ plugins: [{ module: packaged }] }));
  const errors = [];
  const configured = createApp({ configPath: config, log: line => errors.push(line) });
  const assignment = fs.readFileSync(path.join(root, 'phase_cli_1.md'), 'utf8');
  const commands = [...assignment.split('**版本 B')[1].matchAll(/^svg> (.+)$/gm)].map(m => m[1]);
  assert.equal(commands.length, 12);
  const run = application => commands.map(command => application.commands.dispatch(
    command.startsWith('save ') ? 'save ' + path.join(dir, 'flowchart-box.svg') : command));
  const codeApp = app();
  const output = run(codeApp);
  const svg = fs.readFileSync(path.join(dir, 'flowchart-box.svg'));
  assert.deepEqual(run(configured), output);
  assert.deepEqual(fs.readFileSync(path.join(dir, 'flowchart-box.svg')), svg);
  assert.deepEqual(errors, []);
  assert.match(output.join('\n'), /box#n2 moved back by \(0,-100\)/);
  assert.match(output.join('\n'), /g#n2 \(box\)/);
  assert.equal(codeApp.ctx.requireDocument().getShape('n2-label').getAttr('text'), '处理数据');
  assert.equal(codeApp.ctx.requireDocument().getShape('n2-rect').getAttr('fill'), '#f5a623');
  // Frozen AttributeMutation has no custom undo-message field. Record actual framework text.
  assert.ok(output.includes('n2 attribute label restored'));
});
test('last derived child ID collision leaves no partial registration and preserves redo', () => {
  const application = app();
  const dispatch = line => application.commands.dispatch(line);
  dispatch('init');
  dispatch('create text n-label 0 0 "occupied"');
  dispatch('create rect r 1 2 3 4');
  dispatch('undo');
  const doc = application.ctx.requireDocument();
  const before = new SvgWriter().write(doc);
  assert.throws(() => dispatch('create box n 0 0 10 10 "title"'), /id already exists: n-label/);
  assert.equal(new SvgWriter().write(doc), before);
  assert.equal(doc.hasId('n'), false);
  assert.equal(doc.hasId('n-rect'), false);
  dispatch('redo');
  assert.equal(doc.hasId('r'), true);
});
test('malformed read preserves current document and history', t => {
  const dir = fixture(t);
  const application = app();
  application.commands.dispatch('init');
  application.commands.dispatch('create box n 0 0 10 10 "title"');
  const doc = application.ctx.requireDocument();
  const before = new SvgWriter().write(doc);
  const file = path.join(dir, 'invalid.svg');
  fs.writeFileSync(file, '<svg><g id="bad" data-kind="box"><rect id="bad-rect"/></g></svg>');
  assert.throws(() => application.commands.dispatch('read ' + file), /malformed box/);
  assert.equal(application.ctx.requireDocument(), doc);
  assert.equal(new SvgWriter().write(doc), before);
  application.commands.dispatch('undo');
  assert.equal(doc.hasId('n'), false);
});
test('disabled box degrades saved composite into an ordinary group', () => {
  const enabled = app();
  enabled.commands.dispatch('init');
  enabled.commands.dispatch('create box n 0 0 10 10 "title"');
  const disabled = createApp();
  const restored = new SvgReader(disabled.registry).read(new SvgWriter().write(enabled.ctx.requireDocument())).document;
  assert.equal(restored.getShape('n').isCompositeShape(), false);
  assert.equal(restored.countElements(), 3);
  disabled.ctx.document = restored;
  assert.doesNotMatch(disabled.commands.dispatch('tree'), /\(box\)/);
  assert.throws(() => disabled.commands.dispatch('create box x 0 0 10 10 "x"'), /unknown shape type/);
});

test('real ts-node CLI config entry replays version B through both plugin paths', t => {
  const { spawnSync } = require('node:child_process');
  const dir = fixture(t);
  const assignment = fs.readFileSync(path.join(root, 'phase_cli_1.md'), 'utf8');
  const commands = [...assignment.split('**版本 B')[1].matchAll(/^svg> (.+)$/gm)].map(m => m[1]);
  const env = { ...process.env, TS_NODE_PROJECT: path.join(root, 'tsconfig.json') };
  delete env.NODE_TEST_CONTEXT;
  let reference;
  for (const modulePath of ['src/plugins/shape-box', 'plugins/shape-box']) {
    const config = path.join(dir, 'source-plugins.json');
    fs.writeFileSync(config, JSON.stringify({ plugins: [{ module: path.join(root, modulePath) }] }));
    const result = spawnSync(process.execPath, ['-r', path.join(root, 'node_modules/ts-node/register'),
      path.join(root, 'src/cli/Repl.ts'), '--config', config], {
      cwd: dir, env, input: commands.join('\n') + '\n', encoding: 'utf8', timeout: 60000, windowsHide: true,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0);
    assert.equal(result.stderr, '');
    assert.doesNotMatch(result.stdout, /error:/);
    assert.match(result.stdout, /saved to flowchart-box.svg \(8 elements\)/);
    const output = { stdout: result.stdout, svg: fs.readFileSync(path.join(dir, 'flowchart-box.svg'), 'utf8') };
    if (reference) assert.deepEqual(output, reference);
    reference = output;
  }
});
