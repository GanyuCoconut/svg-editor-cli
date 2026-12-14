# Part 3 Handoff · 命令插件 stats 与 dir

把本文完整交给你的 Agent。框架已就绪；你只实现两个**独立插件包**，不要改内核里的内置命令 switch（除非修 bug 并通知 Part 2）。

## 1. 仓库与目录

- 仓库：https://github.com/GanyuCoconut/svg-editor-cli  
- 你的包：  
  - `src/plugins/command-stats/`  
  - `src/plugins/command-dir/`  
- 作业依据：`phase_cli_2-研-1.md` §2  

## 2. 必须使用的接口（已冻结）

文件：`src/plugin/types.ts`

```ts
export interface CommandContribution {
  readonly name: string;
  readonly helpLine: string;
  readonly isEdit: boolean;
  readonly clearsHistory: boolean;
  readonly requiresDocument: boolean;
  build(ctx: EditorContext, args: string[]): ICommand;
}
```

插件默认导出：

```ts
const plugin: SvgPlugin = {
  name: "@svgframe/plugin-command-stats", // 或 command-dir 对应名
  activate(ctx) {
    ctx.registerCommand({ /* ... */ });
  },
};
export default plugin;
```

`package.json` 的 `contributes.commands` 必须与注册的 `name` 集合一致（加载器会校验）。

激活路径：无论代码装配还是配置装配，都走 `activatePlugin`（你不要另写一套注册）。

## 3. stats 要求

输出示例：

```text
svg> stats
rect: 3  circle: 1  text: 2  (total 6, containers 2)
```

规则（作业原文）：

- 从画布子节点深度优先，按当前子节点顺序。  
- 叶子按类型计数，类型顺序按**首次出现**顺序。  
- 普通 `g` 与 `box` 计入 containers，根 SVG 不计入。  
- `box` 内部叶子照常计数；`total` = 所有叶子数。  
- 空文档：`(total 0, containers 0)`。  
- `isEdit: false`，不进 undo。  
- `requiresDocument: true`。  
- `helpLine` 示例：`stats                                 count shapes on canvas`

实现提示：在 `build` 返回的 `ICommand.execute` 里遍历 `ctx.requireDocument().getRoot().getChildren()`，容器用 `isContainer()` / `getChildren()`；可用 `typeName`，若以后 box 的 `typeName` 仍是 `g`，用 `getDataKind()==="box"` 或 `isCompositeShape()` 识别 containers。

## 4. dir 要求

输出示例：

```text
svg> dir
[DIR]  docs
[DIR]  plugins
[FILE] demo.svg
[FILE] package.json
```

规则：

- 列的是 **CLI 进程当前工作目录**（`process.cwd()`），不是 SVG 路径。  
- 无参数；不递归；含隐藏项（`.` 开头）；不含 `.` / `..`。  
- `[DIR]` / `[FILE]` 后两个空格再接名字；目录在前、文件在后；各组名字升序；顺序稳定。  
- 空目录：`(empty directory)`  
- 失败：`error: cannot read directory: <path>`  
- **不需要**文档：`requiresDocument: false`  
- 不改文档、dirty、cwd、undo 历史；不触发 IO 撤销锁定。  

### 适配器（必须）

在插件包内自行定义，例如：

```ts
export interface DirectoryListingPort {
  list(path: string): { name: string; kind: "dir" | "file" | "other" }[];
}
export class NodeFsDirectoryAdapter implements DirectoryListingPort { /* fs.readdirSync + stat */ }
```

- `dir` 命令只依赖 `DirectoryListingPort`。  
- 单测：用测试替身覆盖混合项、空目录、隐藏项、读取失败、稳定排序。  
- 另用临时目录测「命令 + 真实适配器」。  
- 在 `doc/README.md` 或 `doc/adr/` 写清适配器各角色对应关系。

## 5. 启用方式（实现完成后）

配置装配（Part 5 会统一演示；你先保证能单独打开）：

```json
{ "module": "./src/plugins/command-stats", "enabled": true }
{ "module": "./src/plugins/command-dir", "enabled": true }
```

代码装配示例见 `src/host/assembleCodePlugins.example.ts`。

未加载时执行应得到：`error: unknown command: stats`（或 dir）。

## 6. 测试建议目录

- `src/plugins/command-dir/__tests__/` 或仓库级 `tests/plugins/dir/`  
- 可用 Node 自带 `node:test` / `assert`，在 `package.json` 加 `"test:dir": "ts-node ..."`  

## 7. 验收自检

- [ ] 两插件包独立，可分别 enabled  
- [ ] help 仅在加载后出现对应行  
- [ ] stats 计数规则符合作业  
- [ ] dir 适配器 + 替身测试 + 真实 FS 测试  
- [ ] 无文档时可 dir；有文档时 dir 不污染 undo  

## 8. Agent 开工命令

```text
Open svg-editor-cli. Read handoffs/03-command-stats-dir.md and phase_cli_2 §2.
Replace stubs in src/plugins/command-stats and command-dir.
Register via CommandContribution only.
Do not hardcode stats/dir into CommandRegistry switch.
Keep package.json contributes in sync with registrations.
```
