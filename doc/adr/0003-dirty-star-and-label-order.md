# ADR 0003: Dirty star semantics and tree label order

- Status: Accepted
- Date: 2026-12-16
- Related: `doc/part5/README.md`, `src/plugins/tree-modified-star/index.ts`

## Context

Phase 2 requires two independent tree-row suffixes: `(box)` from the shape-box plugin and `*` from `modified-star`. The assignment asks for an explicit dirty policy, ancestor propagation rule, and concatenation order, without changing the tree renderer for each new label.

## Decisions

1. **Dirty means content differs from the last successful checkpoint.** A checkpoint is taken after a successful built-in `init`, `read`, or `save`. New canvases start clean; a newly created node is dirty until the next checkpoint. Undo/redo that restores the checkpointed content clears `*`; further edits mark again. Failed IO does not replace the checkpoint.
2. **Ancestor propagation is on.** When a leaf changes, every ancestor container row up to the SVG root also receives `*`. Unchanged siblings do not. Comparison uses public domain fields (type, data-kind, sorted attrs, parent id, ordered child ids), not the already-decorated tree string.
3. **Label order follows registration order.** Both code assembly and config assembly register `box-type-label` before `modified-star`, so a line reads like `g#n2 (box) *`. Decorators return bare suffixes; the kernel inserts spaces. Plugins must not import each other.
4. **Checkpoint hook.** The composition root notifies tree decorators that implement optional `onCheckpoint(doc)` after successful commands that establish a save point, so `*` stays correct even if `tree` was never run between save and the next edit.

## Consequences

`modified-star` keeps all state on the decorator instance (no module globals). Phase 1 `tree` output stays byte-identical when optional plugins are disabled. Dual assembly must keep the same plugin order to keep suffix order stable.
