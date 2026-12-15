'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const steps = [
  ['build', ['node_modules/typescript/bin/tsc']],
  ['verification-tests', ['--test', 'tests/verification.test.cjs']],
  ['contracts', ['--test', 'tests/framework-contracts.test.cjs']],
  ['metrics', ['--test', 'tests/metrics.test.cjs']],
  ['regression-tests', ['--test', 'scripts/regression.test.cjs']],
  ['regression', ['scripts/regression.cjs']],
];
function verify({ root, out, execute = spawnSync }) {
  // A fresh directory protects previous evidence from accidental replacement.
  fs.mkdirSync(out, { recursive: false });
  const revision = execute('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', windowsHide: true });
  const status = execute('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8', windowsHide: true });
  if (revision.error || revision.status !== 0 || status.error || status.status !== 0) {
    throw new Error('Cannot record Git revision and worktree status');
  }
  const report = {
    scope: 'framework-only', commit: revision.stdout.trim(),
    worktreeStatus: status.stdout, passed: false,
    realPluginAcceptance: 'pending', releaseReady: false, steps: [],
  };
  for (const [name, args] of steps) {
    const result = execute(process.execPath, args, {
      cwd: root, encoding: 'utf8', timeout: 300000, maxBuffer: 32 * 1024 * 1024,
      windowsHide: true, shell: false,
    });
    const passed = !result.error && result.status === 0 && !result.signal;
    fs.writeFileSync(path.join(out, `${name}.txt`),
      (result.stdout || '') + (result.stderr || '') + (result.error ? `\n${result.error.message}\n` : ''), 'utf8');
    report.steps.push({ name, passed, exitCode: result.status, signal: result.signal || null });
    fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(report, null, 2) + '\n');
    if (!passed) return report;
  }
  report.passed = true;
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(report, null, 2) + '\n');
  return report;
}
if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 2 || args[0] !== '--out')) {
      throw new Error('Usage: npm run verify:framework -- [--out <new-directory>]');
    }
    const out = args.length ? path.resolve(args[1]) : path.join(os.tmpdir(), `svg-framework-${process.pid}-${Date.now()}`);
    console.log(`Evidence directory: ${out}`);
    const result = verify({ root: path.resolve(__dirname, '..'), out });
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.passed ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { verify, steps };
