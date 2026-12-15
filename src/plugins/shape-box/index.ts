import {
  PluginContext,
  SvgPlugin,
} from "../../plugin/types";
import { BoxAttributeHandler } from "./BoxAttributeHandler";
import { BoxShapeProvider } from "./BoxShapeProvider";
import { BoxTypeLabelDecorator } from "./BoxTypeLabelDecorator";

export { BoxAttributeHandler } from "./BoxAttributeHandler";
export { BoxShapeProvider } from "./BoxShapeProvider";
export { BoxTypeLabelDecorator } from "./BoxTypeLabelDecorator";

const plugin: SvgPlugin = {
  name: "@svgframe/plugin-shape-box",
  activate(ctx: PluginContext): void {
    ctx.registerShape(new BoxShapeProvider());
    ctx.registerAttributeHandler(new BoxAttributeHandler());
    ctx.registerTreeDecorator(new BoxTypeLabelDecorator());
  },
};

export default plugin;
