import { ExtensionRegistry } from "../plugin/ExtensionRegistry";
import { activatePlugin } from "../plugin/activatePlugin";
import builtinShapesPlugin from "../plugins/builtin-shapes";

/**
 * Code-assembly composition root for Phase 1 defaults.
 * Optional Phase 2 plugins are activated from createApp / plugins.config.json.
 */
export function assembleDefaults(registry: ExtensionRegistry): void {
  activatePlugin(registry, builtinShapesPlugin, {
    shapes: ["rect", "circle", "ellipse", "line", "text", "g"],
    commands: [],
    decorators: [],
    attributes: [],
  });
}
