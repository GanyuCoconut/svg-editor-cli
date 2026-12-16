# 第五阶段集成准备与验收矩阵

本文保留 2026-12-15 集成准备时的历史状态。当前交付进度见 [第五阶段验收](stage-5-all-plugins-report.md) 和 [第六阶段报告](stage-6-report.md)。

## 当时进度

2026-12-15 已补推第四阶段，远端 `part2/framework-guard` 核验为 `d2527f4cae132bf961c7b078416bc8a6aa5c434c`。

本次 fetch 后 `origin/master` 仍为 `dff4b10d4a93c45abc5e33733e42230076953bbd`。公开分支只有 main、master 和 part2/framework-guard。master 与本分支的四个可选插件目录没有差异，activate 仍抛出 not implemented yet。未发现可供接入的真实插件提交，这不能说明成员本地没有进展。

第五阶段已进入集成准备，真实插件验收尚未完成。当前没有合并他人分支、修改冻结接口、实现他人业务或创建 p2。

## 统一框架复验入口

```powershell
npm ci
npm run verify:framework
# 如需指定证据目录，应提供尚不存在的目录，父目录须已存在
npm run verify:framework -- --out doc/part2/evidence/my-integration-run
```

入口顺序执行构建、入口自身测试、31 项契约测试、9 项 Metrics 测试、5 项回归工具测试和 15 次回放。任一步失败立即停止，返回非零退出码。记录 Git 提交、运行开始时的工作区状态、退出码及原始输出。默认输出到系统临时目录，不覆盖已有证据目录。

summary.json 的 passed 只表示框架测试通过。realPluginAcceptance 始终为 pending，releaseReady 始终为 false。本入口没有真实插件业务断言，也不证明所有开启组合通过。真实业务按下面矩阵分别收集证据。

本次运行记录在 evidence/stage-5-preparation/。运行前尚未提交第五阶段代码，summary.json 会如实记录前一个提交和修改状态，不能把它当成干净检出的发布证据。

## 与成员的对接

| 成员 | 交付后对接内容 | 可独立验收的范围 | 当前状态 |
|---|---|---|---|
| Part 3 | stats、dir、文件系统适配器与单元测试 | 命令注册、统计、替身及真实目录、禁用回归 | 待交付 |
| Part 4 | box provider、属性 handler、类型 decorator、ADR | 版本 B 会话、原子性、撤销重做、读回降级 | 待交付 |
| Part 5 | star、dirty ADR、代码与配置装配演示、加载器测试 | 状态机、双装配输出比较、加载失败回滚 | 待交付 |
| Part 6 | 最终仓库、组员信息、发布协调 | 确定最终提交后生成统计并协调 p2 | 待收尾 |

按各成员可用提交逐项接入，无需等三人同时完成。交付记录建议包含分支及提交、测试命令、装配入口、示例输入和已知问题，缺少某项时先检查仓库现有资料，不增加额外审批要求。

当前 plugins/ 与 src/plugins/ 下均存在同名占位实现，并非转发关系。默认 plugins.config.json 指向 src/plugins/，handoff 也以此路径为主。接入时核对成员实际修改目录、配置 module、package.json contributes 与编译后路径，防止改了一份而运行了另一份。此阶段保留现有目录和默认配置。

## 待执行的组合矩阵

| 组合 | 必须验证的行为 | 依赖 | 状态 |
|---|---|---|---|
| 默认启动、全部关闭 | 与 final 三模式逐字节比较、无额外 help/标签、无启动错误 | 无 | 本次框架复验覆盖 |
| 仅 stats | 统计随文档变化、只读命令不污染历史、禁用后命令消失 | Part 3 | 待验收 |
| 仅 dir | 固定目录、文件系统测试替身及真实目录、错误行为 | Part 3 | 待验收 |
| 仅 box | 版本 B、fill/label、undo/redo、子 ID 冲突原子性、composite 限制、SVG 读写 | Part 4 | 待验收 |
| 仅 star | 编辑、保存、读取、undo/redo 下的 dirty 语义与标签 | Part 5 ADR | 待验收 |
| box 与 star | (box) 和 * 同现、顺序符合 ADR、互不导入 | Part 4、5 | 待验收 |
| 四插件全部开启 | stats 识别新增图形、dir 与编辑组合、帮助及历史、保存读回 | Part 3—5 | 待验收 |
| 全部关闭后重放 | 接入真实插件后再次证明 final 兼容 | 真实插件接入后 | 待复验 |
| 两条装配路径 | 对同一输入比较退出码、stdout、stderr 和保存 SVG 字节 | Part 5，逐插件接入 | 待验收 |
| 加载失败隔离 | 缺模块、无默认导出、contributes 不匹配、activate 抛错、重复注册及后续插件可用 | Part 5 | 待验收 |

上表是用例清单，尚未交付的项目不能根据替身测试填写通过。涉及 dir 的输入在两种装配间复用同一路径及固定内容，输出日志放在被遍历目录之外。树输出比较保留空格、换行、标签顺序，不通过删字符掩盖差异。

## 接入与收尾流程

1. fetch 后核对成员交付提交及 diff，在当前独立分支集成可用成果，不直接修改 master。
2. 运行成员测试，并逐项记录上表对应的业务输入、预期和实测结果。
3. 运行 verify:framework，失败则保留日志定位，修复本职责内问题后复跑。
4. 将已验收与待交付项分别记录，阶段提交后 push 并核对远端 SHA。
5. 全部业务与组合通过后，在团队确认的最终提交上重新生成 Metrics，与 Part 6 协调 p2，再从干净检出验证标签。

既有 final 的 group undo 丢失成员 ID 问题仍由基线回归明确记录，当前没有变更该行为。第四阶段 Metrics 是固定提交阶段报告，第五阶段准备没有修改运行源码，不覆盖原报告。最终统计须随真实插件成果重跑。

## 最新进展

Part 4 的 PR #1 已按作者目标合并到 master，box 独立集成验收通过，详见 [box 验收报告](stage-5-box-report.md)。上文待验收矩阵为准备阶段快照，以此更新为准。Part 5 已提交 PR #2，尚待审查与接入。
