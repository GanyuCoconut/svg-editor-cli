import { Circle } from "../model/Circle";
import { Ellipse } from "../model/Ellipse";
import { Line } from "../model/Line";
import { Rect } from "../model/Rect";
import { TextShape } from "../model/TextShape";
import { EditorContext } from "./EditorContext";
import { ICommand } from "./ICommand";

export class MoveCommand implements ICommand {
  readonly name = "move";
  readonly isEdit = true;
  readonly clearsHistory = false;

  private done = false;

  constructor(
    private readonly ctx: EditorContext,
    private readonly id: string,
    private readonly dx: number,
    private readonly dy: number
  ) {}

  execute(): string {
    const doc = this.ctx.requireDocument();
    const shape = doc.getShape(this.id);
    if (!shape) {
      throw new Error(`no such shape: ${this.id}`);
    }
    shape.moveBy(this.dx, this.dy);
    this.done = true;
    const formatted = this.formatProviderMove(shape, this.dx, this.dy, false);
    if (formatted !== undefined) return formatted;
    if (shape.isContainer()) {
      return `g#${shape.id} moved by (${this.dx},${this.dy})`;
    }
    return `${shape.typeName}#${shape.id} moved to ${this.positionOf(shape)}`;
  }

  undo(): string {
    const doc = this.ctx.requireDocument();
    const shape = doc.getShape(this.id);
    if (!shape || !this.done) return "";
    shape.moveBy(-this.dx, -this.dy);
    const formatted = this.formatProviderMove(shape, -this.dx, -this.dy, true);
    if (formatted !== undefined) return formatted;
    if (shape.isContainer()) {
      return `g#${shape.id} moved back by (${-this.dx},${-this.dy})`;
    }
    return `${shape.typeName}#${shape.id} moved back to ${this.positionOf(shape)}`;
  }

  private formatProviderMove(
    shape: import("../model/Shape").Shape,
    dx: number,
    dy: number,
    undo: boolean
  ): string | undefined {
    const dataKind = shape.getDataKind();
    if (!dataKind) return undefined;
    return this.ctx.extensions
      .getShape(dataKind)
      ?.formatMoved?.(shape, dx, dy, undo);
  }

  private positionOf(shape: Circle | Ellipse | Rect | TextShape | Line | { typeName: string }): string {
    if (shape instanceof Circle) return shape.positionSummary();
    if (shape instanceof Ellipse) return shape.positionSummary();
    if (shape instanceof Rect) return shape.positionSummary();
    if (shape instanceof TextShape) return shape.positionSummary();
    if (shape instanceof Line) return shape.positionSummary();
    return "";
  }
}
