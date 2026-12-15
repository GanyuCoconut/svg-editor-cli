# Part 2 第一阶段报告

## 范围和结论

2026-12-15 完成目标仓库准备、版本基线、运行环境检查和第二阶段用例规划。
第一阶段通过，可以进入第二阶段的自动化作业一回归开发，无需等待第 3—5 人完成插件。
本阶段没有修改运行源码、接口、默认装配、插件业务或依赖文件。
本报告的冒烟检查只覆盖启动和最小会话，完整作业一兼容性尚待第二阶段证明。

## 工作区与版本

| 项目 | 记录 |
|---|---|
| 工作区 | `E:\SVG-Lab2-Part2` |
| 工作仓库 | `E:\SVG-Lab2-Part2\svg-editor-cli` |
| 远端 | `https://github.com/GanyuCoconut/svg-editor-cli.git` |
| 起始分支 | `master`，包含共用插件框架 |
| 独立工作分支 | `part2/framework-guard` |
| 起始提交 | `dff4b10d4a93c45abc5e33733e42230076953bbd` |
| 作业一标签 | `final` |
| 作业一提交 | `3022ed3dafbfd416a84e47ddff42804790a8f248` |
| 基线副本 | `E:\SVG-Lab2-Part2\baseline-final`，从 Git archive 导出 |
| Node.js | `v24.15.0` |
| npm | `11.12.1` |

检查到远端 `main` 指向作业一提交，因此本次明确从 `master` 建立工作分支。
基线导出目录不具有独立 Git 元数据，比较对象以工作仓库中的 `final` 为准。
当前分支仅用于 Part 2，每阶段完成后提交并推送，不直接推送 `master`，不提前创建 `p2`。
未发现适用于新目录的 `AGENTS.md`。

## 作业依据

- 用户提供的本地作业文档，原路径为 `E:\下载\phase_cli_2-研-1.md`。
- 原样副本位于工作区的 `assignment/phase_cli_2-研-1.md`。
- 仓库根目录的 `phase_cli_2-研-1.md`。
- `phase_cli_1.md` 的第 6 节、第 6.1 节版本 A。
- `handoffs/00-INDEX.md` 与 `handoffs/02-cli-framework-metrics.md`，并参考第 3—6 人的协作约定。

用户原文与副本的 SHA256 均为 `10B7E0EA84C4AFC876D8D9EDCFB9B7637F27B2817BDFC7A5A44A8CF29FC18270`。
仓库作业文档的 SHA256 为 `63167CFF059EF9555EE0C68633809D989F997A207F893ECB5E5C965E2B8FA456`。
将 CRLF 换为 LF 并去除文件末尾空白后，两份作业原文一致。仓库现有文档未被覆盖。

## 已执行检查

| 检查 | 结果 | 说明 |
|---|---|---|
| 当前版本 `npm ci` | 通过 | 使用现有 lockfile，无依赖更新 |
| 当前版本 `npm run build` | 通过 | TypeScript 编译成功 |
| `final` 导出版本 `npm ci` | 通过 | 基线可独立安装 |
| `final` 导出版本 `npm run build` | 通过 | 基线可独立编译 |
| 实际 `npm run cli` | 通过 | help、init、空树显示正常，进程正常退出 |
| 默认与全禁用配置启动 | 通过 | 无 stderr，四个可选插件保持关闭 |
| 六种内置图形 | 通过 | rect、circle、ellipse、line、text、g 注册并可创建 |
| 最小会话对比 | 通过 | final、默认启动、全禁用配置的输出一致，含中文文本 |
| 禁用的可选功能 | 通过 | stats、dir、box 被拒绝，随后仍可执行 tree |
| 完整作业一会话比较 | 未执行 | 属于第二阶段 |
| 真实插件业务与完整契约测试 | 未执行 | 按后续阶段推进 |
| 最终 Metrics | 未执行 | 第四阶段开发工具，最终集成后更新结果 |

证据位于 `evidence/stage-1-readiness.json` 与 `evidence/stage-1-npm-cli.json`。

## 复验方式

在工作仓库执行以下命令，基线目录需先按下文安装并构建。

```powershell
npm ci
npm run build
node scripts/check-part2-readiness.cjs --baseline E:\SVG-Lab2-Part2\baseline-final
```

基线可从指定标签重新导出到一个尚不存在的目录。以下目录名仅作为示例，使用前确认目标未被占用。

```powershell
git archive --format=zip --output=../baseline-final.zip final
Expand-Archive -LiteralPath ../baseline-final.zip -DestinationPath ../baseline-final
Push-Location ../baseline-final
npm ci
npm run build
Pop-Location
```

readiness 脚本校验基线入口与 final 一致。当前基线完整源码来自 git archive。
脚本使用进程隔离、明确超时、stderr 断言和固定输入，系统临时目录用于隔离运行，不写入 SVG 文件。
该脚本不会代替第二阶段对完整源码版本和文件结果的自动回归。

## 初步观察与后续验证

- 现有接口、注册、默认装配已经存在，本阶段仅验证最小路径。
- `CreateCommand` 已有新增子树与文档已有 id 的预检查。不能将 handoff 中的早期风险直接当作现存缺陷，内部重复 id 和失败原子性仍需测试。
- `ShapeFactory` 通过注册表调用 provider。`CommandRegistry` 仍保留既有命令与 text、g 的参数解析分支，后续需按实际职责核验扩展性。
- 内置 provider 目前由工厂函数返回对象字面量，正式作业要求扩展实现采用类或类实例。第三阶段核验是否需要调整，保持公开接口不变。
- 属性处理器部分修改后抛错时的原子性尚未验证，第三阶段使用测试替身验证。
- metrics 初版尚未实际比较 FromTag，也没有复杂度计算，第四阶段补齐。
- 现有 `scripts/smoke.ps1` 含特定机器路径且不做自动结果断言，第二阶段建立可移植的回归入口。

以上观察均不阻止进入第二阶段。未验证的行为没有标记为通过。

## 与成员的依赖

- 第二阶段可立即独立开发，无需真实插件。
- 与第 5 人共用会话输入和回放工具，文档按章节分工，避免重复维护加载器测试。
- 第 3—5 人的插件完成后进入逐项集成验证，业务实现与业务测试仍由对应成员负责。
- 涉及接口签名的变化先协调。通用框架缺陷以独立提交修复，插件接入提交保持清晰边界。
- 最终统计、全插件联调及 `p2` 需要 CLI 成员交付完成，与第 6 人协调收尾。
