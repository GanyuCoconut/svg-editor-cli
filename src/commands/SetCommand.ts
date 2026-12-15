import { checkpointDocument } from "../model/DocumentCheckpoint";
import { AttributeMutation } from "../plugin/types";
import { EditorContext } from "./EditorContext";
import { ICommand } from "./ICommand";

const COMMON = new Set(["fill", "stroke", "stroke-width"]);
const BY_TYPE: Record<string, Set<string>> = {
  rect: new Set(["x", "y", "width", "height", ...COMMON]),
  circle: new Set(["cx", "cy", "r", ...COMMON]),
  ellipse: new Set(["cx", "cy", "rx", "ry", ...COMMON]),
  line: new Set(["x1", "y1", "x2", "y2", "stroke", "stroke-width"]),
  text: new Set(["x", "y", "text", ...COMMON]),
  g: new Set([...COMMON]),
};

/**
 * Conflict policy (ADR-ready default):
 * If multiple AttributeHandlers return handles()===true, refuse the set
 * with a clear error. Part 4 may document/adjust this in an ADR but must
 * keep tests aligned with whatever rule they declare.
 */
export class SetCommand implements ICommand {
  readonly name = "set";
  readonly isEdit = true;
  readonly clearsHistory = false;

  private oldValue: string | undefined;
  private hadAttr = false;
  private mutation: AttributeMutation | null = null;
  private usedHandler = false;

  constructor(
    private readonly ctx: EditorContext,
    private readonly id: string,
    private readonly attr: string,
    private readonly value: string
  ) {}

  execute(): string {
    const doc = this.ctx.requireDocument();
    const shape = doc.getShape(this.id);
    if (!shape) {
      throw new Error(`no such shape: ${this.id}`);
    }

    const restore = this.ctx.extensions.listAttributeHandlers().length
      ? checkpointDocument(doc) : null;
    try {
      return this.applySet();
    } catch (error) {
      restore?.();
      this.mutation = null;
      this.usedHandler = false;
      throw error;
    }
  }

  private applySet(): string {
    const doc = this.ctx.requireDocument();
    const shape = doc.getShape(this.id)!;
    const handlers = this.ctx.extensions
      .listAttributeHandlers()
      .filter((h) => h.handles(doc, this.id, this.attr));

    if (handlers.length > 1) {
      throw new Error(
        `attribute handler conflict for ${this.id}.${this.attr}: ${handlers
          .map((h) => h.name)
          .join(", ")}`
      );
    }

    if (handlers.length === 1) {
      this.usedHandler = true;
      try {
        this.mutation = handlers[0].apply(doc, this.id, this.attr, this.value);
      } catch (e) {
        // Handler failed: do not fall through to default whitelist.
        this.mutation = null;
        throw e;
      }
      return this.mutation.message;
    }

    const allowed = BY_TYPE[shape.typeName];
    if (!allowed || !allowed.has(this.attr)) {
      throw new Error(`unknown attribute: ${this.attr}`);
    }
    const prev = shape.getAttr(this.attr);
    this.hadAttr = prev !== undefined;
    this.oldValue = prev !== undefined ? String(prev) : undefined;
    shape.setAttr(this.attr, this.value);
    return `${shape.typeName}#${shape.id} updated: ${this.attr}="${this.value}"`;
  }

  undo(): string {
    if (this.usedHandler && this.mutation) {
      this.mutation.undo();
      return `${this.id} attribute ${this.attr} restored`;
    }
    const doc = this.ctx.requireDocument();
    const shape = doc.getShape(this.id);
    if (!shape) return "";
    if (this.hadAttr && this.oldValue !== undefined) {
      shape.setAttr(this.attr, this.oldValue);
      return `${shape.typeName}#${shape.id} updated: ${this.attr}="${this.oldValue}"`;
    }
    if (this.oldValue !== undefined) {
      shape.setAttr(this.attr, this.oldValue);
    }
    return `${shape.typeName}#${shape.id} updated: ${this.attr}="${this.oldValue ?? ""}"`;
  }
}
