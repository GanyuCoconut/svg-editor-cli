import { Circle } from "../../model/Circle";
import { Ellipse } from "../../model/Ellipse";
import { Group } from "../../model/Group";
import { Line } from "../../model/Line";
import { Rect } from "../../model/Rect";
import { Shape } from "../../model/Shape";
import { TextShape } from "../../model/TextShape";
import { CreateParams } from "../../factory/ShapeFactory";
import { PluginContext, ShapeProvider, SvgPlugin } from "../../plugin/types";

function requireNums(type: string, nums: number[], n: number): void {
  if (nums.length < n) {
    throw new Error(`not enough parameters for ${type}`);
  }
}

class BuiltinShapeProvider implements ShapeProvider {
  constructor(
    readonly typeName: string,
    readonly create: (p: CreateParams) => Shape,
    readonly fromSvg?: ShapeProvider["fromSvg"]
  ) {}
}

function provider(
  typeName: string,
  create: (p: CreateParams) => Shape,
  fromSvg?: ShapeProvider["fromSvg"]
): ShapeProvider {
  return new BuiltinShapeProvider(typeName, create, fromSvg);
}

const rect: ShapeProvider = provider(
  "rect",
  (p) => {
    requireNums("rect", p.nums, 4);
    return new Rect(p.id, p.nums[0], p.nums[1], p.nums[2], p.nums[3], p.color);
  },
  (tag, id, attrs) => {
    if (tag !== "rect") return null;
    return new Rect(
      id,
      Number(attrs.x ?? 0),
      Number(attrs.y ?? 0),
      Number(attrs.width ?? 0),
      Number(attrs.height ?? 0),
      attrs.fill,
      attrs.stroke,
      attrs["stroke-width"] !== undefined
        ? Number(attrs["stroke-width"])
        : undefined
    );
  }
);

const circle: ShapeProvider = provider(
  "circle",
  (p) => {
    requireNums("circle", p.nums, 3);
    return new Circle(p.id, p.nums[0], p.nums[1], p.nums[2], p.color);
  },
  (tag, id, attrs) => {
    if (tag !== "circle") return null;
    return new Circle(
      id,
      Number(attrs.cx ?? 0),
      Number(attrs.cy ?? 0),
      Number(attrs.r ?? 0),
      attrs.fill,
      attrs.stroke,
      attrs["stroke-width"] !== undefined
        ? Number(attrs["stroke-width"])
        : undefined
    );
  }
);

const ellipse: ShapeProvider = provider(
  "ellipse",
  (p) => {
    requireNums("ellipse", p.nums, 4);
    return new Ellipse(
      p.id,
      p.nums[0],
      p.nums[1],
      p.nums[2],
      p.nums[3],
      p.color
    );
  },
  (tag, id, attrs) => {
    if (tag !== "ellipse") return null;
    return new Ellipse(
      id,
      Number(attrs.cx ?? 0),
      Number(attrs.cy ?? 0),
      Number(attrs.rx ?? 0),
      Number(attrs.ry ?? 0),
      attrs.fill,
      attrs.stroke,
      attrs["stroke-width"] !== undefined
        ? Number(attrs["stroke-width"])
        : undefined
    );
  }
);

const line: ShapeProvider = provider(
  "line",
  (p) => {
    requireNums("line", p.nums, 4);
    return new Line(
      p.id,
      p.nums[0],
      p.nums[1],
      p.nums[2],
      p.nums[3],
      p.color
    );
  },
  (tag, id, attrs) => {
    if (tag !== "line") return null;
    return new Line(
      id,
      Number(attrs.x1 ?? 0),
      Number(attrs.y1 ?? 0),
      Number(attrs.x2 ?? 0),
      Number(attrs.y2 ?? 0),
      attrs.stroke,
      attrs["stroke-width"] !== undefined
        ? Number(attrs["stroke-width"])
        : undefined
    );
  }
);

const text: ShapeProvider = provider(
  "text",
  (p) => {
    requireNums("text", p.nums, 2);
    if (p.text === undefined) throw new Error("text content required");
    return new TextShape(p.id, p.nums[0], p.nums[1], p.text);
  },
  (tag, id, attrs, _children, textContent) => {
    if (tag !== "text") return null;
    return new TextShape(
      id,
      Number(attrs.x ?? 0),
      Number(attrs.y ?? 0),
      textContent ?? "",
      attrs.fill,
      attrs.stroke,
      attrs["stroke-width"] !== undefined
        ? Number(attrs["stroke-width"])
        : undefined
    );
  }
);

const g: ShapeProvider = provider(
  "g",
  (p) => new Group(p.id),
  (tag, id, _attrs, children) => {
    if (tag !== "g") return null;
    // data-kind composites are claimed by other providers first
    const group = new Group(id);
    for (const child of children) group.addChild(child);
    return group;
  }
);

export const builtinShapesPlugin: SvgPlugin = {
  name: "builtin-shapes",
  activate(ctx: PluginContext): void {
    for (const p of [rect, circle, ellipse, line, text, g]) {
      ctx.registerShape(p);
    }
  },
};

export default builtinShapesPlugin;
