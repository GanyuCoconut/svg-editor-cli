# Metrics 工具与复现说明

本目录的 summary.md、file-inventory.csv、function-complexity.csv 和 metrics.json 由 `scripts/metrics.cjs` 生成。禁止手改数字。统计源码仅从 Git 对象读取，不使用工作区文件替代历史内容。

## 运行

先用 `npm ci` 安装锁文件中的依赖。解析器复用现有 TypeScript，无新增包。工具需要 Node.js 和 Git，统计两个提交无需检出或构建旧版本。

```powershell
npm run metrics -- --from final --to HEAD
```

原有 PowerShell 入口保留，调用相同实现，并传递失败退出码。

```powershell
powershell -File scripts/metrics.ps1 -FromTag final -ToRef HEAD
```

可把输出放到独立目录，便于复核已提交报告。

```powershell
node scripts/metrics.cjs --from final --to <报告内目标提交号> --out E:/SVG-Lab2-Part2/metrics-check
```

最终收尾，在 `p2` 对应提交确定后运行同样命令，将 `--to HEAD` 改为 `--to p2`。仓内报告固定到第六阶段的源码候选提交，后续证据提交仅更新文档及生成结果。发布验收会比较候选提交与 p2 的完整 src 树，确认源码完全相同。标签确定后，在仓外重新生成 final 与 p2 的统计并核对分类汇总及所有源码 blob。这样能够核验准确的标签目标，并避免生成报告引用自身提交号。

## 范围与分类

| 类别 | 路径 | 职责 |
|---|---|---|
| kernel | src 下除装配和插件外的运行源码 | 领域模型、命令、读写、视图、扩展接口和注册事务 |
| assembly | src/host/** 与 src/cli/Repl.ts | 默认和代码装配、配置加载、REPL 入口 |
| plugin | src/plugins/** | 内置图形和可选扩展实现 |

输入为两个提交中 src 下受 Git 跟踪的 ts、tsx、js、jsx、mjs、cjs 普通文件。排除 .d.ts、测试目录与 test/spec 文件、node_modules、dist、build、coverage。不计测试、脚本、文档、JSON 清单及构建产物。当前装配示例和插件 stub 在 src 中，按真实内容计入，不代表对应业务已完成。两个版本使用同一分类规则。职责列依据路径及顶层类、接口、函数声明生成。

VS Code 扩展另有独立仓库 svg-vscode-extension；本仓亦在 `vscode-extension/` 收录同源码以满足「同一远程仓交付」。指标脚本仍只统计 `src/` 下 CLI 运行代码，不把 `vscode-extension/` 混入 CLI 增量，也不估计其行数。

## 行数与复杂度

物理行包括注释和空行。空文件为零行，末尾换行不增加额外空行，CRLF 和 CR 统一计作换行。nonblank 是移除纯空白行后的数量，仍包含注释，未将它称作逻辑代码行。

使用 TypeScript AST 统计带实现的函数、方法、构造器和访问器，每项基础值为 1。每个文件另设 `<module>` 基础值为 1，接收顶层及类字段初始化的分支。遇到以下节点各加 1。

- if、for、for-in、for-of、while、do-while。
- catch、非 default 的 switch case。
- 三元条件表达式、逻辑 &&、|| 和空值合并 ??。

嵌套函数从父函数中分离，匿名函数以源码行列定位。接口和重载声明中没有函数体的签名不计函数。注释、字符串、类型表达式及正则文本中的关键词不增加分支。可选链、else、default、finally 不另加分。解析失败时终止，不发布不完整结果。

这是声明口径的静态复杂度近似。文件和类别值为各函数及模块值之和，用于比较代码规模与分布。这个和不等于整个系统的独立路径数，也没有衡量插件化的设计质量。源码移动、提取函数、增加模块基础值均可能影响增量，应结合逐文件及逐函数数据阅读。

## 生成文件

| 文件 | 内容 |
|---|---|
| summary.md | 三类文件数、物理行和复杂度的前后值及差值，统计口径 |
| file-inventory.csv | 所有前后路径的并集、职责、类别、状态、物理行和非空行及复杂度增量 |
| function-complexity.csv | 两个版本的模块与每个函数的名称、源码行号、复杂度 |
| metrics.json | 完整提交号、解析器版本、文件 blob、明细、类别汇总与方法描述 |

版本先通过 `rev-parse --verify` 固定到 commit，枚举 ls-tree 的 NUL 分隔记录，再按 blob ID 读取内容。删除文件的新值为零，新增文件的旧值为零，重命名按路径表现为删除加新增。输出固定排序并不写运行时间，相同提交和工具版本重复运行会得到相同字节。工具版本由包含脚本的 Git 提交标识，解析器版本写入 JSON。

## 验证

```powershell
npm run test:metrics
```

测试覆盖行末处理、分类、各决策节点、嵌套函数、顶层分支、无效源码、临时 Git 仓库的增删改、中文和逗号路径、汇总守恒、未提交和暂存改动隔离、相同版本零增量、重复输出一致性、无效引用非零退出。PowerShell 与 Node 入口的输出一致性另在第四阶段验收时逐文件比对。
