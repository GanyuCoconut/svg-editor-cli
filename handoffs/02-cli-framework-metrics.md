# Part 2 Handoff · CLI 框架守护 + Metrics + 回归

把本文完整交给你的 Agent。扩展点骨架**已经在仓里**；你负责守住契约、补文档清单、跑通 metrics，并保证「关掉可选插件 = Phase 1」。

## 1. 仓库

- https://github.com/GanyuCoconut/svg-editor-cli  
- 对照 tag：`final`（作业一）  
- 最终全组打 tag：`p2`（收尾时由你或 Part 6 协调）

## 2. 已经替你干好的框架（只读维护，勿擅自改签名）

| 路径 | 职责 |
|---|---|
| `src/plugin/types.ts` | 四个扩展点接口 + `SvgPlugin` |
| `src/plugin/ExtensionRegistry.ts` | 注册表、staging / rollback |
| `src/plugin/activatePlugin.ts` | **唯一**激活+校验 contributes 路径 |
| `src/plugin/PluginContextImpl.ts` | 插件侧 `PluginContext` |
| `src/host/assembleDefaults.ts` | 默认装配：内置六种图形 |
| `src/host/createApp.ts` | 组合根 |
| `src/host/ConfigPluginLoader.ts` | 配置装配加载器（非内核） |
| `src/plugins/builtin-shapes/` | Phase 1 六种图形的 ShapeProvider |
| `src/commands/SetCommand.ts` | 已接 AttributeHandler（冲突则报错） |
| `src/view/TreePrinter.ts` | 已接 TreeDecorator |
| `src/commands/CommandRegistry.ts` | 先查插件命令，再内置命令 |
| `src/io/SvgReader.ts` | 读回时探测 ShapeProvider.fromSvg |
| `plugins.config.json` | 可选插件默认 `enabled: false` |
| `scripts/metrics.ps1` | 行数分类脚本初版 |

## 3. 你的任务清单

### 3.1 回归 Phase 1

用默认启动（不要启用 stub 插件）回放 `phase_cli_1.md` §6 与 §6.1 版本 A。输出应与 `final` 语义一致。

```bash
npm install
npm run cli
# 或把会话写入 doc/transcript/cli-1.txt 后重定向输入
```

### 3.2 扩展点清单文档

在 `doc/README.md`（Phase 2 段）写「扩展点清单」，每一项必须能核到代码：

| 扩展点 | 接口名 | 内核调用位置（文件+函数） | 已有实现 | 禁用可选插件时行为 | 违反契约如何报错 |
|---|---|---|---|---|---|
| ShapeProvider | 见 types.ts | ShapeFactory.create；SvgReader 探测 fromSvg | builtin-shapes | 仅六种内置 | unknown shape type… |
| Command | CommandContribution | CommandRegistry.dispatch | （Part3 起） | help 无额外命令 | unknown command |
| TreeDecorator | TreeDecorator | TreePrinter.applyDecorators | （Part4/5） | tree 无后缀 | duplicate registration… |
| AttributeHandler | AttributeHandler | SetCommand.execute | （Part4） | 走 Phase1 白名单 | conflict / handler 抛错不回落白名单 |

### 3.3 Metrics

```powershell
powershell -File scripts/metrics.ps1 -FromTag final -ToRef HEAD
```

完善 `docs/metrics/`：文件清单与职责、按 **内核 / 装配处 / 插件** 三类拆分。数字必须脚本来，禁止手填。VSCode 行数单独说明「在另一仓库」。

圈复杂度增量：至少给出脚本思路或工具命令（例如对 `final` vs `HEAD` 抽样），写进 metrics 文档。

### 3.4 过程节点「框架可扩展」

确认：

- 内核不再按名字枚举图形类型（已走 ShapeProvider）。  
- 可选插件全关时行为与 Phase 1 一致。  
- 不把 Part 3/4/5 的业务硬编码进 `CommandRegistry` switch。

## 4. 不要做的事

- 不要实现 `stats` / `dir` / `box` / `modified-star`（那是 3/4/5）。  
- 不要为了方便改掉 `activatePlugin` 的 rollback 语义。  
- 不要在加载器里 `switch (pluginName)` 硬编码具体插件。

## 5. 与他人接口（已冻结，你负责解释）

别人问「命令怎么挂」→ 实现 `CommandContribution`，在插件 `activate` 里 `ctx.registerCommand(...)`，`package.json` 的 `contributes.commands` 与注册名一致。

别人问「set 怎么扩展」→ `AttributeHandler`，见 Part 4。

## 6. 验收自检

- [ ] 默认 `npm run cli` 跑通作业一典型会话  
- [ ] `doc/README.md` 扩展点清单可按文件名函数名核验  
- [ ] `docs/metrics/` 由脚本生成  
- [ ] stub 插件保持 `enabled: false` 时启动无 error  

## 7. Agent 开工命令

```text
Clone or open https://github.com/GanyuCoconut/svg-editor-cli
Read handoffs/02-cli-framework-metrics.md and phase_cli_2-研-1.md §1 and §7
Do NOT change extension point method signatures without group agreement
Complete regression, extension-point inventory in doc/README.md, and metrics script output
Commit in small steps on master (or a branch then PR)
```
