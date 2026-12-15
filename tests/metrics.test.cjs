const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { analyze, classify, report, render, resolveRef } = require('../scripts/metrics.cjs');
test('physical and nonblank lines handle empty files, trailing LF, CRLF and missing EOF newline', () => {
  for (const [text,lines,nonblank] of [['',0,0],['x',1,1],['x\n',1,1],['x\n\n',2,1],['x\r\n\r\n',2,1]]) {
    const actual=analyze('x.ts',text); assert.equal(actual.lines,lines); assert.equal(actual.nonblank,nonblank);
  }
});
test('classification restricts runtime source and preserves three categories', () => {
  for(const f of ['src/plugins/a/index.ts','src/plugins/a/helper.js']) assert.equal(classify(f),'plugin');
  for(const f of ['src/host/createApp.ts','src/cli/Repl.ts']) assert.equal(classify(f),'assembly');
  for(const f of ['src/model/Shape.ts','src/plugin/types.ts','src/cli/LineParser.ts']) assert.equal(classify(f),'kernel');
  for(const f of ['dist/a.js','node_modules/x/a.ts','scripts/x.cjs','tests/a.ts','src/model/x.d.ts','src/a.test.ts','src/tests/a.ts','src/dist/a.js']) assert.equal(classify(f),null);
});
test('AST ignores comments, strings, interface signatures and type-level operators', () => {
  const result=analyze('x.ts','// if && ?\nconst s="for || ??"; interface X { go(): void }\ntype A = X | undefined; type B = A extends X ? true : false;');
  assert.deepEqual(result.functions,[{name:'<module>',line:1,complexity:1}]);
});
test('each supported decision node contributes once', () => {
  const result=analyze('x.ts',`function f(x) {
    if(x) {} for(;;) {break;} for(const y in x) {} for(const y of x) {}
    while(x) {break;} do {} while(x);
    try {} catch(e) {} finally {}
    switch(x) {case 1: break; case 2: break; default: break;}
    return x && x || (x ?? (x ? 1 : 2));
  }`);
  assert.equal(result.functions.find(f=>f.name==='f').complexity,14);
  assert.equal(result.complexity,15);
});
test('nested functions and methods have independent base and decision counts', () => {
  const result=analyze('x.ts',`function outer(){ if(true){} return () => { if(false){} }; }
    class C { constructor(){ if(true){} } get value(){ return true ? 1:2; } method(){ return 1; } }`);
  assert.deepEqual(result.functions.map(f=>f.complexity),[1,2,2,2,2,1]);
});
test('module branches and class-field initializers remain in module bucket', () => {
  const result=analyze('x.ts','if(true){} class C { x = true ? 1 : 2; }');
  assert.equal(result.functions[0].complexity,3);
});
test('syntax errors fail instead of publishing partial complexity', () => {
  assert.throws(()=>analyze('bad.ts','function {'),/cannot parse/);
});
test('Git history, removed and added files, totals and rendering are reproducible', t => {
  const repo=fs.mkdtempSync(path.join(os.tmpdir(),'svg-metrics-test-'));
  t.after(()=> {
    assert.ok(path.resolve(repo).startsWith(path.resolve(os.tmpdir())+path.sep));
    fs.rmSync(repo,{recursive:true,force:true});
  });
  const git=(...args)=>execFileSync('git',['-c','user.name=Metrics Test','-c','user.email=metrics@example.invalid',...args],{cwd:repo,encoding:'utf8'}).trim();
  const put=(name,text)=>{fs.mkdirSync(path.dirname(path.join(repo,name)),{recursive:true});fs.writeFileSync(path.join(repo,name),text);};
  git('init','--quiet');
  put('src/model/keep.ts','export function a(x) {return x ? 1 : 0;}\n');
  put('src/model/remove.ts','export const old = 1;\n');
  put('tests/ignored.ts','bad syntax {{{');
  git('add','.');git('commit','--quiet','-m','before');const before=git('rev-parse','HEAD');git('tag','final');
  fs.unlinkSync(path.join(repo,'src/model/remove.ts'));
  put('src/model/keep.ts','export function a(x) {if(x){} return x ? 1 : 0;}\n\n');
  put('src/plugins/new/index.ts','export function b() {return 1;}\n');
  put('src/host/app.ts','export const ready = true;\n');
  put('src/plugins/逗号,测试.ts','export const ready = true;\n');
  git('add','.');git('commit','--quiet','-m','after');const after=git('rev-parse','HEAD');
  const actual=report(repo,'final','HEAD');
  assert.equal(actual.from.commit,before);assert.equal(actual.to.commit,after);
  assert.equal(actual.files.find(f=>f.path.endsWith('remove.ts')).status,'deleted');
  assert.equal(actual.files.find(f=>f.path.endsWith('remove.ts')).delta.lines,-1);
  assert.equal(actual.files.find(f=>f.path.endsWith('keep.ts')).delta.complexity,1);
  assert.equal(actual.delta.plugin.files,2);assert.equal(actual.delta.assembly.files,1);
  assert.equal(actual.files.length,5);
  for(const category of ['kernel','assembly','plugin']) {
    for(const key of ['lines','nonblank','complexity']) {
      const sum=actual.files.filter(f=>f.category===category).reduce((n,f)=>n+f.delta[key],0);
      assert.equal(sum,actual.delta[category][key]);
    }
  }
  const generated=render(actual);
  assert.match(generated['file-inventory.csv'],/"src\/plugins\/逗号,测试.ts"/);
  assert.match(generated['function-complexity.csv'],new RegExp(before));
  // Dirty working and staged changes cannot affect historical input.
  put('src/model/keep.ts','function malformed {{{');git('add','.');
  assert.deepEqual(report(repo,'final','HEAD'),actual);
  assert.deepEqual(render(report(repo,'final','HEAD')),generated);
  const equal=report(repo,after,after);
  for(const category of ['kernel','assembly','plugin']) assert.deepEqual(equal.delta[category],{files:0,lines:0,nonblank:0,complexity:0});
  assert.throws(()=>resolveRef(repo,'does-not-exist'));
  assert.throws(()=>resolveRef(repo,'--help'),/invalid revision/);
});
test('invalid revision returns nonzero without creating an output directory', t => {
  const parent=fs.mkdtempSync(path.join(os.tmpdir(),'svg-metrics-invalid-'));
  t.after(()=> {assert.ok(path.resolve(parent).startsWith(path.resolve(os.tmpdir())+path.sep));fs.rmSync(parent,{recursive:true,force:true});});
  const output=path.join(parent,'report');
  const result=spawnSync(process.execPath,[path.join(__dirname,'../scripts/metrics.cjs'),'--from','missing-revision-for-test','--out',output],{encoding:'utf8'});
  assert.notEqual(result.status,0); assert.equal(fs.existsSync(output),false);
});
