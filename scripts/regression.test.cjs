const { test } = require('node:test');
const assert = require('node:assert/strict');
const { compare, validate } = require('./regression.cjs');
const sample = { status: 0, stdout: Buffer.from('svg> ok\nsvg> '), stderr: Buffer.alloc(0), 'demo.svg': Buffer.from('<svg/>') };
for (const key of ['stdout', 'stderr', 'demo.svg']) {
  test(`reject one added byte in ${key}`, () => {
    const changed = Buffer.concat([sample[key], Buffer.from('\n')]);
    assert.throws(() => compare(sample, { ...sample, [key]: changed }), /differs from final/);
  });
}
test('reject unexpected errors even if all CLIs exit successfully', () => {
  const spec = { errors: [], includes: [] };
  validate(sample, spec, 1);
  assert.throws(() => validate({ ...sample, stdout: Buffer.from('svg> error: unexpected\nsvg> ') }, spec, 1), assert.AssertionError);
});
test('help syntax is not a prompt', () => {
  validate({ ...sample, stdout: Buffer.from('svg> read <file.svg> load\nsvg> ') }, { errors: [], includes: [] }, 1);
});
