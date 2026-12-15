import * as path from "path";
import { tokenize } from "../cli/LineParser";
import { CommandRegistry } from "../commands/CommandRegistry";
import { EditorContext } from "../commands/EditorContext";
import type { Document } from "../model/Document";
import { ExtensionRegistry } from "../plugin/ExtensionRegistry";
import type { PluginContributes, SvgPlugin, TreeDecorator } from "../plugin/types";
import { assembleDefaults } from "./assembleDefaults";
import { activateConfiguredPlugin, ConfigPluginLoader } from "./ConfigPluginLoader";

export interface CodePlugin {
  plugin: SvgPlugin & { configure?(options: Record<string, unknown>): void };
  contributes?: PluginContributes;
  options?: Record<string, unknown>;
}

export interface AppOptions {
  configPath?: string;
  codePlugins?: CodePlugin[];
  log?: (line: string) => void;
}

export interface App {
  ctx: EditorContext;
  registry: ExtensionRegistry;
  commands: CommandRegistry;
}

// Optional host convention. Only successfully registered decorators see checkpoints.
type CheckpointDecorator = TreeDecorator & { onCheckpoint?(doc: Document): void };

class SessionCommands extends CommandRegistry {
  constructor(private readonly editor: EditorContext) {
    super(editor);
  }

  override dispatch(line: string): string {
    const result = super.dispatch(line);
    // Dispatch must succeed first. A history lock alone may also mean a resize.
    const command = tokenize(line)[0];
    const { document, extensions } = this.editor;
    if (document && ["init", "read", "save"].includes(command) && !extensions.getCommand(command)) {
      const decorators: CheckpointDecorator[] = extensions.listTreeDecorators();
      for (const decorator of decorators) decorator.onCheckpoint?.(document);
    }
    return result;
  }
}

export function createApp(options: AppOptions = {}): App {
  const extensions = new ExtensionRegistry();
  assembleDefaults(extensions);
  const log = options.log ?? console.error;

  for (const { plugin, contributes, options: settings } of options.codePlugins ?? []) {
    activateConfiguredPlugin(extensions, plugin, contributes, settings, log);
  }

  if (options.configPath) {
    const abs = path.resolve(options.configPath);
    new ConfigPluginLoader(extensions, path.dirname(abs), log).loadFromFile(abs);
  }

  const ctx = new EditorContext(extensions);
  const commands = extensions.listTreeDecorators().length
    ? new SessionCommands(ctx)
    : new CommandRegistry(ctx);
  return { ctx, registry: extensions, commands };
}
