# 第二阶段 · 作业一兼容性回归

当前默认启动和显式全禁用配置均与 `final` 一致。五组会话共 108 条命令，每组运行三次。15 次进程均正常退出，stderr 为空。四组覆盖功能与错误处理，一组复现已有缺陷。详见[自动生成的证据](evidence/stage-2-regression.json)。

## 复跑

在仓库根目录使用 Git、tar、Node.js 和 npm。确保本地有 `final` 标签，依赖可从 npm 缓存或网络获取。已在 Windows、Node.js 24.15.0 和 npm 11.12.1 上验证。

```powershell
npm ci
npm run test:regression
```

需要更新证据时运行 `npm run test:regression -- --report`。工具先执行五项自测，检查单字节差异、意外错误和 help 中的伪提示符。随后核对 `final` 的提交 `3022ed3dafbfd416a84e47ddff42804790a8f248`，用 Git 导出该提交并按锁文件安装依赖，分别编译基线和当前工作区。当前版本显式配置使用仓库的 `plugins.config.json`，运行前检查所有条目均为 `enabled: false`。

每次回放用独立工作目录运行编译后的 REPL。命令输入统一为 LF，原始 stdout、stderr 和最终 SVG 文件按字节比较，另查退出码、提示符数量、预期错误序列、关键结果、目录内容和输入文件完整性。失败时进程以非零状态退出，控制台给出临时目录。可对照同一会话下 `final`、`default`、`disabled` 的 stdout.txt、stderr.txt 和 cwd。成功后清理临时目录。另在隔离副本用 `npm run cli` 回放第 6 节，确认两条预期错误、缺失 id 警告及 demo.svg 哈希。

## 可共享的输入

[会话目录](../transcript/)仅含命令。前两份运行时与 `phase_cli_1.md` 对照，排除版本 B。第 5 人可复用相同输入和工作目录布局进行双装配比较。`cli-errors` 的预期错误只适用于可选插件全关的情形。

| 会话 | 条数 | 检查重点 |
|---|---:|---|
| cli-1 | 19 | 第 6 节，分组、移动、历史、保存 demo.svg、读入 fixtures/other.svg 的副本 |
| cli-flowchart-a | 14 | 第 6.1 节 A，嵌套容器、中文、移动撤销、flowchart.svg |
| cli-shapes | 42 | help、canvas、六种图形、缩放、属性、子树、解组、换父、层序、删除、撤销重做、XML 转义和 shapes.svg 读写 |
| cli-errors | 25 | 无文档、重复 id、非法属性和容器、循环、插件不可用、失败读写后的历史 |
| cli-group-undo | 8 | 单独复现分组撤销后的成员查找问题 |

## 与示例及既有缺陷的关系

作业示例的树属性列空格与 `final` 存在差异，例如第 6 节的 `rect#box` 和版本 A 的 `text#start-label`。本次保留 `final` 原始排版，不折叠输出空格。

在三种模式下，`group pair a b` 后执行 `undo`，`tree` 仍可看到成员，`show a` 和 `redo` 都返回 `no such shape: a`。`GroupCommand.undo()` 注销组时递归移除成员索引，恢复父子关系时未恢复索引。证据中用 `knownIssue` 标识，兼容性通过仅表示复现一致。此次未更改运行时代码。后续若团队决定修复，需同步复核这组基线预期。

第三阶段可用测试替身独立核验四个扩展点、注册失败回滚和默认装配。真实插件联调留到第 3—5 人分别交付后进行。
