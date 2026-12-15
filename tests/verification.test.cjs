'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { verify, steps } = require('../scripts/verify-framework.cjs');
function fixture(t, results = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-verify-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const calls = [];
  const execute = (command, args, options) => {
    calls.push({ command, args, options });
    if (command === 'git') return { status: 0, stdout: args[0] === 'rev-parse' ? 'abc123\n' : ' M package.json\n' };
    return results.shift() || { status: 0, stdout: 'passed\n', stderr: '' };
  };
  return { root: dir, out: path.join(dir, 'evidence'), execute, calls };
}
test('all framework steps retain evidence while plugin and release acceptance remain pending', t => {
  const f = fixture(t);
  const report = verify(f);
  assert.equal(report.passed, true);
  assert.equal(report.realPluginAcceptance, 'pending');
  assert.equal(report.releaseReady, false);
  assert.equal(report.commit, 'abc123');
  assert.match(report.worktreeStatus, /package.json/);
  assert.equal(report.steps.length, steps.length);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.out, 'summary.json'), 'utf8')), report);
  for (const [name] of steps) assert.equal(fs.readFileSync(path.join(f.out, name + '.txt'), 'utf8'), 'passed\n');
  for (const c of f.calls.filter(c => c.command !== 'git')) assert.equal(c.options.shell, false);
});
test('nonzero status stops immediately and retains stdout and stderr', t => {
  const f = fixture(t, [{ status: 2, stdout: 'before\n', stderr: 'failure\n' }]);
  const report = verify(f);
  assert.equal(report.passed, false);
  assert.equal(report.steps.length, 1);
  assert.equal(report.steps[0].exitCode, 2);
  assert.equal(fs.readFileSync(path.join(f.out, 'build.txt'), 'utf8'), 'before\nfailure\n');
});
test('spawn failure is recorded and fails verification', t => {
  const f = fixture(t, [{ status: null, error: new Error('spawn timeout') }]);
  assert.equal(verify(f).passed, false);
  assert.match(fs.readFileSync(path.join(f.out, 'build.txt'), 'utf8'), /spawn timeout/);
});
test('signal termination fails verification', t => {
  const f = fixture(t, [{ status: null, signal: 'SIGTERM' }]);
  assert.equal(verify(f).steps[0].signal, 'SIGTERM');
});
test('existing evidence is never overwritten', t => {
  const f = fixture(t);
  fs.mkdirSync(f.out);
  fs.writeFileSync(path.join(f.out, 'keep.txt'), 'keep');
  assert.throws(() => verify(f), /EEXIST/);
  assert.equal(f.calls.length, 0);
  assert.equal(fs.readFileSync(path.join(f.out, 'keep.txt'), 'utf8'), 'keep');
});
test('Git metadata failure cannot produce a successful report', t => {
  const f = fixture(t);
  f.execute = () => ({ status: 1, stderr: 'git unavailable' });
  assert.throws(() => verify(f), /Cannot record Git/);
  assert.equal(fs.existsSync(path.join(f.out, 'summary.json')), false);
});
