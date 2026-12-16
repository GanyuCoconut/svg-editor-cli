# ADR 0002：stats / dir 命令插件与目录访问适配器

## 决策

两个独立包位于 `src/plugins/command-stats` 和 `src/plugins/command-dir`，
仅经 `CommandContribution` 注册。代码装配和配置装配复用同一默认导出，
由宿主的 `activatePlugin` 路径激活，并校验 package.json 中的 contributes。
根目录 `plugins/command-*` 入口仅转导出对应实现，避免两套代码。

两条命令均无参数，`isEdit` 和 `clearsHistory` 均为 false，不进入历史，
也不清空、锁定或解锁已有历史。只有 stats 需要文档。

## stats

执行时从 SVG 根的子节点开始，按当前子节点顺序深度优先遍历。
`isContainer()` 为真的节点只计入 containers，包括空 g、box；根不计数。
box 的 rect/text 子节点正常计入叶子。Map 保留类型首次出现顺序，total
为所有叶子之和。空画布输出 `(total 0, containers 0)`。
遍历依赖通用 Shape 接口，不依赖 box 插件的具体类型或实现。

## dir 的适配器模式角色

| 角色 | 接口 / 类 | 职责 |
| --- | --- | --- |
| Client（使用者） | `DirCommand` | 获取执行时的 process.cwd()，通过端口列目录、排序、格式化及统一错误 |
| Target（目标接口） | `DirectoryListingPort` | `list(path)` 返回 name 和 dir/file/other 分类；读取失败抛出异常 |
| Adapter（适配器） | `NodeFsDirectoryAdapter` | 把 Node fs 的 Dirent 转成端口条目 |
| Adaptee（被适配者） | Node.js `fs.readdirSync` / `Dirent` | 读取真实文件系统目录及条目类型 |
| 装配者 | `createDirPlugin` / 插件默认导出 | 注入端口；默认使用 Node 适配器，测试使用替身 |

使用 `readdirSync(path, { withFileTypes: true })`，不递归，不跟随符号链接。
符号链接（含悬空链接）和其他特殊项分类为 other，统一显示为 `[FILE]`，
与普通文件一同排序。隐藏条目保留，`.` / `..` 排除。
目录组在前；组内以 JavaScript 字符串序（UTF-16、区分大小写）升序排列，
不依赖操作系统枚举顺序或 locale。标记和名称之间固定两个空格。
排序使用新数组，不修改端口返回的原数组。

读取失败抛出 `cannot read directory: <path>`，REPL 按既有约定添加
`error: ` 前缀并继续接受命令。文件系统错误细节不泄露到输出。
命令不持有 EditorContext，不读取 SVG 路径，不修改文档、dirty、cwd 或历史。

## 启用和验证

在仓库根目录新建 `plugins.commands.json`：

```json
{
  "plugins": [
    { "module": "./src/plugins/command-stats", "enabled": true },
    { "module": "./src/plugins/command-dir", "enabled": true }
  ]
}
```

执行 `npm run cli -- --config plugins.commands.json`。
任一项设置 `enabled: false` 可独立禁用，对应 help 行随之消失，执行该命令
报 `error: unknown command: <name>`。默认 plugins.config.json 仍禁用扩展。

现有全插件装配可直接运行：

```bash
npm run cli -- --config plugins.all.json
npm run cli -- --code all
```

程序式代码装配示例：

```ts
import stats from "./src/plugins/command-stats";
import dir from "./src/plugins/command-dir";
import { createApp } from "./src/host/createApp";

const app = createApp({ codePlugins: [
  { plugin: stats, contributes: { commands: ["stats"] } },
  { plugin: dir, contributes: { commands: ["dir"] } },
] });
app.commands.dispatch("dir");
```

自动测试：`npm run test:part3`。覆盖替身的混合项、隐藏项、空目录、失败、
稳定排序及真实临时目录（包括符号链接），嵌套 g/box 统计和前后层级排序，
独立启用、清单校验、help、参数错误、文档/dirty/undo/redo 不变，
以及固定目录下真实 CLI 的代码/配置装配逐字节输出一致性。
完整会话回归：`npm run verify:part5:all`。
