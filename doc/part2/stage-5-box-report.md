# 第五阶段 box 集成验收

## 合并与审查结论

2026-12-15 审查 PR #1（Implement shape-box plugin），头提交 79c173462aea578cb67a655a4254d5fd361e03ae。按用户后续指示保留作者目标 master，GitHub 已合并为 1e408e070f310493def35eb3ee20efa1962df0d1。main 未修改，PR #2 本次未合并。

独立分支 part2/stage5-box 从 part2/framework-guard 建立，纳入 PR #1 和远端 master 合并结果。package.json 的脚本冲突已解决，保留原 Metrics、框架测试及新增 box 测试。独立审查 worktree 也对 PR 原始提交执行 build 与 test:shape-box，均通过。

本次审查覆盖 box 创建、属性操作、SVG 读回、类型标签、配置加载修复和 MoveCommand 适配。没有发现阻止合并的问题。PR 新增可选 ShapeProvider.formatMoved，既有接口方法签名不变，未实现该可选方法的 provider 保持原输出。MoveCommand 通过 provider 取得输出，没有硬编码 box 分支。此新增钩子来自 Part 4，本阶段未再修改冻结接口或业务实现。

## 真实插件验证

- Part 4 自带 test:shape-box 通过，覆盖默认与自定义填充、移动撤销、属性 undo/redo、复合图形拆组限制、序列化、畸形读回、冲突处理及加载。
- 新增 tests/box-integration.test.cjs，5 项通过。
- 直接从作业一版本 B 提取 12 条命令，代码装配与配置装配逐项输出一致，保存 SVG 字节一致，最终属性与标签正确。
- 子树最后一个派生 ID 冲突时不残留 box 根及前一个子节点，失败后 redo 仍可用。
- 畸形 box 读取失败保留当前文档与撤销历史。
- 禁用 box 时已保存复合结构降级普通 g，无 (box) 标签，未知 box 创建拒绝。
- 两个真实源码配置入口 src/plugins/shape-box 和 plugins/shape-box 分别通过 ts-node CLI 回放版本 B，退出码均为 0，stderr 为空，无 error，stdout 与 SVG 字节一致。

框架复验也全部通过，包括构建、6 项入口测试、31 项契约测试、9 项 Metrics 测试、5 项回归工具测试和 15 次三模式回放。结果见 evidence/stage-5-box-framework/summary.json。该次运行针对合并后的干净源码提交 912af19，后续纳入 master 的合并只改变历史，运行源码相同。

## 命令与证据

```powershell
npm run test:shape-box
npm run test:integration:box
# 全部相关检查，也可单独使用 verify:framework
npm run verify:box
```

证据位于 evidence/stage-5-box-plugin.txt、evidence/stage-5-box-integration.txt 和 evidence/stage-5-box-framework/。测试仅创建独立临时目录，未开启默认配置中的其他 stub 插件。

## 验收边界及已知差异

版本 B 文档中的撤销提示为 box#n2 label restored 加旧标题。真实实现沿用框架 n2 attribute label restored，数据确实恢复。AttributeMutation 当前只有 message 与 undo，没有专用撤销提示，未为追求文案改变冻结契约。因此本次验证数据和两种装配结果一致，未声称与示例全文逐字节一致。

TypeScript 默认构建不复制插件 package.json。直接对 dist/plugins/shape-box 使用配置加载时缺少 contributes 清单，不能作为完整已打包插件验收。集成测试为编译插件建立带真实清单的临时包，再比较代码与配置装配。实际源码 CLI 的两个配置路径另行运行且均通过。后续若交付编译版配置启动，仍须在发布流程提供插件清单并指向正确入口，此项保持待验收。

尚未接入真实 star，因此 box 与 * 同现、标签顺序及所有插件组合仍待验收。发现 Part 5 已有 PR #2，当前状态应为已提交待审查，不能继续记作完全未交付。stats 与 dir 本次未发现已集成成果。最终 p2 和 final 到 p2 的 Metrics 仍待全组联调收尾。
