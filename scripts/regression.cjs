const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { execFileSync, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');

const root = join(__dirname, '..');
const baseline = '3022ed3dafbfd416a84e47ddff42804790a8f248';
const config = join(root, 'plugins.config.json');
const locked = 'undo not allowed after io command';
const cycle = 'cannot group a container into its own descendant: ';
const cases = [
  { name: 'cli-1', file: 'demo.svg', xml: 'My Diagram',
    errors: [cycle + 'markers', locked],
    includes: ['saved to demo.svg (5 elements)', 'warning: assigned id rect1 to unnamed <rect>', 'read other.svg (7 elements)'] },
  { name: 'cli-flowchart-a', file: 'flowchart.svg', xml: '处理数据 v2', errors: [],
    includes: ['saved to flowchart.svg (8 elements)', 'g#node2 moved back by (0,-100)'] },
  { name: 'cli-shapes', file: 'shapes.svg', xml: '测试 &amp; &lt;SVG&gt;', errors: [locked, locked],
    includes: ['Commands:', 'read shapes.svg (6 elements)', 'x=44 y=7 w=6 h=8 fill=blue'] },
  { name: 'cli-errors', includes: ['x=1 y=2 width=3 height=4', 'x=11 y=2 w=3 h=4'], errors: [
    "no document. use 'init' or 'read' first", 'cannot write file: (no path)', 'id already exists: r',
    'unknown attribute: nonsense', 'not a container: r', cycle + 'root1',
    'unknown shape type: box (is the plugin loaded?)', 'unknown command: stats', 'unknown command: dir',
    'cannot read file: missing.svg', 'cannot read file: invalid svg', 'id already exists: x',
    'cannot write file: missing/out.svg',
  ] },
  // Track the old index bug separately so a future fix prompts an explicit baseline review.
  { name: 'cli-group-undo', knownIssue: true, includes: ['g#pair ungrouped', '├── rect#a'],
    errors: ['no such shape: a', 'no such shape: a'] },
];

function build(work) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
  assert.equal(git('rev-parse', 'refs/tags/final^{commit}').trim(), baseline, 'unexpected final tag');
  const dir = join(work, 'final');
  fs.mkdirSync(dir);
  git('archive', '--format=tar', '-o', join(work, 'final.tar'), baseline);
  execFileSync('tar', ['-xf', '../final.tar'], { cwd: dir });
  execFileSync(process.execPath, [process.env.npm_execpath, 'ci', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline'],
    { cwd: dir, timeout: 180000, stdio: 'inherit' });
  for (const cwd of [dir, root]) {
    execFileSync(process.execPath, ['node_modules/typescript/bin/tsc'], { cwd, timeout: 90000, stdio: 'inherit' });
  }
  return dir;
}

function validate(result, spec, count) {
  assert.equal(result.status, 0);
  assert.equal(result.stderr.length, 0, result.stderr.toString());
  const text = result.stdout.toString();
  assert.equal(Array.from(text.matchAll(/^svg> /gm)).length, count + 1, 'command/prompt count');
  const errors = [...text.matchAll(/^svg> error: (.*)$/gm)].map(m => m[1]);
  assert.deepEqual(errors, spec.errors);
  for (const match of spec.includes) assert.ok(text.includes(match), `missing ${match}`);
  if (spec.file) assert.ok(result[spec.file].includes(spec.xml), `invalid ${spec.file}`);
}

function compare(expected, actual) {
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort());
  for (const key of Object.keys(expected)) {
    assert.deepEqual(actual[key], expected[key], `${key} differs from final`);
  }
}

function replay(work, mode, dir, input, spec) {
  const folder = join(work, spec.name, mode);
  const cwd = join(folder, 'cwd');
  fs.mkdirSync(cwd, { recursive: true });
  const fixtures = {
    'other.svg': fs.readFileSync(join(root, 'fixtures/other.svg')),
    'invalid.svg': Buffer.from('<html/>'),
    'duplicate.svg': Buffer.from('<svg><g id="x"/><g id="x"/></svg>'),
  };
  for (const [name, bytes] of Object.entries(fixtures)) fs.writeFileSync(join(cwd, name), bytes);
  const args = [join(dir, 'dist/cli/Repl.js')];
  if (mode === 'disabled') args.push('--config', config);
  const { status, stdout, stderr, error } = spawnSync(process.execPath, args, { cwd, input, timeout: 15000 });
  if (error) throw error;
  fs.writeFileSync(join(folder, 'stdout.txt'), stdout);
  fs.writeFileSync(join(folder, 'stderr.txt'), stderr);
  const result = { status, stdout, stderr };
  const names = Object.keys(fixtures);
  if (spec.file) names.push(spec.file);
  assert.deepEqual(fs.readdirSync(cwd).sort(), names.sort(), 'unexpected working directory contents');
  for (const [name, bytes] of Object.entries(fixtures)) assert.deepEqual(fs.readFileSync(join(cwd, name)), bytes);
  if (spec.file) result[spec.file] = fs.readFileSync(join(cwd, spec.file));
  return result;
}

function run(work) {
  const { plugins } = JSON.parse(fs.readFileSync(config, 'utf8'));
  assert.ok(plugins.length && plugins.every(p => p.enabled === false), 'expected all plugins disabled');
  const dir = build(work);
  const modes = { final: dir, default: root, disabled: root };
  const report = { baseline, modes: Object.keys(modes), cases: [] };
  const assignment = fs.readFileSync(join(root, 'phase_cli_1.md'), 'utf8');
  const section = assignment.split('## 6. 典型会话')[1].split('**版本 B')[0].split('### 6.1');
  for (const [i, spec] of cases.entries()) {
    const input = fs.readFileSync(join(root, 'doc/transcript', spec.name + '.txt'), 'utf8').replaceAll('\r\n', '\n');
    const commands = input.trimEnd().split('\n');
    if (i < 2) assert.deepEqual(commands, [...section[i].matchAll(/^svg> (.+)$/gm)].map(m => m[1]));
    let reference;
    for (const [mode, source] of Object.entries(modes)) {
      console.log(`${spec.name} / ${mode}`);
      const result = replay(work, mode, source, input, spec);
      if (reference) compare(reference, result);
      else reference = result;
      validate(result, spec, commands.length);
    }
    const sha256 = {};
    for (const [name, data] of Object.entries(reference)) {
      if (Buffer.isBuffer(data)) sha256[name] = createHash('sha256').update(data).digest('hex');
    }
    report.cases.push({ name: spec.name, commands: commands.length, expectedErrors: spec.errors.length,
      knownIssue: !!spec.knownIssue, identical: true, exitCode: reference.status, sha256 });
  }
  if (process.argv.includes('--report')) {
    fs.writeFileSync(join(root, 'doc/part2/evidence/stage-2-regression.json'), JSON.stringify(report, null, 2) + '\n');
  }
}

if (require.main === module) {
  const work = fs.mkdtempSync(join(tmpdir(), 'svg-regression-'));
  try {
    run(work);
    fs.rmSync(work, { recursive: true, force: true });
    console.log('All modes match final. Known issue: group undo loses member IDs.');
  } catch (error) {
    console.error(`Regression failed. Files retained in ${work}`);
    throw error;
  }
}
module.exports = { compare, validate };
