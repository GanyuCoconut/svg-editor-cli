# ADR 0001: Shape box plugin contract

- Status: Accepted
- Date: 2026-12-15

## Context

The `box` shape is a composite group owned by the `shape-box` plugin. It consists of a rectangle (`<box-id>-rect`) and a text label (`<box-id>-label`). The kernel exposes `ShapeProvider`, `AttributeHandler`, and `TreeDecorator` extension points and must not know box-specific rules.

## Decisions

1. `BoxShapeProvider` creates a composite `Group` with `dataKind: "box"`, a blue `#4a90d9` rectangle, and a label positioned at `x + 20`, `y + height / 2 + 5`. The first optional extra is used as fill only when there is a separate final title token; with the single required title token, the default fill is retained.
2. `CreateCommand` preflights IDs for the whole generated subtree before registering any node. Thus a collision with the box ID or either derived child ID rejects creation without a partial document registration.
3. An SVG `<g data-kind="box">` is restored only if it has exactly the expected canonical rectangle and text children. A malformed marked box rejects the whole `read`; it is never exposed as a partially functional box. SVG without the box plugin continues to use the built-in provider and degrades to a normal group.
4. `box-attributes` handles only `fill` and `label` on a box. It changes the rectangle fill or label text and returns a reversible mutation, making one `set` one history unit. It snapshots before mutation and attempts rollback if a child setter throws after changing state. Multiple matching handlers follow the kernel policy: reject the command before any handler runs.
5. The tree decorator contributes only the suffix `(box)`. The kernel adds spacing and composes it with independent decorators in registration order.

## Consequences

The package owns its child ID scheme and SVG read-back invariant. The core remains unaware of the box type. Invalid box markup fails loudly, while documents read without this plugin retain editable group structure but lose the box-specific label and attribute behavior.
