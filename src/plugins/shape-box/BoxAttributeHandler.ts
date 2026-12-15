import { Document } from "../../model/Document";
import { Group } from "../../model/Group";
import { Rect } from "../../model/Rect";
import { TextShape } from "../../model/TextShape";
import { AttributeHandler, AttributeMutation } from "../../plugin/types";

/** Domain-specific set behavior for box fill and label attributes. */
export class BoxAttributeHandler implements AttributeHandler {
  readonly name = "box-attributes";

  handles(doc: Document, shapeId: string, attr: string): boolean {
    const shape = doc.getShape(shapeId);
    return (
      shape?.isContainer() === true &&
      shape.getDataKind() === "box" &&
      (attr === "fill" || attr === "label")
    );
  }

  apply(
    doc: Document,
    shapeId: string,
    attr: string,
    value: string
  ): AttributeMutation {
    const box = doc.getShape(shapeId);
    if (!(box instanceof Group) || box.getDataKind() !== "box") {
      throw new Error(`not a box: ${shapeId}`);
    }
    if (attr !== "fill" && attr !== "label") {
      throw new Error(`unknown box attribute: ${attr}`);
    }
    const [rect, label] = box.getChildren();
    const target = attr === "fill" ? rect : attr === "label" ? label : undefined;
    const targetAttr = attr === "fill" ? "fill" : "text";
    const validTarget =
      attr === "fill"
        ? target instanceof Rect && target.id === `${shapeId}-rect`
        : attr === "label"
          ? target instanceof TextShape && target.id === `${shapeId}-label`
          : false;
    if (!target || !validTarget) {
      throw new Error(`box ${shapeId} is missing its ${attr} component`);
    }

    const oldValue = target.getAttr(targetAttr);
    if (oldValue === undefined) {
      throw new Error(`box ${shapeId} has no ${attr} value to restore`);
    }
    const restore = (): void => {
      target.setAttr(targetAttr, String(oldValue));
    };

    try {
      target.setAttr(targetAttr, value);
    } catch (error) {
      // setAttr implementations are expected to be atomic, but preserve the
      // document even if a custom child mutates and then throws.
      try {
        restore();
      } catch {
        // Keep the original failure as the actionable error.
      }
      throw error;
    }

    return {
      message:
        attr === "fill"
          ? `box#${shapeId} fill propagated to ${target.id}`
          : `box#${shapeId} label updated: "${value}"`,
      undo: restore,
    };
  }
}
