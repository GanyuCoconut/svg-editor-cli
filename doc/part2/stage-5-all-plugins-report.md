# 第五阶段全插件集成验收

验收日期为 2026-12-16。独立工作目录为 `E:/SVG-Lab2-Part2/svg-editor-cli`，分支为 `part2/stage5-star`。

## 交付与合并

- Part 4 的 PR #1 提供 box、属性处理和 `(box)` 标签，已合并至 master。
- Part 5 的 PR #2 提供未保存改动星号和代码、配置两种装配，已合并至 master。
- Part 3 的 PR #3 提供 stats、dir 和文件系统适配器。检查时尚未合并，审查和测试后合并至作者的目标分支 master，合并提交为 `c14089106a684b3570b3e7b22ff1fe12dea31d21`。
- 阶段五集成提交为 `5cb08ce614348400964386c02e53d17147da6b06`。保留独立分支原有 box/star 验证、Part 3 测试和统一验证入口。package.json 与 doc/README.md 的冲突已整合。main 保持原状。

## 已执行验证

在集成提交上执行 `npm run verify:part2:integration`，退出码为 0。完整输出见 [验收日志](evidence/stage-5-all-plugins-verification.txt)。

| 范围 | 结果 |
|---|---|
| 框架 | 构建、验证脚本测试、四扩展点契约、Metrics 测试、回归工具测试及 final 基线回归全部通过 |
| box | shape-box 测试通过，真实插件集成测试 5 项通过 |
| Part 5 | 星号及配置加载器 13 项测试通过，基础与星号会话回放通过 |
| box/star | 组合集成测试 5 项通过，覆盖标签顺序、保存点、撤销、失败 IO 和会话隔离 |
| Part 3 | 8 项测试通过，覆盖目录替身、真实临时目录、排序、错误、文档与历史保持、stats 的 DFS 与 box 叶子计数、单独装配和真实 CLI |
| 全插件回放 | cli-1、cli-star、cli-box、cli-plugins 全部通过，代码与配置装配的 stdout、stderr 和生成 SVG 逐字节一致 |
| 可选插件全关 | 默认与全禁用配置继续保持作业一 final 行为 |

框架子报告的 `scope` 为 framework-only，其中 `realPluginAcceptance: pending` 和 `releaseReady: false` 是该子工具固定的范围声明。真实插件验收以本报告和后续插件测试日志为准，最终发布验收仍待第六阶段。

## 阶段 Metrics

运行 `npm run metrics -- --from final --to HEAD --out doc/part2/evidence/stage-5-all-plugins-metrics`。基线为 `3022ed3dafbfd416a84e47ddff42804790a8f248`，目标为集成提交 `5cb08ce614348400964386c02e53d17147da6b06`。

| 分类 | 原行数 | 新行数 | 行数增量 | 原复杂度 | 新复杂度 | 复杂度增量 |
|---|---:|---:|---:|---:|---:|---:|
| kernel | 2203 | 2740 | 537 | 519 | 635 | 116 |
| assembly | 39 | 346 | 307 | 8 | 77 | 69 |
| plugin | 0 | 553 | 553 | 0 | 156 | 156 |
| 合计 | 2242 | 3639 | 1397 | 527 | 868 | 341 |

统计对象仅为 CLI 运行源码，排除测试、脚本、文档和其他仓库。完整口径、逐文件职责与函数复杂度见 [统计摘要](evidence/stage-5-all-plugins-metrics/summary.md) 及 [Metrics 工具说明](../../docs/metrics/README.md)。这是第五阶段固定提交的统计，最终应对确认的 p2 重跑。

## 阶段判断与收尾

第五阶段 CLI 真实插件集成验收已完成，可以进入第六阶段。第 3—5 人的插件已全部可用，无需继续等待他们完成本轮业务开发。

阶段六仍需将 Part 2 独立分支的框架、测试和报告统一整合到团队确认的交付分支，在最终候选提交重新运行验收，生成最终统计，并与第 6 人协调 p2 标签。VS Code 扩展、dsh 插件及小组汇总由各自负责人交付，本报告没有验收其他两个仓库。本次没有创建 p2，也没有改动 main。
