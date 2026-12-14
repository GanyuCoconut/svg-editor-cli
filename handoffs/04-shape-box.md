# Part 4 Handoff · 图形插件 box + 属性处理 + (box) 标签

把本文完整交给你的 Agent。你实现 `src/plugins/shape-box/`，一次注册三类扩展：**ShapeProvider、AttributeHandler、TreeDecorator**。

## 1. 仓库

- https://github.com/GanyuCoconut/svg-editor-cli  
- 包：`src/plugins/shape-box/`  
- 语义全文：`phase_cli_1.md` §4.4 与 §6.1 版本 B；验收见 `phase_cli_2` §3 §4 §5  

## 2. 已冻结的内核钩子（直接用，不要分叉）

### ShapeProvider（`src/plugin/types.ts`）

- `typeName: "box"`  
- `create(params)`：`params.nums` = `[x,y,w,h]`，标题在 `params.text` 或 `params.extras` 最后一个字符串。  
- 创建出的根建议：`new Group(id, { dataKind: "box", composite: true })`，子节点 `Rect` / `TextShape`，id 为 `${id}-rect` / `${id}-label`。  
- 创建前检查整棵子树 id 是否与文档冲突：冲突则整命令失败（可在 create 里抛错，或在 activate 外由命令捕获——推荐在 `CreateCommand` 执行前由 provider 只造对象、由命令 `registerTree`；若子 id 冲突，`registerTree` 会抛 `id already exists`——你应在 create 时先不入文档，并在 formatCreated 前确保调用方能得到清晰错误。更好做法：provider.create 只建对象；在插件文档说明 CreateCommand 已 `registerTree`；你可在 create 内不访问 Document，把「冲突检查」放到自定义包装——若不够，可向 Part 2 申请在 CreateCommand 增加 `provider.validate?(doc, params)`；**默认**：在 `build` 不可用时，于 `create` 返回前由命令层注册失败即回滚较难，因此建议实现时在插件内导出 `createBox(doc, params)` 并……  

**更稳妥的约定（已支持）：**  
`CreateCommand` 先 `registerTree` 再挂载。你在 `create()` 里生成完整子树；若 id 冲突，`registerTree` 抛错，命令失败且不应留下半截——注意 `registerTree` 失败可能已注册部分节点。  

**Part 4 必须补强：** 在 `ShapeProvider` 实现里提供 `create`，并在插件侧增加文档说明；若发现 `registerTree` 部分失败会脏注册，请给 Part 2 提一个小补丁：`Document.tryRegisterTree` 或 CreateCommand 先检查所有 id。**推荐你直接改 CreateCommand（小补丁）：** 创建前收集 `shape` 与子孙 id，任一 `doc.hasId` 则抛错且不注册——这算对接内核的合法修复，改完告诉 Part 2。

- `formatCreated`：返回类似  
  `box#n1 created (g#n1 + rect#n1-rect + text#n1-label)`  
- `fromSvg`：当 `tag==="g" && attrs["data-kind"]==="box"` 时还原为 composite Group；缺子部件时按你写的 ADR 选择「拒绝整文件」或「警告并降级普通 g」（不得生成残缺 box）。重复 id 必须拒绝整次 read。

### AttributeHandler

内核 `SetCommand` 已实现：

1. 收集所有 `handles(doc,id,attr)===true` 的 handler  
2. 多于 1 个 → `attribute handler conflict ...`  
3. 恰好 1 个 → `apply`；失败**不**回落白名单  
4. `apply` 返回的 `AttributeMutation` 必须能 `undo()`，且一次 set = 一个 undo 单元  

你的 handler：

- `name: "box-attributes"`  
- `set n1 fill ...` → 改 `n1-rect` 的 fill  
- `set n1 label "..."` → 改 `n1-label` 的 text  
- `handles`：目标 `getDataKind()==="box"`（或 composite + dataKind）且 attr 为 `fill`/`label`  

部分修改后抛错：在 `apply` 内用本地变量改，成功后再提交；或先快照，catch 里 `undo` 快照。测试要覆盖。

### TreeDecorator

- `name: "box-type-label"`（与 `package.json` contributes.decorators 一致）  
- 当 `shape?.getDataKind()==="box"`（或 composite）时返回 `"(box)"`（不要自己加前导空格，内核会加空格拼接）  
- 与 Part 5 的 `modified-star` 共存、互不 import。

### Ungroup / 写回

- `isCompositeShape()===true` 时内核已拒绝 ungroup。  
- `SvgWriter` 已写 `data-kind`。  

## 3. package.json contributes（勿改名）

```json
{
  "shapes": ["box"],
  "decorators": ["box-type-label"],
  "attributes": ["box-attributes"]
}
```

## 4. ADR（至少写清）

在 `doc/adr/` 任选文件名，覆盖作业要求中与你相关的：

- 属性扩展点契约（冲突策略：与内核一致「拒绝多命中」）  
- 读回降级策略  
- （可选）子部件被删时的不变量保护  

## 5. 验收会话

装上插件后复现 `phase_cli_1.md` §6.1 版本 B（create box / move / set fill / set label / undo / tree / save）。

## 6. 独立测试

插件测试可用测试替身 `PluginContext` / 直接测 handler；不依赖 stats/dir。

## 7. Agent 开工命令

```text
Open svg-editor-cli. Read handoffs/04-shape-box.md, phase_cli_1 §4.4, phase_cli_2 §3-§4.
Implement src/plugins/shape-box (replace stub).
Register shape + attribute handler + box-type-label decorator.
If CreateCommand partial-register is unsafe, patch CreateCommand to pre-check ids; notify Part 2.
Write ADR for attribute contract and read-back policy.
Do not modify TreePrinter / SetCommand conflict policy without group agreement.
```
