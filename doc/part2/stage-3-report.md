# 第三阶段 · 扩展点契约与框架文档

2026 年 12 月 15 日完成。工作目录为 `E:\SVG-Lab2-Part2\svg-editor-cli`，分支为 `part2/framework-guard`。

## 交付

- `doc/README.md` 补全四个扩展点清单，逐项列出接口、注册函数、调用文件及函数、当前实现、禁用行为和错误约定。
- 保留作业一说明为 `doc/phase-1-architecture.md`，新增当前依赖图和四条 ADR，明确属性冲突事务、读回降级、注册清单回滚、内置类实例及子树 ID 策略。
- `tests/framework-contracts.test.cjs` 包含 31 项独立测试，全部使用测试替身。运行 `npm run test:contracts`。
- `doc/part2/evidence/stage-3-contracts.tap` 为 Node test runner 实际生成的 TAP 证据。

## 测试发现与修复

首次测试 24 项，20 项通过、4 项失败。失败分别为内置 provider 使用对象字面量、复合子树内部重复 ID 留下部分索引、处理器失败未恢复文档及锁定历史场景下仍残留修改。

保留公开方法签名，完成以下修复。

| 位置 | 修改及原因 |
|---|---|
| builtin-shapes/index.ts | 提供者使用 BuiltinShapeProvider 类实例，满足作业对实现形式的要求 |
| CreateCommand.execute | 在注册之前用 Set 检测子树内部及已有文档 ID 冲突 |
| DocumentCheckpoint.ts、SetCommand.execute | 处理器匹配及执行前记录文档可达状态，异常时原地恢复，包含结构、索引、尺寸、路径、属性、元数据及对象身份 |
| History.redo | execute 成功后再移除 redo 项，失败时仍可重试 |
| ExtensionRegistry.beginStaging | 拒绝嵌套激活，保护外层暂存记录 |
| activatePlugin | 按名称集合比较 contributes，清单中重复项去重 |
| plugin/types.ts | 更新 apply 的事务注释，签名保持不变 |

新增边界测试验证失败 redo 可重试、handles 抛错恢复、嵌套激活回滚、清单集合语义、循环与 Symbol 元数据、Date、未支持原生状态的提前拒绝，以及内核无具体插件或宿主导入。

## 验收结果

- TypeScript 构建通过。
- 契约测试 31/31 通过。
- 作业一回归工具自测 5/5 通过。
- 五组会话、三种运行模式共 15 次回放全部一致，stdout、stderr、退出状态及保存 SVG 比较通过。
- 未实现 stats、dir、box、modified-star，未修改四个扩展点签名和默认启用配置。
- 第二阶段记录的分组撤销索引旧问题仍单独复现，未扩大本次修复范围。

## 范围与后续

属性事务是同步、文档可达状态的检查点。支持现有模型的自有字段、普通对象、数组、Map、Set、Date，保留对象引用。外部 IO、隐藏闭包、ECMAScript #private、原型和不可逆属性描述符修改不在保证范围。属性成功撤销仍由插件返回的 mutation.undo 负责。插件新增状态应补相应测试。

测试替身证明通用框架行为。真实业务插件、dirty 传播、加载器四条失败路径及双装配演示仍由对应成员交付。加载器依赖缺失误分类和配置结构部分校验已在 README 标记待 Part 5 处理，未抢改其实现。

可以独立进入第四阶段，完善按 Git 历史生成的行数分类、复杂度增量和 Metrics 报告，无需等待其他同学。阶段五再按插件交付逐项联调。当前没有创建 p2 标签。
