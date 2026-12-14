# Part 5 Handoff · 树标签 modified-star + 双装配打通

把本文完整交给你的 Agent。你负责 `modified-star` 插件，并把**代码装配 / 配置装配**两条路径演示到「同一会话输出逐字节一致」。

## 1. 仓库

- https://github.com/GanyuCoconut/svg-editor-cli  
- 你的包：`src/plugins/tree-modified-star/`  
- 装配相关（可改组合根，勿改加载器硬编码插件）：  
  - `src/host/createApp.ts`  
  - `src/host/ConfigPluginLoader.ts`（只修 bug / 补契约，禁止 `import` 具体业务插件）  
  - `plugins.config.json`  
  - 可选新增：`src/host/assembleCodePlugins.ts`、`src/cli/Repl.ts` 参数  

作业依据：`phase_cli_2` §5 §6  

## 2. TreeDecorator 契约（已冻结）

```ts
decorate(args: { doc: Document; shape: Shape | null; baseLine: string }): string
```

- 返回**后缀片段**；空串表示不加。  
- 内核按注册顺序拼接：`base + " " + suffix1 + " " + suffix2`。  
- 根行 `shape === null`，`baseLine` 形如 `svg (800x600)`。  
- **状态必须在 decorator 实例字段里**，禁止模块级变量。  

`(box)` 标签由 Part 4 的 `box-type-label` 提供；你实现 `modified-star`，名称必须是 `"modified-star"`。

## 3. dirty 语义（写进 ADR，选一种并测全）

作业要求你明确三选一式取舍并测试：

1. dirty = 内容与上次保存不一致（undo 回到保存点则 `*` 消失）**或** dirty = 发生过编辑命令（undo 不消 `*`）  
2. 子节点修改时，祖先行是否也带 `*`  
3. 同一行多标签顺序：当前内核顺序 = **注册顺序**。建议配置里先 box 后 star，或相反，但双装配必须一致。  

实现提示：在 decorator 内订阅很难（无事件总线）。可选方案：

- **方案 A（推荐与 Part 2 协商小钩子）：** 在 `EditorContext` 或 `History.pushExecuted` / `SaveCommand` 增加可选 listener 列表（内核级、仍不依赖具体插件）。Part 5 提 PR 加 `ctx.extensions` 无关的 `EditorContext.onEdit` / `onSave` 回调数组。  
- **方案 B：** decorator 在每次 `decorate` 时对比「上次 save 的序列化快照」（重，但零内核改动）。  

选定后写 ADR。若采用方案 A，改动保持通用，通知 Part 2。

## 4. 双装配

### 方式 A：代码装配

在组合根（例如新建 `assembleCodePlugins.ts` 并由 `Repl` 或 `npm run cli:demo` 调用）：

```ts
createApp({
  codePlugins: [
    { plugin: stats, contributes: { commands: ["stats"] } },
    { plugin: dir, contributes: { commands: ["dir"] } },
    { plugin: box, contributes: { shapes: ["box"], decorators: ["box-type-label"], attributes: ["box-attributes"] } },
    { plugin: star, contributes: { decorators: ["modified-star"] } },
  ],
});
```

接入新插件时：只加插件 + 改这一处装配；diff 内核应为空（作业判据）。

### 方式 B：配置装配

`plugins.config.json`：

```json
{
  "plugins": [
    { "module": "./src/plugins/command-stats" },
    { "module": "./src/plugins/command-dir" },
    { "module": "./src/plugins/shape-box" },
    { "module": "./src/plugins/tree-modified-star" }
  ]
}
```

```bash
npm run cli -- --config plugins.config.json
```

加载器失败格式已实现（找不到模块 / 无 default export / contributes 不一致 / activate 抛错 / 重复注册）。你补测试覆盖这几条与回滚。

注意：`require` TypeScript 插件时需通过 `ts-node` 启动（现有 `npm run cli` 已是 ts-node）。若编译后跑 `node dist/...`，把 module 改成 `./dist/plugins/...` 并在文档说明。

### 一致性

准备 `doc/transcript/` 输入（仅命令与注释，无 `svg>`）：

- `cli-1.txt` — Phase 1 §6 基础（禁用新插件）  
- `cli-box.txt` — §6.1 版本 B  
- `cli-plugins.txt` — 含 stats、dir  

两种启动对同一输入，输出 diff 为空。测 dir 时用固定临时目录，日志写到目录外。

## 5. 验收自检

- [ ] 无标签时 tree 与 Phase 1 逐字节一致  
- [ ] star 与 (box) 同时出现且互不 import  
- [ ] dirty 状态机测试覆盖编辑/保存/undo  
- [ ] 加载器失败路径与重复注册回滚有测试  
- [ ] A/B 双装配演示提交说明写在 doc  

## 6. Agent 开工命令

```text
Open svg-editor-cli. Read handoffs/05-tree-and-dual-load.md and phase_cli_2 §5-§6.
Implement modified-star stub. Coordinate with Part 3/4 so their plugins can enable.
Wire code assembly + config assembly demos; add transcript fixtures; prove byte-identical output.
Add loader failure tests. Write ADR for dirty semantics and label order.
Do not hardcode plugin names inside ConfigPluginLoader.
```
