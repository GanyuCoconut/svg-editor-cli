import { Document } from "../model/Document";
import { Shape } from "../model/Shape";
import { ExtensionRegistry } from "../plugin/ExtensionRegistry";

export class TreePrinter {
  constructor(private readonly extensions?: ExtensionRegistry) {}

  print(doc: Document, rootId?: string): string {
    if (rootId) {
      const shape = doc.getShape(rootId);
      if (!shape) {
        throw new Error(`no such shape: ${rootId}`);
      }
      return this.printNode(doc, shape, "", true).join("\n");
    }
    const base = `svg (${doc.getWidth()}x${doc.getHeight()})`;
    const lines: string[] = [this.applyDecorators(doc, null, base)];
    const children = doc.getRoot().getChildren();
    children.forEach((child, i) => {
      const isLast = i === children.length - 1;
      lines.push(...this.printNode(doc, child, "", isLast));
    });
    return lines.join("\n");
  }

  private printNode(
    doc: Document,
    shape: Shape,
    prefix: string,
    isLast: boolean
  ): string[] {
    const branch =
      prefix === ""
        ? isLast
          ? "└── "
          : "├── "
        : isLast
          ? "└── "
          : "├── ";
    const linePrefix = prefix + branch;
    const base = shape.toTreeLine();
    const lines = [
      `${linePrefix}${this.applyDecorators(doc, shape, base)}`,
    ];
    if (shape.isContainer()) {
      const kids = shape.getChildren();
      const childPrefix = prefix + (isLast ? "    " : "│   ");
      kids.forEach((kid, i) => {
        lines.push(
          ...this.printNode(doc, kid, childPrefix, i === kids.length - 1)
        );
      });
    }
    return lines;
  }

  private applyDecorators(
    doc: Document,
    shape: Shape | null,
    baseLine: string
  ): string {
    if (!this.extensions) return baseLine;
    let line = baseLine;
    for (const d of this.extensions.listTreeDecorators()) {
      const suffix = d.decorate({ doc, shape, baseLine: line });
      if (suffix) {
        line = `${line} ${suffix}`;
      }
    }
    return line;
  }
}
