# CLI Phase 1 到 Phase 2 迭代报告

## 范围与交付

本报告汇总 CLI 仓库的 Part 2—5。兼容基线为作业一 final，Phase 2 交付标签为 p2。VS Code 与 dsh 分别位于独立仓库，其安装、截图和小组名单由对应负责人维护。

## 架构对比

### Phase 1

```mermaid
flowchart LR
  CLI[REPL 与 LineParser] --> CM[CommandRegistry 与内置命令]
  CM --> H[History]
  CM --> F[ShapeFactory 按类型创建]
  F --> M[Document 与 Shape / Group]
  CM --> M
  IO[SvgReader / SvgWriter] --> M
  V[TreePrinter / ShowPrinter / HelpPrinter] --> M
```

### Phase 2

```mermaid
flowchart LR
  CLI[REPL] --> HOST[createApp 组合根]
  HOST --> DEFAULT[assembleDefaults]
  HOST --> CODE[assembleCodePlugins]
  HOST --> CONFIG[ConfigPluginLoader]
  DEFAULT --> ACT[activatePlugin 事务与清单核验]
  CODE --> ACT
  CONFIG --> ACT
  ACT --> REG[PluginContextImpl 与 ExtensionRegistry]
  CM[CommandRegistry] --> COMMAND[CommandContribution]
  F[ShapeFactory 与 SvgReader] --> SHAPE[ShapeProvider]
  TREE[TreePrinter] --> DEC[TreeDecorator]
  SET[SetCommand] --> ATTR[AttributeHandler]
  COMMAND --> REG
  SHAPE --> REG
  DEC --> REG
  ATTR --> REG
  PLUGINS[内置图形 / stats / dir / box / modified-star] -. 实现四类契约 .-> REG
  CM --> MODEL[Document / Shape / Group 与 History]
  SET --> MODEL
```

| 变化 | Phase 1 | Phase 2 |
|---|---|---|
| 图形创建与读回 | 类型分派和既有 SVG 解析 | ShapeProvider 注册与探测，内置六种图形也通过提供者装配 |
| 新增命令 | 内置分支 | CommandContribution 注册，stats 与 dir 独立插件化 |
| 树标签 | 固定格式 | TreeDecorator 按注册顺序组合，box 标签在星号之前 |
| 复合属性 | 白名单处理 | AttributeHandler 修改 box 内部属性，支持整条撤销和失败恢复 |
| 插件接入 | 无独立激活事务 | 统一激活、contributes 核对、暂存及失败回滚 |
| 装配 | 固定入口 | 代码与 JSON 配置两种入口，默认关闭全部可选插件 |
| 外部目录 | 无插件访问入口 | dir 依赖 DirectoryListingPort，NodeFsDirectoryAdapter 提供真实 IO，替身可独立测试 |

依赖清单和详细调用位置见 [框架文档](../README.md)，旧依赖图见 [Phase 1 架构](../phase-1-architecture.md)。内核不导入可选插件，新增 stats、dir、box 和星号没有向内置命令 switch 添加业务分支。

## 设计决策与证据

- [框架 ADR](../README.md#adr) 解释属性原子性、读回降级、注册事务和子树 ID 检查。
- [命令 ADR](../adr/0002-command-stats-dir.md) 解释 stats 计数、目录适配器和只读历史语义。
- [Part 5 说明](../part5/README.md) 解释保存点、祖先传播、标签顺序与两种独立接入的 Git 证据。
- [第五阶段验收](stage-5-all-plugins-report.md) 记录 PR #1—#3 和全插件联测。
- [Metrics](../../docs/metrics/summary.md) 按内核、装配、插件分类给出脚本生成的行数和静态复杂度，并附逐文件与逐函数清单。

## 兼容性与已知限制

默认入口和全禁用配置按 stdout、stderr、生成 SVG 字节对照 final。基础回归覆盖 5 份输入的 3 种运行模式，另测全插件两种装配、保存点、加载失败和错误原子性。

final 中已有的 group/undo 成员 ID 丢失问题继续单独记录，回归用例 cli-group-undo 验证现有兼容行为。本次没有修复该既有问题。

纯 Node 的编译后配置插件加载需要将插件包清单放到对应 dist 目录，并将 main 和 module 指向编译入口。当前 tsc 不自动复制清单，已验证的配置演示使用 npm run cli 的 ts-node 入口。SVG Writer 对任意新叶子类型的通用序列化仍不在本次扩展契约范围。

静态复杂度采用 TypeScript AST 的可复现近似，各函数和模块基础值会影响汇总，不能据此直接推断设计质量。VS Code 源码量未混入 CLI 增量。
