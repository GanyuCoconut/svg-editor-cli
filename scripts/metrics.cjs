const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const ts = require('typescript');
const classes = ['kernel', 'assembly', 'plugin'];
const root = path.resolve(__dirname, '..');
function git(repo, ...args) {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}
function resolveRef(repo, ref) {
  if (!ref || ref.startsWith('-')) throw Error('invalid revision');
  return git(repo, 'rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).trim();
}
function classify(file) {
  if (!/^src\/.*\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(file) || /\.d\.ts$/.test(file) || /(?:^|\/)(?:node_modules|dist|build|coverage|tests?|__tests__)(?:\/|$)/.test(file) || /\.(?:test|spec)\.[^.]+$/.test(file)) return null;
  if (file.startsWith('src/plugins/')) return 'plugin';
  if (file.startsWith('src/host/') || file === 'src/cli/Repl.ts') return 'assembly';
  return 'kernel';
}
function responsibility(file, source) {
  const roles = { commands: '命令分发、执行与历史', factory: '按注册类型创建图形', model: '领域模型与文档状态', io: 'SVG 读写', view: '命令输出格式化', plugin: '扩展接口、注册与激活事务', host: '宿主装配及配置加载', cli: '命令行输入与解析', plugins: '图形或命令等扩展实现' };
  const declarations = source.statements.filter(s => s.name && (ts.isClassDeclaration(s) || ts.isInterfaceDeclaration(s) || ts.isFunctionDeclaration(s))).map(s => s.name.text);
  const plugins = { 'builtin-shapes': '六种内置图形提供者', 'command-stats': 'stats 命令插件（包含现有 stub）', 'command-dir': 'dir 命令插件（包含现有 stub）', 'shape-box': 'box 图形插件（包含现有 stub）', 'tree-modified-star': '未保存树标签插件（包含现有 stub）' };
  return `${(file.startsWith('src/plugins/') ? plugins[file.split('/')[2]] : undefined) ?? roles[file.split('/')[1]] ?? 'CLI 运行源码'}${declarations.length ? ' · ' + declarations.join(', ') : ''}`;
}
function isFunction(node) {
  return (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node) || ts.isConstructorDeclaration(node) || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) && !!node.body;
}
function decision(node) {
  if (ts.isIfStatement(node) || ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node) || ts.isWhileStatement(node) || ts.isDoStatement(node) || ts.isCatchClause(node) || ts.isCaseClause(node) || ts.isConditionalExpression(node)) return 1;
  return ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind) ? 1 : 0;
}
function analyze(file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  if (source.parseDiagnostics.length) throw Error(`cannot parse ${file}: ${ts.flattenDiagnosticMessageText(source.parseDiagnostics[0].messageText, '\n')}`);
  const lines = text ? text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n') : [];
  const functions = [{ name: '<module>', line: 1, complexity: 1 }];
  function walk(node, owner) {
    if (isFunction(node)) {
      const pos = source.getLineAndCharacterOfPosition(node.getStart(source));
      const name = node.name?.getText(source) || (ts.isConstructorDeclaration(node) ? 'constructor' : `<anonymous@${pos.line + 1}:${pos.character + 1}>`);
      owner = { name, line: pos.line + 1, complexity: 1 };
      functions.push(owner);
    }
    owner.complexity += decision(node);
    ts.forEachChild(node, child => walk(child, owner));
  }
  walk(source, functions[0]);
  return { lines: lines.length, nonblank: lines.filter(l => l.trim()).length,
    complexity: functions.reduce((n, f) => n + f.complexity, 0), functions,
    responsibility: responsibility(file, source) };
}
function readVersion(repo, commit) {
  const result = [];
  for (const record of git(repo, 'ls-tree', '-rz', '--full-tree', commit, '--', 'src').split('\0').filter(Boolean)) {
    const [header, file] = record.split('\t');
    const category = classify(file);
    if (!category) continue;
    const [mode, type, blob] = header.split(' ');
    if (type !== 'blob' || !['100644', '100755'].includes(mode)) throw Error(`unsupported source entry ${file}`);
    result.push({ path: file, category, blob, ...analyze(file, git(repo, 'cat-file', 'blob', blob)) });
  }
  return result.sort((a, b) => a.path.localeCompare(b.path, 'en'));
}
function totals(files) {
  return Object.fromEntries(classes.map(category => {
    const items = files.filter(f => f.category === category);
    return [category, { files: items.length, lines: items.reduce((n,f) => n+f.lines, 0), nonblank: items.reduce((n,f) => n+f.nonblank, 0), complexity: items.reduce((n,f) => n+f.complexity, 0) }];
  }));
}
function report(repo, from, to) {
  const fromCommit = resolveRef(repo, from), toCommit = resolveRef(repo, to);
  const before = readVersion(repo, fromCommit), after = readVersion(repo, toCommit);
  const a = new Map(before.map(f => [f.path, f])), b = new Map(after.map(f => [f.path, f]));
  const files = [...new Set([...a.keys(), ...b.keys()])].sort().map(file => {
    const old = a.get(file), current = b.get(file);
    return { path: file, category: (current ?? old).category, responsibility: (current ?? old).responsibility,
      status: !old ? 'added' : !current ? 'deleted' : old.blob === current.blob ? 'unchanged' : 'modified',
      before: old ?? null, after: current ?? null,
      delta: Object.fromEntries(['lines','nonblank','complexity'].map(k => [k, (current?.[k] ?? 0) - (old?.[k] ?? 0)])) };
  });
  const beforeTotals = totals(before), afterTotals = totals(after);
  return { schemaVersion: 1, typescript: ts.version, method: { physicalLines: 'LF/CRLF/CR, include blank and comment lines, no extra EOF line', complexity: 'base 1 per module and function with body, plus if/loops/catch/case/ternary/&&/||/??; nested functions separate' }, scope: 'tracked CLI runtime source under src; excludes declarations, tests, dependencies and build outputs',
    from: { requested: from, commit: fromCommit, totals: beforeTotals }, to: { requested: to, commit: toCommit, totals: afterTotals },
    delta: Object.fromEntries(classes.map(c => [c, Object.fromEntries(['files','lines','nonblank','complexity'].map(k => [k, afterTotals[c][k]-beforeTotals[c][k]]))])), files };
}
function csv(rows) {
  return rows.map(row => row.map(x => '"' + String(x ?? '').replaceAll('"', '""') + '"').join(',')).join('\n') + '\n';
}
function render(data) {
  const inventory = [['path','category','responsibility','status','before_lines','after_lines','delta_lines','before_nonblank','after_nonblank','delta_nonblank','before_complexity','after_complexity','delta_complexity']];
  const functions = [['version','commit','path','function','line','complexity']];
  for (const f of data.files) {
    inventory.push([f.path,f.category,f.responsibility,f.status,...['lines','nonblank','complexity'].flatMap(k => [f.before?.[k] ?? 0,f.after?.[k] ?? 0,f.delta[k]])]);
    for (const [label,version] of [['before',data.from],['after',data.to]]) {
      for (const fn of f[label]?.functions ?? []) functions.push([label,version.commit,f.path,fn.name,fn.line,fn.complexity]);
    }
  }
  const md = ['# CLI Metrics · 自动生成','',`基线为 \`${data.from.requested}\`，提交 \`${data.from.commit}\`。`, `目标为 \`${data.to.requested}\`，提交 \`${data.to.commit}\`。`,'',
    '这是指定提交间的阶段报告。最终提交时使用同一脚本比较 final 与 p2，当前没有创建或声称统计 p2。','',
    '| 分类 | 原文件数 | 新文件数 | 原行数 | 新行数 | 行数增量 | 原复杂度 | 新复杂度 | 复杂度增量 |','|---|---:|---:|---:|---:|---:|---:|---:|---:|'];
  for (const c of classes) {
    const a=data.from.totals[c],b=data.to.totals[c];
    md.push(`| ${c} | ${a.files} | ${b.files} | ${a.lines} | ${b.lines} | ${b.lines-a.lines} | ${a.complexity} | ${b.complexity} | ${b.complexity-a.complexity} |`);
  }
  const sum = (v,k) => classes.reduce((n,c) => n+v.totals[c][k],0);
  md.push(`| 合计 | ${sum(data.from,'files')} | ${sum(data.to,'files')} | ${sum(data.from,'lines')} | ${sum(data.to,'lines')} | ${sum(data.to,'lines')-sum(data.from,'lines')} | ${sum(data.from,'complexity')} | ${sum(data.to,'complexity')} | ${sum(data.to,'complexity')-sum(data.from,'complexity')} |`,'',
    `解析器为 TypeScript ${data.typescript}。物理行包括注释和空行，末尾换行不额外算一行。非空行另见 CSV 和 JSON。`,'',
    '复杂度口径为每个带函数体的函数或方法及每个文件模块各计基础值 1，再加 if、各类循环、catch、非 default 的 case、三元表达式、&&、||、?? 的 AST 节点数。嵌套函数单独计数，接口和无函数体签名不计函数。模块保留顶层表达式及类字段初始化分支。可选链、default、else、finally 不另加分。此口径为可复现的静态近似，文件汇总用于描述代码规模，不能作为单个函数的测试路径数。','',
    '统计仅含 src 下 CLI 运行源码。src/host 和 src/cli/Repl.ts 归 assembly，src/plugins 归 plugin，其余归 kernel。测试、脚本、文档、声明文件、依赖及构建产物排除。插件 stub 和装配示例属于运行源码范围，按实际文件计入，不表示业务已完成。','',
    'VS Code 扩展在 svg-vscode-extension 仓库，未纳入 CLI 增量。此处未获取该仓库行数。','',
    '逐文件职责、增加与删除见 file-inventory.csv，函数及行号见 function-complexity.csv，完整版本、blob 和统计见 metrics.json。按路径对齐，重命名显示为删除加新增。职责依据目录角色及源码顶层声明自动生成，需要结合架构文档阅读。','',
    '输入只来自 Git 提交对象，忽略工作区和暂存区未提交改动。工具方法及重跑命令见 README.md。','');
  return { 'metrics.json': JSON.stringify(data,null,2)+'\n', 'file-inventory.csv': csv(inventory), 'function-complexity.csv': csv(functions), 'summary.md': md.join('\n') };
}
function main(argv) {
  const options = { '--from': 'final', '--to': 'HEAD', '--out': path.join(root,'docs/metrics') };
  for (let i=0;i<argv.length;i+=2) {
    if (!(argv[i] in options) || !argv[i+1] || argv[i+1].startsWith('--')) throw Error('usage: node scripts/metrics.cjs [--from final] [--to HEAD] [--out directory]');
    options[argv[i]]=argv[i+1];
  }
  const data = report(root,options['--from'],options['--to']);
  const out=path.resolve(options['--out']);
  fs.mkdirSync(out,{recursive:true});
  for (const [name,text] of Object.entries(render(data))) fs.writeFileSync(path.join(out,name),text);
  console.log(`Metrics ${data.from.commit} -> ${data.to.commit} written to ${out}`);
}
if(require.main===module) {
  try { main(process.argv.slice(2)); } catch(error) { console.error(error.message); process.exitCode=1; }
}
module.exports={analyze,classify,report,render,resolveRef};
