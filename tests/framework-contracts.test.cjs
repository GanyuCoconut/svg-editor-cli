const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../dist/host/createApp');
const { ExtensionRegistry } = require('../dist/plugin/ExtensionRegistry');
const { activatePlugin } = require('../dist/plugin/activatePlugin');
const { Rect } = require('../dist/model/Rect');
const { Group } = require('../dist/model/Group');
const { SvgReader } = require('../dist/io/SvgReader');
const { SvgWriter } = require('../dist/io/SvgWriter');
class TestPlugin {
  name = 'contract-fixture';
  constructor(register) { this.register = register; }
  activate(ctx) { this.register(ctx); }
}
class Provider {
  typeName = 'probe';
  create(p) { return new Rect(p.id, ...p.nums); }
  fromSvg(tag, id, attrs) {
    return tag === 'rect' && attrs['data-kind'] === 'probe' ? new Rect(id, 9, 8, 7, 6) : null;
  }
}
class Decorator {
  constructor(name) { this.name = name; }
  decorate({ shape }) { return shape ? this.name : 'root-' + this.name; }
}
class Handler {
  constructor(name = 'probe-attrs') { this.name = name; }
  handles(doc, id, attr) { return attr === 'probe'; }
  apply(doc, id, attr, value) {
    const shape = doc.getShape(id);
    const old = shape.getAttr('x');
    shape.setAttr('x', value);
    return { message: 'probe applied', undo() { shape.setAttr('x', String(old)); } };
  }
}
class Contribution {
  name = 'probe'; helpLine = 'probe contract fixture'; isEdit = false; clearsHistory = false; requiresDocument = false;
  build(ctx, args) {
    return { name: this.name, isEdit: this.isEdit, clearsHistory: this.clearsHistory,
      execute() { return args.join('|'); }, undo() { return 'probe undone'; } };
  }
}
function app(register) {
  return createApp({ codePlugins: [{ plugin: new TestPlugin(register) }], log(line) { assert.fail(line); } });
}
function prepared(register = () => {}) {
  const a = app(register);
  a.commands.dispatch('init');
  a.commands.dispatch('create rect r 1 2 3 4 red');
  return a;
}
function xml(a) { return new SvgWriter().write(a.ctx.requireDocument()); }
const registrations = [
  ['shapes', 'registerShape', () => new Provider()],
  ['commands', 'registerCommand', () => new Contribution()],
  ['decorators', 'registerTreeDecorator', () => new Decorator('probe')],
  ['attributes', 'registerAttributeHandler', () => new Handler('probe')],
];
for (const [category, method, make] of registrations) {
  test(`${category} duplicate rejects new plugin and preserves committed objects`, () => {
    const registry = new ExtensionRegistry();
    const original = make();
    activatePlugin(registry, new TestPlugin(c => c[method](original)));
    const before = registry.snapshot();
    assert.throws(() => activatePlugin(registry, new TestPlugin(c => {
      c.registerTreeDecorator(new Decorator('temporary'));
      c[method](make());
    })), /duplicate registration/);
    assert.deepEqual(registry.snapshot(), before);
  });
  test(`${category} contributes mismatch rolls back`, () => {
    const registry = new ExtensionRegistry();
    assert.throws(() => activatePlugin(registry, new TestPlugin(c => c[method](make())), {}), /manifest mismatch/);
    assert.deepEqual(registry.snapshot(), { shapes: [], commands: [], decorators: [], attributes: [] });
  });
}
test('throw rolls back all four categories and next plugin can register', () => {
  const registry = new ExtensionRegistry();
  assert.throws(() => activatePlugin(registry, new TestPlugin(c => {
    for (const [, method, make] of registrations) c[method](make());
    assert.equal(c.listRegistrations().shapes[0], 'probe');
    throw new Error('intentional');
  })), /intentional/);
  assert.deepEqual(registry.snapshot(), { shapes: [], commands: [], decorators: [], attributes: [] });
  activatePlugin(registry, new TestPlugin(c => {
    for (const [, method, make] of registrations) c[method](make());
  }), { shapes: ['probe'], commands: ['probe'], decorators: ['probe'], attributes: ['probe'] });
  assert.equal(registry.listShapeProviders().length, 1);
});
test('snapshot arrays are independent and manifests compare unordered name sets', () => {
  const registry = new ExtensionRegistry();
  activatePlugin(registry, new TestPlugin(c => {
    c.registerTreeDecorator(new Decorator('z'));
    c.registerTreeDecorator(new Decorator('a'));
    c.listRegistrations().decorators.length = 0;
  }), { decorators: ['a', 'z'] });
  assert.deepEqual(registry.snapshot().decorators, ['a', 'z']);
});
test('default six providers are class instances and optional points are empty', () => {
  const a = createApp();
  assert.deepEqual(a.registry.snapshot(), {
    shapes: ['circle', 'ellipse', 'g', 'line', 'rect', 'text'], commands: [], decorators: [], attributes: [] });
  for (const p of a.registry.listShapeProviders()) assert.notEqual(Object.getPrototypeOf(p), Object.prototype);
});
test('shape provider creates through factory and undo/redo without kernel names', () => {
  const a = prepared(c => c.registerShape(new Provider()));
  a.commands.dispatch('create probe s 5 6 7 8');
  assert.equal(a.ctx.requireDocument().getShape('s').getAttr('x'), 5);
  a.commands.dispatch('undo');
  assert.equal(a.ctx.requireDocument().hasId('s'), false);
  a.commands.dispatch('redo');
  assert.equal(a.ctx.requireDocument().getShape('s').getAttr('width'), 7);
});
test('fromSvg probes non-g providers and falls back to ordinary g when disabled', () => {
  class CompositeProvider extends Provider {
    fromSvg(tag, id, attrs, children) {
      if (tag !== 'g' || attrs['data-kind'] !== 'probe') return null;
      const group = new Group(id); group.tagged = true;
      children.forEach(c => group.addChild(c)); return group;
    }
  }
  const a = app(c => c.registerShape(new CompositeProvider()));
  const source = '<svg><g id="g" data-kind="probe"><rect id="r" width="3"/></g></svg>';
  const loaded = new SvgReader(a.registry).read(source).document;
  assert.equal(loaded.getShape('g').tagged, true);
  assert.equal(loaded.getShape('r').getParent(), loaded.getShape('g'));
  const plain = new SvgReader(createApp().registry).read(source).document;
  assert.equal(plain.getShape('g').tagged, undefined);
  assert.equal(plain.countElements(), 2);
});
for (const collision of ['internal', 'existing']) {
  test(`composite ${collision} id collision leaves document, index and history intact`, () => {
    class BadProvider extends Provider {
      create(p) {
        const group = new Group(p.id);
        group.addChild(new Rect('fresh', 1, 2, 3, 4));
        group.addChild(new Rect(collision === 'internal' ? 'fresh' : 'r', 1, 2, 3, 4));
        return group;
      }
    }
    const a = prepared(c => c.registerShape(new BadProvider()));
    a.commands.dispatch('move r 2 0'); a.commands.dispatch('undo');
    const before = xml(a);
    assert.throws(() => a.commands.dispatch('create probe new'), /id already exists/);
    assert.equal(xml(a), before);
    assert.equal(a.ctx.requireDocument().countElements(), 1);
    assert.equal(a.ctx.requireDocument().hasId('fresh'), false);
    a.commands.dispatch('redo');
    assert.equal(a.ctx.requireDocument().getShape('r').getAttr('x'), 3);
  });
}
test('command dispatch, arguments and help come from contribution', () => {
  const a = app(c => c.registerCommand(new Contribution()));
  assert.equal(a.commands.dispatch('probe "two words" 中文'), 'two words|中文');
  assert.match(a.commands.dispatch('help'), /probe contract fixture/);
  assert.throws(() => createApp().commands.dispatch('probe'), /unknown command/);
});
test('command requiresDocument prevents build, built command flags control history', () => {
  class Required extends Contribution {
    requiresDocument = true;
    build(ctx, args) { this.built = true; return super.build(ctx, args); }
  }
  const required = new Required();
  const a = app(c => c.registerCommand(required));
  assert.throws(() => a.commands.dispatch('probe'), /no document/);
  assert.equal(required.built, undefined);
  a.commands.dispatch('init');
  required.isEdit = true;
  a.commands.dispatch('probe'); assert.equal(a.commands.dispatch('undo'), 'probe undone');
  required.clearsHistory = true;
  a.commands.dispatch('probe'); assert.equal(a.ctx.history.isLocked(), true);
});
test('failed code plugin preserves defaults and later plugin still activates', () => {
  const logs = [];
  const a = createApp({ log: l => logs.push(l), codePlugins: [
    { plugin: new TestPlugin(c => { c.registerShape(new Provider()); throw Error('broken'); }) },
    { plugin: new TestPlugin(c => c.registerCommand(new Contribution())) },
  ] });
  assert.match(logs[0], /failed to activate.*broken/);
  assert.equal(a.registry.getShape('probe'), undefined);
  assert.equal(a.commands.dispatch('probe ok'), 'ok');
  assert.equal(a.registry.snapshot().shapes.length, 6);
});
test('decorators run in registration order on root and subtree, no empty suffix space', () => {
  class Empty extends Decorator { decorate() { return ''; } }
  const base = prepared().commands.dispatch('tree');
  const a = prepared(c => {
    c.registerTreeDecorator(new Empty('empty'));
    c.registerTreeDecorator(new Decorator('first'));
    c.registerTreeDecorator(new Decorator('second'));
  });
  const lines = a.commands.dispatch('tree').split('\n');
  assert.equal(lines[0], base.split('\n')[0] + ' root-first root-second');
  assert.equal(lines[1], base.split('\n')[1] + ' first second');
  assert.match(a.commands.dispatch('tree r'), /first second$/);
});
test('attribute handler changes multiple children as one undo/redo unit', () => {
  class Multi extends Handler {
    apply(doc, id, attr, value) {
      const a = doc.getShape('r'), b = doc.getShape('s');
      const x = a.getAttr('x'), y = b.getAttr('x');
      a.setAttr('x', value); b.setAttr('x', value);
      return { message: 'both', undo() { a.setAttr('x', String(x)); b.setAttr('x', String(y)); } };
    }
  }
  const a = prepared(c => c.registerAttributeHandler(new Multi()));
  a.commands.dispatch('create rect s 9 2 3 4');
  const before = xml(a);
  assert.equal(a.commands.dispatch('set r probe 77'), 'both');
  const after = xml(a); assert.notEqual(after, before);
  a.commands.dispatch('undo'); assert.equal(xml(a), before);
  a.commands.dispatch('redo'); assert.equal(xml(a), after);
});
test('attribute conflict refuses all handlers and leaves redo available', () => {
  const a = prepared(c => { c.registerAttributeHandler(new Handler('one')); c.registerAttributeHandler(new Handler('two')); });
  a.commands.dispatch('move r 2 0'); a.commands.dispatch('undo');
  const before = xml(a);
  assert.throws(() => a.commands.dispatch('set r probe 77'), /conflict.*one, two/);
  assert.equal(xml(a), before); a.commands.dispatch('redo');
});
test('no handler uses whitelist and rejects unknown attributes', () => {
  const a = prepared();
  a.commands.dispatch('set r x 12');
  assert.equal(a.ctx.requireDocument().getShape('r').getAttr('x'), 12);
  assert.throws(() => a.commands.dispatch('set r probe 12'), /unknown attribute/);
});
test('partial handler failure restores values, structure, index, metadata and object identity', () => {
  class Failing extends Handler {
    handles() { return true; }
    apply(doc, id) {
      const r = doc.getShape(id);
      r.setAttr('x', '999'); r.setAttr('stroke', 'blue');
      r.metadata.list.push('bad'); r.metadata.map.set('bad', 1); r.metadata.set.add('bad');
      doc.removeFromParent(r); doc.unregister(r);
      const extra = new Rect('extra', 1, 2, 3, 4); doc.register(extra); doc.addToContainer(extra);
      doc.setSize(1, 1); doc.setFilePath('bad.svg');
      throw new Error('partial mutation');
    }
  }
  const a = prepared(c => c.registerAttributeHandler(new Failing()));
  const doc = a.ctx.requireDocument(), r = doc.getShape('r');
  r.metadata = { list: ['ok'], map: new Map([['ok', 1]]), set: new Set(['ok']) };
  const metadata = r.metadata;
  a.commands.dispatch('move r 2 0'); a.commands.dispatch('undo');
  const before = xml(a);
  assert.throws(() => a.commands.dispatch('set r x 77'), /partial mutation/);
  assert.equal(a.ctx.requireDocument(), doc); assert.equal(doc.getShape('r'), r);
  assert.equal(r.metadata, metadata);
  assert.deepEqual(metadata, { list: ['ok'], map: new Map([['ok', 1]]), set: new Set(['ok']) });
  assert.equal(r.getAttr('stroke'), undefined);
  assert.equal(xml(a), before); assert.equal(doc.countElements(), 1); assert.equal(doc.getFilePath(), null);
  a.commands.dispatch('redo'); assert.equal(r.getAttr('x'), 3);
  a.commands.dispatch('undo'); assert.equal(xml(a), before);
  a.commands.dispatch('undo'); assert.equal(doc.hasId('r'), false);
});
test('handler failure preserves locked history', () => {
  class Failing extends Handler { apply(doc, id) { doc.getShape(id).setAttr('x', '99'); throw Error('fail'); } }
  const a = prepared(c => c.registerAttributeHandler(new Failing()));
  a.ctx.history.lockAfterIo(); const before = xml(a);
  assert.throws(() => a.commands.dispatch('set r probe 2'), /fail/);
  assert.equal(xml(a), before); assert.equal(a.ctx.history.isLocked(), true);
  assert.throws(() => a.commands.dispatch('undo'), /not allowed/);
});
test('nested activation refuses before replacing the outer rollback buffer', () => {
  const registry = new ExtensionRegistry();
  assert.throws(() => activatePlugin(registry, new TestPlugin(c => {
    c.registerShape(new Provider());
    activatePlugin(registry, new TestPlugin(() => {}));
  })), /already in progress/);
  assert.equal(registry.snapshot().shapes.length, 0);
});
test('contributes list is interpreted as a set', () => {
  const registry = new ExtensionRegistry();
  activatePlugin(registry, new TestPlugin(c => c.registerShape(new Provider())), { shapes: ['probe', 'probe'] });
  assert.deepEqual(registry.snapshot().shapes, ['probe']);
});
test('failed redo preserves redo entry and restores handler changes', () => {
  let fail = false;
  class Sometimes extends Handler {
    apply(doc, id, attr, value) {
      const mutation = super.apply(doc, id, attr, value);
      if (fail) throw Error('redo failure');
      return mutation;
    }
  }
  const a = prepared(c => c.registerAttributeHandler(new Sometimes()));
  a.commands.dispatch('set r probe 77'); a.commands.dispatch('undo');
  const before = xml(a); fail = true;
  assert.throws(() => a.commands.dispatch('redo'), /redo failure/);
  assert.equal(xml(a), before);
  fail = false; a.commands.dispatch('redo');
  assert.equal(a.ctx.requireDocument().getShape('r').getAttr('x'), 77);
});
test('throwing predicate restores model and leaves existing history usable', () => {
  class BadPredicate extends Handler {
    handles(doc, id) { doc.getShape(id).setAttr('x', '88'); throw Error('predicate failure'); }
  }
  const a = prepared(c => c.registerAttributeHandler(new BadPredicate()));
  const before = xml(a);
  assert.throws(() => a.commands.dispatch('set r x 2'), /predicate failure/);
  assert.equal(xml(a), before); a.commands.dispatch('undo');
  assert.equal(a.ctx.requireDocument().countElements(), 0);
});
test('checkpoint restores cyclic symbol fields and Date values', () => {
  const { checkpointDocument } = require('../dist/model/DocumentCheckpoint');
  const a = prepared(), doc = a.ctx.requireDocument(), key = Symbol('metadata');
  const state = { date: new Date(0) }; state.self = state; doc.getShape('r')[key] = state;
  const restore = checkpointDocument(doc);
  state.date.setTime(99); state.extra = true; state.self = null;
  restore(); assert.equal(state.date.getTime(), 0); assert.equal(state.self, state); assert.equal(state.extra, undefined);
});
test('kernel sources do not import concrete plugins or host assembly', () => {
  const fs = require('node:fs'), path = require('node:path');
  const dirs = ['commands', 'factory', 'io', 'model', 'plugin', 'view'];
  for (const dir of dirs) {
    for (const file of fs.readdirSync(path.join(__dirname, '../src', dir)).filter(f => f.endsWith('.ts'))) {
      const source = fs.readFileSync(path.join(__dirname, '../src', dir, file), 'utf8');
      assert.doesNotMatch(source, /from\s+["'][^"']*\/(?:plugins|host)\//, `${dir}/${file}`);
    }
  }
});
test('unsupported native state is rejected before attribute mutation', () => {
  const a = prepared(c => c.registerAttributeHandler(new Handler()));
  a.ctx.requireDocument().getShape('r').resource = new WeakMap();
  const before = xml(a);
  assert.throws(() => a.commands.dispatch('set r probe 77'), /unsupported document state/);
  assert.equal(xml(a), before);
});
