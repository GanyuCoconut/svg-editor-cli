'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createApp } = require('../dist/host/createApp');
const root = path.resolve(__dirname, '..');
const box = require('../dist/plugins/shape-box').default;
const star = require('../dist/plugins/tree-modified-star').default;
function app() { return createApp({ codePlugins: [{ plugin: box }, { plugin: star }], log: line => assert.fail(line) }); }
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-box-star-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function setup(t) {
  const dir = fixture(t);
  const application = app();
  const run = line => application.commands.dispatch(line);
  run('init');
  run('create g parent');
  run('create box n 1 2 30 40 "title" in parent');
  run('create rect sibling 0 0 1 1');
  const file = path.join(dir, 'saved.svg');
  return { dir, application, run, file };
}
test('box and star labels compose in order, save preserves type and clears stars', t => {
  const { run, file } = setup(t);
  assert.match(run('tree'), /g#n \(box\) \*/);
  run('save "' + file + '"');
  assert.match(run('tree'), /g#n \(box\)$/m);
  assert.doesNotMatch(run('tree'), / \*$/m);
  run('set n label "new title"');
  const dirty = run('tree');
  assert.match(dirty, /^svg \(800x600\) \*/);
  assert.match(dirty, /g#parent \*/);
  assert.match(dirty, /g#n \(box\) \*/);
  assert.match(dirty, /text#n-label .* \*$/m);
  assert.doesNotMatch(dirty, /rect#n-rect .* \*$/m);
  assert.doesNotMatch(dirty, /rect#sibling .* \*$/m);
  run('undo');
  assert.doesNotMatch(run('tree'), / \*$/m);
  run('redo');
  assert.equal(run('tree'), dirty);
  run('save');
  assert.doesNotMatch(run('tree'), / \*$/m);
  assert.match(run('tree'), /g#n \(box\)$/m);
});
test('box fill and move propagate dirty state and undo restores checkpoint', t => {
  const { run, file } = setup(t);
  run('save "' + file + '"');
  const clean = run('tree');
  for (const change of ['set n fill blue', 'move n 4 5']) {
    run(change);
    assert.match(run('tree'), /g#n \(box\) \*/);
    assert.match(run('tree'), /rect#n-rect .* \*$/m);
    run('undo');
    assert.equal(run('tree'), clean);
  }
});
test('failed box read/save preserves dirty snapshot and undo history', t => {
  const { run, dir, file } = setup(t);
  run('save "' + file + '"');
  const clean = run('tree');
  run('set n fill blue');
  const dirty = run('tree');
  const malformed = path.join(dir, 'bad.svg');
  fs.writeFileSync(malformed, '<svg><g id="bad" data-kind="box"><rect id="bad-rect"/></g></svg>');
  assert.throws(() => run('read "' + malformed + '"'), /malformed box/);
  assert.throws(() => run('save "' + path.join(dir, 'missing', 'bad.svg') + '"'), /cannot write/);
  assert.equal(run('tree'), dirty);
  run('undo');
  assert.equal(run('tree'), clean);
  run('read "' + file + '"');
  assert.equal(run('tree'), clean);
});
test('box/star sessions have independent saved checkpoints', t => {
  const a = setup(t);
  a.run('save "' + a.file + '"');
  const b = setup(t);
  assert.match(b.run('tree'), /g#n \(box\) \*/);
  assert.doesNotMatch(a.run('tree'), / \*$/m);
  b.run('set n label "other session"');
  assert.doesNotMatch(a.run('tree'), /other session| \*$/m);
});
test('real CLI code/config assembly gives identical box/star output and saved bytes', t => {
  const dir = fixture(t);
  const env = { ...process.env, TS_NODE_PROJECT: path.join(root, 'tsconfig.json') };
  delete env.NODE_TEST_CONTEXT;
  const config = path.join(dir, 'plugins.json');
  const modules = ['shape-box', 'tree-modified-star'];
  fs.writeFileSync(config, JSON.stringify({ plugins: modules.map(name => ({ module: path.join(root, 'src/plugins', name), enabled: true })) }));
  const input = [
    'init', 'create box n 1 2 30 40 "title"', 'tree', 'save combined.svg', 'tree',
    'set n label "new title"', 'set n fill blue', 'tree', 'undo', 'undo', 'tree',
    'redo', 'tree', 'save', 'read combined.svg', 'tree',
  ].join('\n') + '\n';
  const invoke = args => {
    const saved = path.join(dir, 'combined.svg');
    fs.rmSync(saved, { force: true });
    const result = spawnSync(process.execPath, ['-r', path.join(root, 'node_modules/ts-node/register'),
      path.join(root, 'src/cli/Repl.ts'), ...args], { cwd: dir, env, input, encoding: 'utf8', timeout: 60000, windowsHide: true });
    assert.ifError(result.error);
    assert.equal(result.status, 0);
    assert.equal(result.stderr, '');
    assert.doesNotMatch(result.stdout, /error:/);
    assert.match(result.stdout, /g#n \(box\) \*/);
    assert.match(result.stdout, /g#n \(box\)\r?\n/);
    return { status: result.status, stdout: result.stdout, stderr: result.stderr, svg: fs.readFileSync(saved) };
  };
  assert.deepEqual(invoke(['--code', 'box-star']), invoke(['--config', config]));
  // Also verify the committed configuration, whose module paths resolve relative to itself.
  assert.deepEqual(invoke(['--code', 'box-star']), invoke(['--config', path.join(root, 'plugins.box-star.json')]));
});
