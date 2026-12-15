# 第五阶段 star 与 box 组合验收

## 合并与范围

2026-12-15 审查第五位同学 PR #2，头提交 f3ace852b1150849ebdecb7f451bfda13acae627。按用户授权将草稿转为 ready，随后按作者目标合并到 master，GitHub 合并提交 329655617feae1b642241cd77657761bda56ced1。main 保持不变。

独立分支 part2/stage5-star 延续框架和 box 验收成果，并纳入远端原始提交历史。Git HTTPS 连接多次超时，改用已认证 GitHub API 获取 Git 对象，每个对象经本地 Git SHA 校验后才写入并合并，保留原提交与作者信息。

## 新增工作

- 在装配处增加 box-star profile 和 plugins.box-star.json，只启用已交付的 box 与 star，保持默认装配及冻结接口不变。
- 新增 tests/box-star-integration.test.cjs，共 5 项测试。
- 验证 `(box) *` 顺序，保存后仅星号消失，box 类型标签保留。
- 验证标题和填充变动传播到相关子节点与祖先，未改动兄弟节点无星号，undo 回到保存状态清除星号，redo 恢复。
- 验证 box 畸形读取和保存失败保留原星号与历史，成功读取重建干净快照。
- 验证两个编辑会话的保存快照独立。
- 使用同一工作目录、同一命令输入运行真实 ts-node CLI，比较代码装配、临时配置及仓内配置的退出码、stdout、stderr 和保存 SVG 字节。
- 更新扩展点说明，明确宿主 onCheckpoint 可选约定及加载器现状。

## 复验与证据

可运行 npm run verify:box-star，串联 verify:box、test:part5 与 test:integration:box-star。完整日志保存在 evidence/stage-5-star-verification.txt。Metrics 单独由脚本针对本阶段源码提交生成，位于 evidence/stage-5-star-metrics，不代表最终 p2 数据。

PR #2 自带 13 项测试通过，真实 CLI 默认装配与 final 输出一致，star 的代码装配和配置装配输出一致。既有框架测试包含构建、6 项入口测试、31 项契约测试、9 项 Metrics 测试、5 项回归工具测试和 15 次三模式回放。既有 box 自测及 5 项集成测试继续通过，新增组合测试 5 项通过。

## 仍待全组收尾

stats 和 dir 仍为待集成项，尚未将 all profile 与 cli-plugins 回放列为通过。后续需要 Part 3 的真实命令、文件系统适配器、测试替身及真实目录用例，再进行四插件双装配和最终回归。

本阶段新增验收工具位于独立分支，未自动合入 master。master 已包含同学的 PR #1、PR #2。p2 尚未创建，需要全组 CLI 成果齐备后与第六位同学协调。编译版配置仍需打包插件 package.json 清单，源码 CLI 装配已验证。box 撤销提示与作业示例的既有文案差异沿用 box 报告，未改写同学业务实现。
