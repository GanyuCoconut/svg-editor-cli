# 第四阶段 · 双版本 Metrics

2026 年 12 月 15 日完成。工作分支为 `part2/framework-guard`，原 `E:\SVG cli` 仓库未参与开发。

## 交付范围

- 新增 `scripts/metrics.cjs`，复用已有 TypeScript 依赖，解析 Git 中两个版本的 CLI 运行源码，自动生成分类行数和圈复杂度增量。
- 保留 `scripts/metrics.ps1 -FromTag ... -ToRef ...` 兼容入口，并新增 OutDir 参数。`npm run metrics` 改用跨平台 Node 入口。
- 新增 `tests/metrics.test.cjs`，用临时 Git 仓库验证前后版本、增删改及工作区隔离。
- `docs/metrics/` 生成 summary.md、file-inventory.csv、function-complexity.csv 和 metrics.json，README 说明范围、口径和复现方法。

原脚本仅将 FromTag 写入报告，没有读取基线，且只有目标文件行数。现实现固定两侧 commit，读取 ls-tree 和 blob，并按同一规则分别统计后求差值。未检出或修改历史版本。

## 报告版本

本阶段先提交工具实现 `4e959932e615af6b2ef5f70353cb2eb5619ca338`，再以它为固定目标生成报告。基线仍为 `final` 对应的 `3022ed3dafbfd416a84e47ddff42804790a8f248`。之后的报告提交仅记录文档及证据，没有改动被统计的 src 文件，避免生成时目标漂移。

统计结果及所有数值见 [自动摘要](../../docs/metrics/summary.md)，数字由脚本生成。内核、装配处、插件均给出前后文件数、物理行、非空行和复杂度。逐文件职责由目录角色和源码声明自动生成，不替代详细架构说明。

报告包含 src 下现有插件 stub 和装配示例，不表示各插件业务完成。测试、统计脚本、文档、依赖及构建产物排除。VS Code 仓库单独说明，未获取或估计其行数。

复杂度采用文档定义的 AST 静态近似，含每个模块和有实现函数的基础值，以及分支节点增量。模块及类别汇总用于比较规模和分布，不解释为系统路径数或架构质量评分。

## 实际验证

| 验证 | 结果 | 证据 |
|---|---|---|
| Metrics 单元及 Git 集成 | 9 项通过 | evidence/stage-4-metrics.tap |
| 框架契约 | 31 项通过，含 TypeScript 构建 | evidence/stage-4-contracts.txt |
| 作业一回归 | 工具自测 5 项通过，15 次会话比较通过 | evidence/stage-4-regression.txt |
| Node 与 Windows PowerShell 入口 | 4 个生成文件 SHA256 逐一相同 | evidence/stage-4-entry-equivalence.json |

Metrics 测试包含空文件、行末换行和 CRLF、三类归属与排除项、全部声明的决策节点、注释和字符串忽略、嵌套函数、模块分支、语法错误、文件增删、中文及逗号路径、汇总守恒、脏工作区与暂存区隔离、重复运行一致性、相同版本零增量、无效引用非零退出且不生成输出目录。

## 后续判断

第四阶段已具备独立交付条件。本阶段没有修改 CLI 运行源码、扩展点签名或他人插件。

第五阶段进入真实插件集成，依赖 Part 3 的 stats/dir、Part 4 的 box/属性/类型标签、Part 5 的未保存标签、加载器验证及双装配证据。按每个成员实际交付的提交逐项接入、测试，未交付的项保持待验收。不能用本阶段的 stub 统计或第三阶段的替身测试替代业务验收。

最终收尾需在团队选定最终提交及 p2 后，以同一脚本重新生成 final 到 p2 的报告，再与 Part 6 核对发布证据。本阶段没有创建 p2，也没有把阶段报告称作最终报告。
