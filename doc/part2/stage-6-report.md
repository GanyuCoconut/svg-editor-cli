# 第六阶段 CLI 最终验收与交付

本阶段由 Part 2 完成 CLI 仓库收尾，开发分支为 part2/stage6-release，团队交付分支沿用 master，标签为 p2。main 和 final 保持原状。

## 发布候选与干净验证

源码候选提交为 `b24d7366684c774ef8823197a1e1ea40206b087a`，完整 src 树为 `d49f811c2e0b2033caf54e8216a450b423070474`。

使用新的本地克隆独立安装锁定依赖，安装前 git status 为空。Node 为 v24.15.0。npm ci、npm run verify:part2:integration、四份会话回放均以退出码 0 完成。原始输出见 [候选验收证据](evidence/stage-6-candidate/summary.json) 与 [完整集成输出](evidence/stage-6-candidate/integration.txt)。

验收涵盖构建、四扩展点契约、注册事务、Metrics 单测、final 三模式回归、box、星号、适配器替身和真实目录、加载失败回滚、只读历史保持，以及两种装配方式的 stdout、stderr 和 SVG 字节一致性。补齐 cli-box 与 cli-plugins 的预期输出，后续回放会对照固定记录。

## Metrics 与版本对应

[仓内最终源码统计](../../docs/metrics/summary.md) 对照 final 和上述候选提交。统计覆盖全部 CLI 运行源码，按 kernel、assembly、plugin 分类生成，数值来自脚本。VS Code 仓库单独说明，未混入 CLI 增量。

最终证据提交仅更新文档、预期输出和生成报告。标签复核须确认 p2 的 src 树与候选完全相同，并在仓外运行 final 与 p2 的准确标签统计，比较每个文件的源码 blob、三类汇总和增量。仓内报告保留实际输入提交号，避免生成文档引用自身提交号。

```powershell
git diff --exit-code b24d7366684c774ef8823197a1e1ea40206b087a p2 -- src
npm ci
npm run verify:part2:integration
npm run metrics -- --from final --to p2 --out ../p2-metrics-recheck
```

标签目标的最终复验和远端核对另存在工作目录 E:/SVG-Lab2-Part2/stage6-release 中，避免在打标签后继续修改标签内容。p2 一旦发布不移动。

## 架构与成员交付

[架构迭代报告](phase-2-iteration-report.md) 汇总 Phase 1 与 Phase 2 依赖图、扩展点变化、适配器、事务和装配决策。PR #1、#2、#3 的真实插件及 Part 2 框架、回归工具、契约测试和 Metrics 纳入同一交付历史。

第 3—5 人的 CLI 插件已完成本轮集成验收，无待交付依赖。Part 6 可在组号、姓名和学号齐备后填写 [小组汇总](../GROUP_SUBMISSION.md)。这些个人信息目前未知，保留原模板，不编造内容。另两个仓库的截图、安装和运行证据由对应负责人负责，本阶段不宣称全组作业已全部验收。

## 已知限制

- final 已有的 group/undo 成员 ID 丢失问题保留兼容，详见基础回归中的 cli-group-undo。
- 配置装配演示通过 ts-node 入口运行。纯 Node 的编译插件配置需要复制包清单和调整入口，tsc 当前不自动完成。
- 通用新叶子类型的 SVG 序列化扩展仍需单独设计。
- 框架子工具固定标记 framework-only 与 releaseReady false，仅代表该子工具范围。真实插件结果由外层完整集成验证确认。

## 本阶段完成标准

独立发布分支已完成候选干净安装及完整验收，最终源码统计和架构报告已归档。发布操作须在最终目标干净复验通过后，将独立分支与 master 同步到同一提交，创建 p2，并通过 GitHub API 核对分支和标签指向。最终远端结果以本次任务完成汇报与仓外发布记录为准。
