import { CreateParams } from "../../factory/ShapeFactory";
import { Group } from "../../model/Group";
import { Rect } from "../../model/Rect";
import { Shape } from "../../model/Shape";
import { TextShape } from "../../model/TextShape";
import { ShapeProvider } from "../../plugin/types";

const DEFAULT_FILL = "#4a90d9";

/** Creates and restores the box composite, whose internal parts are plugin-owned. */
export class BoxShapeProvider implements ShapeProvider {
  readonly typeName = "box";

  create(params: CreateParams): Shape {
    if (params.nums.length < 4) {
      throw new Error("not enough parameters for box");
    }
    const [x, y, width, height] = params.nums;
    if (![x, y, width, height].every(Number.isFinite)) {
      throw new Error("box parameters must be finite numbers");
    }

    const extras = params.extras ?? [];
    const label = params.text ?? extras[extras.length - 1];
    if (label === undefined) {
      throw new Error("box title required");
    }
    // The CLI passes its first extra as color and its last extra as text. With
    // a single extra, that token is the title, not an explicit fill color.
    const fill =
      params.color !== undefined &&
      (params.color !== label || extras.length > 1)
        ? params.color
        : DEFAULT_FILL;

    const box = new Group(params.id, { dataKind: "box", composite: true });
    box.addChild(new Rect(`${params.id}-rect`, x, y, width, height, fill));
    box.addChild(
      new TextShape(
        `${params.id}-label`,
        x + 20,
        y + height / 2 + 5,
        label
      )
    );
    return box;
  }

  fromSvg(
    tag: string,
    id: string,
    attrs: Record<string, string>,
    children: Shape[]
  ): Shape | null {
    if (tag !== "g" || attrs["data-kind"] !== "box") return null;

    const [rect, label] = children;
    if (
      children.length !== 2 ||
      !(rect instanceof Rect) ||
      rect.id !== `${id}-rect` ||
      !(label instanceof TextShape) ||
      label.id !== `${id}-label`
    ) {
      throw new Error(
        `malformed box: ${id} must contain rect#${id}-rect and text#${id}-label`
      );
    }

    // Keep the box invariant that its rectangle always has an explicit fill,
    // so set/undo has an exact value to restore even when imported SVG omitted
    // the optional SVG fill attribute.
    if (rect.getAttr("fill") === undefined) rect.setAttr("fill", DEFAULT_FILL);

    const box = new Group(id, { dataKind: "box", composite: true });
    box.addChild(rect);
    box.addChild(label);
    return box;
  }

  formatCreated(shape: Shape): string {
    return `box#${shape.id} created (g#${shape.id} + rect#${shape.id}-rect + text#${shape.id}-label)`;
  }

  formatMoved(shape: Shape, dx: number, dy: number, undo: boolean): string {
    const action = undo ? "moved back" : "moved";
    return `box#${shape.id} ${action} by (${dx},${dy})`;
  }
}
