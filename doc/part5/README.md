# Part 5 · 未保存标记和两种插件装配方式

在仓库根目录执行 `npm ci`，再执行 `npm run test:part5`。这条命令构建项目，运行星号和加载器测试，再启动真实 CLI，比对基础会话和星号会话。需要 Node.js、npm、Git、tar 及本地 `final` 标签。

## 启动和复现

| 启用范围 | A · 代码装配 | B · 配置装配 |
|---|---|---|
| 仅作业一的内置能力 | `npm run cli -- --code default` | `npm run cli -- --config plugins.config.json` |
| 仅增加星号 | `npm run cli -- --code star` | `npm run cli -- --config plugins.star.json` |
| 按顺序增加 stats、dir、box、星号 | `npm run cli -- --code all` | `npm run cli -- --config plugins.all.json` |

直接运行 `npm run cli` 保持默认行为。根目录的 `plugins.config.json` 保留四项 `enabled: false`，供全禁用回归使用。两个演示配置与它放在同一目录，均可直接传给 `--config`。

选用表中第二行的任一入口，输入以下命令即可观察保存点。示例会在当前目录写入 `card.svg`，自动测试则在临时目录中运行。

```text
init
create g layer
create rect card 10 20 160 60 blue in layer
save card.svg
set card fill red
tree
undo
tree
```

第一次 `tree` 中，矩形、分组和画布均带星号。第二次的填充色恢复为蓝色，三处星号一起消失。

```text
svg (800x600) *
└── g#layer *
    └── rect#card        x=10 y=20 w=160 h=60 fill=red *
```

## ADR · 未保存改动的定义和多个标签的顺序

**判定依据。** 比较当前文档内容和最近一次成功执行内置 `init`、`read` 或 `save` 后的快照。新画布干净，新建节点立即标星。修改后撤销到保存点或手动恢复成相同内容时，星号消失。重做后重新判定。保存失败、读入失败和查询都保留原快照。调整画布大小会使根行发生变化，锁定撤销历史本身没有保存含义。

**祖先传播。** 修改叶子时，沿父链一直标到 SVG 根行，未改变的兄弟节点不带星号。每个节点按 id 比较类型、data-kind、按键排序的公开属性、父节点和有序子节点 id。根行比较尺寸和顶层子节点顺序。删除体现在原父级，移动到另一分组会标记被移动的节点及两侧发生变化的容器。仅调整堆叠顺序时，改变的是容器的子节点顺序。

**标签顺序。** 渲染器按注册顺序拼接非空后缀。两条完整装配路径都先注册 `box-type-label`，再注册 `modified-star`，所以同一行显示为 `g#n2 (box) *`。星号插件只返回 `"*"` 或空串，不解析已有标签，也不导入 box 插件。

**实现取舍。** [组合根](../../src/host/createApp.ts) 在命令成功执行后向已注册且实现可选 `onCheckpoint(doc)` 的树装饰器通知保存点。这样即使保存与下一次编辑之间没有运行 `tree`，基准仍然正确。只有带装饰器的会话使用此包装。原有 `TreeDecorator` 签名、命令、历史、渲染器均保持不变。

[ModifiedStar](../../src/plugins/tree-modified-star/index.ts) 每次激活创建独立实例，快照仅存在实例字段里。比较使用公开领域数据，能发现树行没有打印的属性变化。每次保存点需遍历整棵树，快照空间随文档大小增长。显示时按子树检查，深层嵌套可能多次访问同一后代，换来对 `tree <id>` 的直接支持。磁盘上被其他程序重写的文件只在下一次成功读入后成为新基准。

## 装配与加载约定

A 在 [assembleCodePlugins.ts](../../src/host/assembleCodePlugins.ts) 选择插件及声明。B 使用配置文件，插件包的 `package.json` 提供 `contributes`。以下为单独启用星号的最小配置，文件位于仓库根目录。

```json
{
  "plugins": [
    { "module": "./src/plugins/tree-modified-star", "enabled": true, "options": {} }
  ]
}
```

- `plugins` 为有序数组。每项需要非空字符串 `module`。相对路径以配置文件目录为基准，包名交给 Node 解析。可选的 `enabled` 为布尔值，省略时启用，设为 `false` 时跳过模块解析及执行。
- 可选的 `options` 为对象。提供它且插件实现 `configure(options)` 时，两种方式均在激活前调用该方法。星号没有可配置参数。
- 两条路径均通过 `activateConfiguredPlugin` 调用内核 `activatePlugin`。本次演示的代码装配显式传入清单，配置装配从解析后的入口文件所在目录开始，沿用原加载器最多向上检查六层目录的规则，读取最近的包清单。清单的 `shapes`、`commands`、`decorators`、`attributes` 分别声明注册名，未列出的类别视为空列表。
- [配置加载器](../../src/host/ConfigPluginLoader.ts) 在执行第一个模块前检查整份配置。语法或结构错误时输出 `error: invalid plugin config`，保留默认能力。仅顶层模块解析失败报找不到插件。模块自身求值失败或内部依赖缺失归为加载失败。缺少默认导出、声明与注册不符、激活抛错和同类重名均报告具体错误。失败插件的暂存注册全部撤销，保留此前成功插件，并继续加载下一项。

表中命令通过 ts-node 运行 TypeScript 插件。使用 `npm run build` 后，代码方式也可以运行 `node dist/cli/Repl.js --code star`。若用纯 Node 加载编译后的配置插件，须把每个包的清单放到对应的 `dist/plugins/<目录>/` 下，将其 `main` 改为 `index.js`，并让配置的 `module` 指向该目录。当前 `tsc` 构建不会自动复制这些清单。

## 验证记录

[回放脚本](../../scripts/verify-part5.cjs) 通过 Git 导出 `final`，使用相同的 TypeScript 运行环境。每个会话重用同一临时工作目录，预置 `docs/` 和 [other.svg](../../fixtures/other.svg)，每次回放结束后取出本轮写入的 SVG 并恢复起始状态。`dir` 会话不写文件。日志在内存中采集，原始 stdout、stderr、保存的 SVG 分别逐字节比较，退出码必须为 0。输出包含提示符，输入文件只存命令。预期记录中的 stdout 按换行拆分，保留最后的提示符及尾空格。

| 输入 | 校验 | 当前结果 |
|---|---|---|
| [cli-1.txt](../transcript/cli-1.txt) | Phase 1 §6，关闭全部可选插件，比较 final、A、B | [1,260 字节输出](expected/cli-1.json)及 demo.svg 一致 |
| [cli-star.txt](../transcript/cli-star.txt) | 保存、编辑、撤销、重做、子树、再次保存 | [1,250 字节输出](expected/cli-star.json)及 card.svg 一致 |
| [cli-box.txt](../transcript/cli-box.txt) | Phase 1 §6.1 版本 B，检查 `(box) *`、填充色、撤销后的标题与 SVG 标识 | 四插件代码/配置装配回放通过 |
| [cli-plugins.txt](../transcript/cli-plugins.txt) | 初始化前后列目录、空文档与编辑后计数、撤销后的计数 | 四插件代码/配置装配逐字节一致 |

早期验证基于 `master` 的 `dff4b10`，当时三个同组插件的 `activate` 仍抛出未实现错误。[星号测试](../../tests/part5-star.test.cjs) 用只追加 `(box)` 的测试替身独立验证顺序。[加载器测试](../../tests/part5-loader.test.cjs) 另行核对两种方式选择的真实模块、顺序、清单和选项，并测试四类失败、重复注册、回滚及后续加载。

另在临时目录与 [Part 4 的 PR #1](https://github.com/GanyuCoconut/svg-editor-cli/pull/1)（`79c1734`）做了独立联测。两条路径仅装配 box 和星号，跳过仍为占位实现的 stats、dir。回放 `cli-box.txt` 得到相同的 925 字节 stdout，stderr 为空，保存的 SVG 字节一致。另测新建、保存、修改填充色、撤销，容器行依次显示 `(box) *`、`(box)`、`(box) *`、`(box)`。

第 3、4 人的插件已合入，`npm run verify:part5:all` 已成功回放全部四个会话。插件激活失败、出现意外的命令错误、缺少预期业务输出或字节差异均使检查失败。验收通过后可用 `npm run verify:part5:all -- --record` 将已通过会话的输出和摘要写入 `doc/part5/expected/`，再复核差异。

## Git 差异证据

共享的宿主准备提交为 `ae0dcbf`。从它分出两次独立接入，插件原来已有占位入口，所以 Git 将该文件显示为 M。

| 提交 | 运行代码和配置的差异 |
|---|---|
| A · `760e657` | 实现星号包，仅修改一个顶层装配文件 `src/host/assembleCodePlugins.ts`，另加独立测试 |
| B · `a527477` | 实现同一个星号包，只在根 `plugins.config.json` 启用星号 |

分别导出 A、B 提交，使用 `--code star` 和 `--config plugins.config.json` 回放同一份 `cli-star.txt`，两者 stdout 均为 1,250 字节，card.svg 均为 280 字节，内容逐字节一致。合并后将 B 的配置另存为 `plugins.star.json`，恢复根配置全禁用。新增 npm 脚本仅用于测试和回放，未变更依赖或锁文件。

以下命令在仓库根目录运行，前两次列出文件差异，接着验证受保护目录存在，最后检查两次接入均未改动内核、已有插件、加载器、渲染器或 REPL，并核对两边星号实现相同。

```sh
git diff --name-status 760e657^ 760e657
git diff --name-status a527477^ a527477
for c in 760e657 a527477; do
  for p in src/commands src/factory src/io src/model src/plugin src/plugins src/view src/cli src/host/ConfigPluginLoader.ts src/plugins/tree-modified-star; do
    git cat-file -e "$c:$p" || exit 1
  done
  git diff --exit-code "$c^" "$c" -- src/commands src/factory src/io src/model src/plugin src/plugins src/view src/cli src/host/ConfigPluginLoader.ts ':(exclude)src/plugins/tree-modified-star/**' || exit 1
done
git diff --exit-code 760e657 a527477 -- src/plugins/tree-modified-star
```

## 全插件联测更新（2026-12-16）

第三位同学的 PR #3 已合并至 master。`npm run test:part3` 的 8 项测试通过，覆盖 dir 测试替身与真实目录、stats 的 DFS 和 box 叶子计数、两条装配路径独立启用、help 与历史行为。`npm run verify:part5:all` 回放 cli-1、cli-star、cli-box、cli-plugins，代码装配与配置装配逐字节一致；作业一 final 基线继续一致。

此前记录的 Part 4 单独联测与 stats/dir 未交付状态是历史阶段结果。当前完整验证入口为 `npm run verify:part2:integration`，汇总报告见 [Part 2 全插件验收](../part2/stage-5-all-plugins-report.md)。
