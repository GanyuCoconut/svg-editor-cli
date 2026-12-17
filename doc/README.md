# SVG CLI · Phase 2 框架设计与核验

作业一架构及重构前依赖图保留于 [Phase 1 架构](phase-1-architecture.md)。当前工作从 `master` 的共享骨架继续开发，兼容基线为 `final`。阶段报告见 [Part 2 清单](part2/development-checklist.md)。

## 扩展点清单

接口均定义在 `src/plugin/types.ts`，注册表为 `src/plugin/ExtensionRegistry.ts`。表中函数名可直接在源码检索。

| 接口及职责 | 注册与内核调用位置 | 当前可核验实现 | 可选插件全关 | 契约违反及错误 |
|---|---|---|---|---|
| `ShapeProvider`，创建一种类型及可选 SVG 探测、创建消息 | `registerShape`，`src/factory/ShapeFactory.ts` 的 `create`，`src/io/SvgReader.ts` 的 `parseOrderedNode`，`src/commands/CreateCommand.ts` 的 `execute` | `src/plugins/builtin-shapes/index.ts` 的 `BuiltinShapeProvider` 类实例，六种内置类型。契约测试中的 `Provider`、`CompositeProvider` | 保留 circle、ellipse、g、line、rect、text；禁用复合插件时 `<g data-kind=...>` 读为普通 g | 未知类型报 `unknown shape type: ... (is the plugin loaded?)`；同类重名报 `duplicate registration: shapes/...`；创建前验证子树全部 ID，冲突报 `id already exists: ...` |
| `CommandContribution`，命令名、help、参数与命令构建 | `registerCommand`，`src/commands/CommandRegistry.ts` 的 `dispatch`，`src/view/HelpPrinter.ts` 的 `print` | 契约测试 `Contribution`，真实实现见 `src/plugins/command-stats` 和 `src/plugins/command-dir` | 默认及全禁用时 help 保持作业一，stats、dir 不注册且执行时为 unknown command | 重名报 `duplicate registration: commands/...`；`requiresDocument` 在 build 前检查；build/execute 抛错传出，不写入历史 |
| `TreeDecorator`，为根行或图形行添加后缀 | `registerTreeDecorator`，`src/view/TreePrinter.ts` 的 `applyDecorators`，由 `print`、`printNode` 调用 | 契约测试 `Decorator`；box 类型标签见 src/plugins/shape-box，未保存标签见 src/plugins/tree-modified-star 的 ModifiedStar | 根行和子树均无额外后缀 | 重名报 `duplicate registration: decorators/...`；decorate 抛错传出，REPL 显示 error；只读契约由插件遵守 |
| `AttributeHandler`，目标及属性匹配、领域修改和整条撤销 | `registerAttributeHandler`，`src/commands/SetCommand.ts` 的 `execute`、`applySet`、`undo`，失败恢复调用 `src/model/DocumentCheckpoint.ts` 的 `checkpointDocument` | 契约测试 `Handler`、`Multi`、`Failing`，真实属性处理见 `src/plugins/shape-box` | 无匹配处理器时使用 Phase 1 白名单，未知属性报 `unknown attribute: ...` | 重名报 `duplicate registration: attributes/...`；多命中报 `attribute handler conflict for ...`；处理器抛错恢复文档并保留历史，无白名单重试 |

测试替身位于 `tests/framework-contracts.test.cjs`，仅在测试进程装配，未加入默认配置。Part 3—5 的真实插件已完成组合验收，结果见 [第五阶段全插件报告](part2/stage-5-all-plugins-report.md)。

### 具体调用约定

- `ShapeProvider.create` 接收 `CreateParams`，返回新建、未注册的 Shape 子树。它不得修改已有文档。子树 ID 须唯一，`formatCreated` 应为只读且不抛错。`fromSvg` 返回 null 表示跳过，返回 Shape 表示认领。探测时普通 g 提供者排在最后，其余按注册顺序，首个认领生效。
- `CommandContribution.build(ctx,args)` 接收分词后的参数，返回 ICommand。dispatch 用返回命令的 `isEdit`、`clearsHistory` 处理历史，contribution 中同名字段须与之保持一致。只读命令不入栈，IO 命令锁定并清空历史。失败命令负责自身原子性。
- `undo`、`redo`、`help`、`tree`、`show` 是 dispatch 保留入口。其余既有命令在插件查找之后分发，因此插件作者应避免复用内置名。目前注册表只拒绝已注册的同类插件名称，未统一保留内置名。
- 装饰器按注册顺序执行，非空结果前加一个空格。根行的 shape 为 null，后续装饰器接收到的 baseLine 已含前序后缀。返回空串不会新增空格。
- 处理器通过 Document.getShape 获取目标，通过公开 Shape 方法或自有领域类修改子部件。handles 必须只读。一个成功 apply 返回一个 AttributeMutation，其 undo 恢复此次所有修改。redo 再调用 apply 取得新撤销对象。

## 注册与默认装配

`createApp` → `assembleDefaults` → `activatePlugin` → `PluginContextImpl` → `ExtensionRegistry`，装配完成后建立 EditorContext 和 CommandRegistry。默认能力只有六种图形的类实例，其余三个扩展点初始为空。

`activatePlugin` 是代码、配置装配共用的激活路径。它开始暂存，执行 activate，按四类名称集合比较 contributes，成功后提交。重复注册、激活抛错或清单不匹配均删除本次全部注册，保留已有对象和顺序。嵌套激活在开始前拒绝，避免覆盖外层回滚缓冲。名称快照是副本。插件不得在 activate 返回后保留上下文用于延迟注册，也不得修改已经注册对象的稳定名称。

两条装配路径均已存在。

```typescript
createApp({ codePlugins: [{ plugin, contributes }] });
createApp({ configPath: "plugins.config.json" });
```

配置格式示例继续使用仓库已有配置。相对 module 以配置所在目录解析，`enabled: false` 跳过，options 由加载器传给插件可选 `configure(options)`。公开 SvgPlugin.activate 的签名不变。

```json
{
  "plugins": [
    { "module": "./src/plugins/command-stats", "enabled": false }
  ]
}
```

运行 TypeScript 插件配置使用 `npm run cli -- --config plugins.config.json`。直接运行编译入口时，启用项须指向可由 Node 加载的构建模块。全禁用配置不会尝试解析这些模块。

Part 5 的 PR #2 已合并到 master。加载器先校验完整配置，再逐项激活，失败项回滚后继续后续项。模块入口解析与模块求值分开处理，避免将内部依赖失败误报为顶层模块缺失。tests/part5-loader.test.cjs 覆盖失败隔离、配置结构和两种装配。Part 2 在第五阶段重新运行相关测试并补充 box 与星号的组合验收。

## 重构后的依赖图

```plantuml
@startuml
package "host / assembly" {
  [createApp]
  [assembleDefaults]
  [ConfigPluginLoader]
}
package "kernel" {
  [ExtensionRegistry]
  [activatePlugin]
  [PluginContextImpl]
  interface ShapeProvider
  interface CommandContribution
  interface TreeDecorator
  interface AttributeHandler
  [CommandRegistry]
  [ShapeFactory]
  [SvgReader]
  [TreePrinter]
  [SetCommand]
  [DocumentCheckpoint]
  [Document / Shape]
}
package "plugins" {
  [builtin-shapes]
  [optional plugins]
}
[createApp] --> [assembleDefaults]
[createApp] --> [ConfigPluginLoader]
[assembleDefaults] --> [builtin-shapes]
[assembleDefaults] --> [activatePlugin]
[ConfigPluginLoader] --> [activatePlugin]
[activatePlugin] --> [PluginContextImpl]
[PluginContextImpl] --> [ExtensionRegistry]
[builtin-shapes] ..> ShapeProvider
[optional plugins] ..> ShapeProvider
[optional plugins] ..> CommandContribution
[optional plugins] ..> TreeDecorator
[optional plugins] ..> AttributeHandler
[CommandRegistry] --> CommandContribution
[ShapeFactory] --> ShapeProvider
[SvgReader] --> ShapeProvider
[TreePrinter] --> TreeDecorator
[SetCommand] --> AttributeHandler
[SetCommand] --> [DocumentCheckpoint]
[DocumentCheckpoint] --> [Document / Shape]
@enduml
```

内核不导入 `src/plugins/` 或 `src/host/`，类型名创建通过注册表。CommandRegistry 的 switch 保留作业一命令解析，text 和 g 保留既有参数语法。新增插件命令及图形无需增加按插件名分支。SVG Writer 继续支持既有 Shape 类及 Group 子类，任意新叶子的序列化扩展不在本阶段保证范围。

## ADR

### ADR-001 · 属性处理器冲突与事务

多个处理器同时命中时拒绝整条命令，错误按注册顺序列出名称。零匹配沿用既有白名单。单匹配成功时把 AttributeMutation 放入一个 SetCommand，undo 一次调用整个 mutation.undo，redo 重新执行并生成新 mutation。

有处理器时，SetCommand 在匹配前为文档建立同步检查点。异常时恢复对象自有属性描述符、数组、Map、Set、Date、循环引用及 Symbol 字段，包含索引、父子关系、画布尺寸、文件路径和模型元数据，保留对象身份。这样已入历史的闭包仍引用原对象。处理器成功后丢弃检查点，正常撤销使用插件返回的 undo。失败 execute 不进入历史；失败 redo 在 execute 成功之前不弹出 redo 栈。

这一实现按文档大小消耗时间和空间。事务覆盖文档可达的普通可恢复模型状态，插件必须避免外部 IO、副作用、函数闭包内隐藏修改、原型修改、非可逆属性描述符操作及 ECMAScript #private 状态。无法恢复的资源应在 apply 前校验，处理器应优先自行保证原子性。Map、Set、Date 以外的原生内部状态在检查点创建时拒绝。当前领域模型使用受支持字段，插件自定义模型仍需相应测试。

### ADR-002 · SVG 认领与降级

按注册顺序探测非 g 提供者，最后探测内置 g。可选复合插件禁用时，普通 g 接管分组并保留已解析孩子。未知叶子节点当前忽略，未新增统一告警。Part 4 负责真实 box 的 data-kind 写入及读取验证。本阶段用标记分组测试替身验证认领顺序及禁用降级。

### ADR-003 · 清单校验与注册回滚

contributes 的四类名称缺省为空，比较集合，顺序及清单中同名重复不影响集合含义。校验在 activate 返回后、commit 前进行，使动态注册结果可核验。暂存期间注册对该激活会话可见，同步失败删除该次注册。重复注册不覆盖旧对象，后续插件可继续激活。暂存只管理注册，不回滚插件私下修改旧对象或外部资源，插件须遵守注册上下文边界。

### ADR-004 · 内置图形和子树 ID

六种内置提供者使用 BuiltinShapeProvider 类实例，构造参数保留原来的创建与解析函数。CreateCommand 在任何 registerTree 之前检查子树内部重复和已有文档 ID 冲突，失败时不写索引，不挂接子树，不清空 redo。测试替身模拟复合子树，Part 4 交付的真实 box 已通过子部件 ID 冲突、读回及撤销联测。

## 核验及分工边界

```powershell
npm ci
npm run test:contracts
npm run test:regression
```

框架测试核验四个扩展点和注册事务，回归比较 final、默认及全禁用配置。测试原始 TAP 证据位于 `doc/part2/evidence/`。完整报告见 [第三阶段](part2/stage-3-report.md)。

Part 3 的 stats、dir 和目录适配器已合并到 master，见 doc/adr/0002-command-stats-dir.md。Part 4 的 box 与 Part 5 的星号和双装配也已交付。Part 2 在独立分支运行全插件回归并维护本地验收证据。CLI 第六阶段收尾记录见 [最终验收报告](part2/stage-6-report.md)，小组信息仍由 Part 6 汇总。

## Metrics

统计工具与口径见 [Metrics 说明](../docs/metrics/README.md)，当前固定提交的结果见 [生成报告](../docs/metrics/summary.md)。使用 `npm run metrics -- --from final --to HEAD` 生成阶段统计，最终以团队确认的 p2 为目标重跑。数值由 Git 历史和 TypeScript AST 自动生成，VS Code 仓库单独列出。

## 集成准备

第五阶段的成员依赖、待验收组合及证据流程见 [集成准备清单](part2/stage-5-preparation.md)。使用 `npm run verify:framework` 统一运行框架检查，真实插件验收状态另行记录。

box 已接入第五阶段独立分支，PR #1 已合并 master。[box 集成验收报告](part2/stage-5-box-report.md) 记录验证范围、证据和待验收项。使用 `npm run verify:box` 复验。

## 已交付插件的组合验收

PR #1 和 PR #2 分别提供 box 与未保存改动星号。宿主 createApp.ts 的 SessionCommands.dispatch 在内置 init、read、save 成功后调用装饰器可选的 onCheckpoint，记录内容快照。该约定没有加入冻结的 TreeDecorator 接口，普通装饰器无需实现。失败的命令保留原快照。

独立集成分支提供 `--code box-star` 和 `--config plugins.box-star.json`。四个插件现已交付，`npm run verify:part2:integration` 已通过框架、各插件测试及全插件代码/配置装配回放。验收结果见 [第五阶段全插件报告](part2/stage-5-all-plugins-report.md)。

## 最终交付复核

[Phase 1 → Phase 2 迭代报告](part2/phase-2-iteration-report.md) 汇总架构变化、设计决策与已知限制。[第六阶段报告](part2/stage-6-report.md) 记录干净检出验证、固定源码版本及标签复核方法。

## 第一部分 A.3：VS Code 扩展说明与演示

作业第 7 节要求本文件同时收录第一部分 A.3。完整源码已放入本仓库 [`vscode-extension/`](../vscode-extension/)（与独立仓库 [svg-vscode-extension](https://github.com/GanyuCoconut/svg-vscode-extension) 同步），以满足「同一远程仓库提交 VSCode 扩展及 CLI」的交付字面要求。独立仓库仍保留，便于单独安装与演示。

### VS Code 与扩展的职责，以及注册 / 调用过程

VS Code 作为宿主，负责资源管理器、大纲视图、文档生命周期和界面渲染。扩展只实现领域逻辑：判断哪些文件需要 `[]` 标记，以及如何从 SVG 文本提取嵌套结构。扩展在 `activate` 里调用 `registerFileDecorationProvider` 与 `registerDocumentSymbolProvider` 完成注册；之后由 VS Code 在渲染文件项或刷新大纲时回调扩展，扩展返回装饰信息或 `DocumentSymbol` 树。这是宿主定义接口、插件实现接口、宿主反向调用的控制反转。

### 文件装饰与 Decorator / Adapter

`FileDecorationProvider` 名称像装饰器模式，但这里并没有「同接口包装对象并转发调用」的结构，而是把「是否为 `.svg`、应显示什么徽章」适配成 VS Code 需要的查询结果，更接近适配器（Adapter）与回调策略。大纲侧同理：轻量解析器输出结构，再适配为 `DocumentSymbolProvider`。

### 与 Phase 1 CLI 代码的复用评估

| Phase 1 模块 | 结论 |
|---|---|
| SVG 读写与领域模型 | 不宜直接复用。CLI 目标是可编辑对象与撤销栈；大纲需要源码偏移，并容忍残缺 XML。 |
| 树形遍历与 `标签#id` 约定 | 思路可复用，输出形态不同（终端字符串 vs DocumentSymbol）。 |
| 指标统计 | VS Code 扩展单独列出，不混入下方 CLI `docs/metrics/`。 |

扩展内保留独立轻量解析器 `vscode-extension/src/svgOutlineParser.ts`，避免把 CLI 领域模型拖进编辑器插件。

### 安装、演示与证据

1. 进入 `vscode-extension/`，执行 `npm install`，用 VS Code / Cursor 打开该目录后按 `F5` 启动扩展开发宿主。  
2. 打开 `vscode-extension/examples/flowchart.svg`：资源管理器旁应见 `[]`；大纲应出现嵌套节点；点击可跳转。  
3. 打开 `examples/incomplete.svg`：大纲可暂时为空，扩展不得崩溃。  
4. 截图证据（已纳入本仓）：

![Explorer 中 .svg 旁的 [] 标记](../docs/vscode/vscode-svg-badge.jpg)

![大纲嵌套与源码定位](../docs/vscode/vscode-svg-outline.jpg)

更细的 A.3 全文、测试说明与过程记录见 [`vscode-extension/doc/README.md`](../vscode-extension/doc/README.md)。

## 第三部分：dsh 插件

deepseek harness 插件仓库：https://github.com/GanyuCoconut/dsh-plugin-lab1  

本插件（dsh-lab-gate）为智能体提供联合验收工具：`lab_repo_snapshot` 查看公开仓标签与 PR；`lab_acceptance_checklist` 按三仓结构检查 `p2`、关键路径与未合并 PR。安装与设想说明见该仓库 README。
