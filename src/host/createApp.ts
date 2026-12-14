import * as path from "path";
import { CommandRegistry } from "../commands/CommandRegistry";
import { EditorContext } from "../commands/EditorContext";
import { activatePlugin } from "../plugin/activatePlugin";
import { ExtensionRegistry } from "../plugin/ExtensionRegistry";
import {
  PluginContributes,
  SvgPlugin,
} from "../plugin/types";
import { assembleDefaults } from "./assembleDefaults";
import { ConfigPluginLoader } from "./ConfigPluginLoader";

export interface AppOptions {
  /** Absolute or relative path to plugins.config.json. If omitted, code assembly only. */
  configPath?: string;
  /** Extra plugins activated via code assembly (Part 5 demos). */
  codePlugins?: Array<{
    plugin: SvgPlugin;
    contributes?: PluginContributes;
  }>;
  log?: (line: string) => void;
}

export interface App {
  ctx: EditorContext;
  registry: ExtensionRegistry;
  commands: CommandRegistry;
}

/**
 * Composition root. Both --config and plain starts share assembleDefaults + activatePlugin.
 */
export function createApp(options: AppOptions = {}): App {
  const extensions = new ExtensionRegistry();
  assembleDefaults(extensions);

  const log = options.log ?? ((line: string) => console.error(line));

  if (options.codePlugins) {
    for (const item of options.codePlugins) {
      try {
        activatePlugin(extensions, item.plugin, item.contributes);
      } catch (e) {
        const reason = e instanceof Error ? e.message : String(e);
        log(
          `error: plugin failed to activate: ${item.plugin.name} (${reason})`
        );
      }
    }
  }

  if (options.configPath) {
    const abs = path.resolve(options.configPath);
    const loader = new ConfigPluginLoader(
      extensions,
      path.dirname(abs),
      log
    );
    loader.loadFromFile(abs);
  }

  const ctx = new EditorContext(extensions);
  const commands = new CommandRegistry(ctx);
  return { ctx, registry: extensions, commands };
}
