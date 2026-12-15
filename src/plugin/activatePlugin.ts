import { ExtensionRegistry } from "./ExtensionRegistry";
import { PluginContextImpl } from "./PluginContextImpl";
import { PluginContributes, SvgPlugin } from "./types";

function sortedCopy(xs: string[] | undefined): string[] {
  return [...new Set((xs ?? []).map(String))].sort();
}

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Single registration path shared by code assembly and config assembly.
 * Stages registrations; rolls back on contributes mismatch or activate throw.
 */
export function activatePlugin(
  registry: ExtensionRegistry,
  plugin: SvgPlugin,
  contributes?: PluginContributes
): void {
  registry.beginStaging();
  const ctx = new PluginContextImpl(registry);
  try {
    plugin.activate(ctx);
    if (contributes) {
      const staged = registry.stagingSnapshot();
      const declared = {
        shapes: sortedCopy(contributes.shapes),
        commands: sortedCopy(contributes.commands),
        decorators: sortedCopy(contributes.decorators),
        attributes: sortedCopy(contributes.attributes),
      };
      const ok =
        sameSet(declared.shapes, staged.shapes) &&
        sameSet(declared.commands, staged.commands) &&
        sameSet(declared.decorators, staged.decorators) &&
        sameSet(declared.attributes, staged.attributes);
      if (!ok) {
        const fmt = (s: PluginContributes) =>
          `shapes=[${(s.shapes ?? []).join(",")}] commands=[${(s.commands ?? []).join(",")}] decorators=[${(s.decorators ?? []).join(",")}] attributes=[${(s.attributes ?? []).join(",")}]`;
        throw new Error(
          `plugin manifest mismatch: ${plugin.name} (declared: ${fmt(declared)}, registered: ${fmt(staged)})`
        );
      }
    }
    registry.commitStaging();
  } catch (e) {
    registry.rollbackStaging();
    throw e;
  }
}
