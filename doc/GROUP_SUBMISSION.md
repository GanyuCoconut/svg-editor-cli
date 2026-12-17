# Lab1 Phase 2 小组汇总说明（提交用）

按老师要求，每组提交一份说明，内容包括组号、成员，以及三部分内容各自的 git 仓库地址。

## 组号

（交作业前由组长填入正式组号）

## 成员

下表按本阶段主责与 GitHub 贡献对应。交老师前请把「姓名」改成证件姓名，并补学号。

| 姓名（可先用 GitHub 登录名） | 学号 | 本阶段主责 |
|---|---|---|
| smalltdog | （待补） | 第一部分：VSCode SVG 扩展 |
| Mengyzh-2003 | （待补） | 第二部分：CLI 框架、扩展点清单与 metrics |
| leadwolf3 | （待补） | 第二部分：命令插件 stats / dir |
| wuyazuholo | （待补） | 第二部分：图形插件 box 与属性处理 |
| zxy0303 | （待补） | 第二部分：树标签 modified-star 与双装配 |
| GanyuCoconut | （待补） | 第三部分：dsh 插件 + 汇总收尾 |

## 三部分仓库地址

| 部分 | 内容 | git 仓库地址 |
|---|---|---|
| 第一部分 | VSCode 插件实践（`.svg` 旁 `[]` 标记 + 大纲） | https://github.com/GanyuCoconut/svg-vscode-extension |
| 第二部分 | CLI 插件式重构（tag `p2`；仓内同时收录 VSCode 源码目录 `vscode-extension/`） | https://github.com/GanyuCoconut/svg-editor-cli |
| 第三部分 | deepseek harness（dsh）插件 | https://github.com/GanyuCoconut/dsh-plugin-lab1 |

## 交付对齐说明

1. CLI 仓库 tag：`final`（作业一）、`p2`（作业二）。  
2. 为满足作业「同一远程仓库提交 VSCode 扩展及 CLI」的要求，`svg-editor-cli` 在 `vscode-extension/` 收录扩展源码与 A.3 文档；独立 VSCode 仓库用于安装演示。  
3. CLI 文档入口：`doc/README.md`（含扩展点清单、双装配、依赖图、ADR、dir 适配器说明、第一部分 A.3、dsh 链接）。  
4. 指标：`docs/metrics/`，由 `npm run metrics -- --from final --to p2` 生成；VS Code 行数不混入 CLI 增量。  
5. dsh 插件：https://github.com/GanyuCoconut/dsh-plugin-lab1（联合验收工具 `lab_repo_snapshot` / `lab_acceptance_checklist`）。
