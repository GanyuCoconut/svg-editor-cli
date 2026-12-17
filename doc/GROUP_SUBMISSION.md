# Lab1 Phase 2 小组汇总说明（提交用）

按老师要求，每组提交一份说明，内容包括组号、成员，以及三部分内容各自的 git 仓库地址。

## 组号

（若老师另有组号编号，请在此补正式组号；以下为成员与分工。）

## 成员

| 姓名 | 学号 | 本阶段主责 |
|---|---|---|
| 郑周锐 | 25213050517 | 第一部分：VSCode SVG 扩展 |
| 蒙亚舟 | 25213050303 | 第二部分：CLI 框架、扩展点清单与 metrics |
| 赵传禹 | 25213050495 | 第二部分：命令插件 stats / dir |
| 王宇喆 | 25213050390 | 第二部分：图形插件 box 与属性处理 |
| 赵鑫源 | 25213050501 | 第二部分：树标签 modified-star 与双装配 |
| 常骏祥 | 25213050106 | 第三部分：dsh 插件 + 汇总收尾 |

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
4. 指标：`docs/metrics/`，由脚本从 git 历史生成；VS Code 行数不混入 CLI 增量。  
5. dsh 插件：https://github.com/GanyuCoconut/dsh-plugin-lab1（联合验收工具 `lab_repo_snapshot` / `lab_acceptance_checklist`）。
