import type { Document } from "../../model/Document";
import type { Shape } from "../../model/Shape";
import type { SvgPlugin, TreeDecorator } from "../../plugin/types";

// Each row records local content and ordered child ids, never formatted labels.
function signature(doc: Document, shape: Shape | null, children: Shape[]): string {
  const ids = children.map(child => child.id);
  if (!shape) return JSON.stringify([doc.getWidth(), doc.getHeight(), ids]);

  const parent = shape.getParent();
  const attrs = Object.entries(shape.listAttrs()).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return JSON.stringify([
    shape.typeName, shape.getDataKind(), attrs,
    parent === doc.getRoot() ? null : parent?.id, ids,
  ]);
}

export class ModifiedStar implements TreeDecorator {
  readonly name = "modified-star";
  private saved = new Map<string | null, string>();

  /** The host calls this only after successful init/read/save, even without a tree command. */
  onCheckpoint(doc: Document): void {
    const snapshot = new Map<string | null, string>();
    const visit = (shape: Shape | null): void => {
      const children = (shape ?? doc.getRoot()).getChildren();
      snapshot.set(shape?.id ?? null, signature(doc, shape, children));
      children.forEach(visit);
    };
    visit(null);
    this.saved = snapshot;
  }

  decorate({ doc, shape }: Parameters<TreeDecorator["decorate"]>[0]): string {
    return this.changed(doc, shape) ? "*" : "";
  }

  private changed(doc: Document, shape: Shape | null): boolean {
    const children = (shape ?? doc.getRoot()).getChildren();
    return this.saved.get(shape?.id ?? null) !== signature(doc, shape, children)
      || children.some(child => this.changed(doc, child));
  }
}

const plugin: SvgPlugin = {
  name: "@svgframe/plugin-tree-modified-star",
  activate(ctx) {
    ctx.registerTreeDecorator(new ModifiedStar());
  },
};

export default plugin;
