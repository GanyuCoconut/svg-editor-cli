# Part 6 Handoff · dsh 插件 + 小组汇总收尾

把本文完整交给你的 Agent。你负责 Phase 2 **第三部分**，并牵头交作业用的汇总说明。

## 1. 仓库

- dsh 插件：https://github.com/GanyuCoconut/dsh-plugin-lab1  
- 本地：`Desktop/工作/dsh-plugin-lab1`  
- 汇总模板（在 CLI 仓）：https://github.com/GanyuCoconut/svg-editor-cli → `doc/GROUP_SUBMISSION.md`  
- 作业依据：`phase_cli_2-研-1.md` 末尾「第三部分：deepseek harness 的插件」  

另两个地址（汇总要用）：

- VSCode：https://github.com/GanyuCoconut/svg-vscode-extension  
- CLI：https://github.com/GanyuCoconut/svg-editor-cli  

## 2. 已经搭好的脚手架

| 文件 | 作用 |
|---|---|
| `package.json` | `dsh.bundle.patch`、`dshx.contributes` |
| `cordis.patch.yml` | 插入插件行；`name` 必须等于包名 `dsh-plugin-lab1` |
| `dsh.plugin.json` | 兼容旧清单 |
| `src/index.ts` | 宿主入口：`name` / `inject` / `apply`，占位工具 `lab1_echo_status` |
| `skills/lab1-plugin-brief/SKILL.md` | 占位技能 |
| `README.md` | 「插件设想」待填空 |

这是 **host-only** 最小骨架（无强制 Web UI）。若你的增强需要侧边栏/页面，再按社区插件补 client。

## 3. 你要做的产品工作

1. 浏览作业里列举的热门 dsh 插件（或 GitHub `dsh-plugin` 主题），结合自己用智能体的痛点，**定一个具体增强点**。  
2. 替换占位工具/技能；更新 `dshx.contributes` 与 `dsh.plugin.json`，保证声明与注册一致。  
3. 在 README 写清：解决什么问题、用户怎么用、如何安装到某个 profile。  
4. 能本地加载验证更好；至少结构符合现行 bundle 约定。  
5. 建议开源保持本仓公开（已是 public）。

注意：dsh 生态迭代快，字段以你验证时的官方/社区文档为准；脚手架按 2026 社区常见写法初始化，若官方有变更，以能安装为准并在 README 记录版本。

## 4. 小组汇总（交作业那份）

编辑 `svg-editor-cli` 的 `doc/GROUP_SUBMISSION.md`（或组里约定的单独提交文件），填：

- 组号  
- 六名成员 + 主责 Part  
- 三个 git 地址（上表）  

收尾检查：

- [ ] Part1 有截图与 A.3  
- [ ] Part2–5 CLI 打上 tag **`p2`**（与 `final` 对照）  
- [ ] 三仓链接可打开  
- [ ] 汇总 README 无占位「（填写）」  

## 5. 不要做的事

- 不要把 dsh 插件塞进 CLI 仓。  
- 不要改 CLI 扩展点「顺便重构」——除非帮 Part 2/5 修装配 bug 且单独 commit 说明。  

## 6. Agent 开工命令

```text
Open https://github.com/GanyuCoconut/dsh-plugin-lab1
Read its README and replace the placeholder tool with a real enhancement idea.
Update contributes lists to match registrations.
Fill README "插件设想".
Then open svg-editor-cli doc/GROUP_SUBMISSION.md and prepare the group submission fields (leave names for humans to fill if unknown).
Remind the team to tag p2 on svg-editor-cli before deadline.
```
