import * as fs from "fs";
import * as path from "path";
import { ExtensionRegistry } from "../plugin/ExtensionRegistry";
import { activatePlugin } from "../plugin/activatePlugin";
import {
  PluginConfigEntry,
  PluginContributes,
  PluginsFile,
  SvgPlugin,
} from "../plugin/types";

function validEntry(entry: PluginConfigEntry): boolean {
  return (
    typeof entry?.module === "string" &&
    entry.module.trim().length > 0 &&
    (entry.enabled === undefined || typeof entry.enabled === "boolean") &&
    (entry.options === undefined ||
      (entry.options !== null &&
        typeof entry.options === "object" &&
        !Array.isArray(entry.options)))
  );
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Both assembly modes configure before entering the same registration transaction. */
export function activateConfiguredPlugin(
  registry: ExtensionRegistry,
  plugin: SvgPlugin & { configure?(options: Record<string, unknown>): void },
  contributes: PluginContributes | undefined,
  options: Record<string, unknown> | undefined,
  log: (line: string) => void
): void {
  try {
    if (options) plugin.configure?.(options);
    activatePlugin(registry, plugin, contributes);
  } catch (error) {
    const reason = message(error);
    if (
      reason.startsWith("plugin manifest mismatch:") ||
      reason.startsWith("duplicate registration:")
    ) {
      log(`error: ${reason}`);
    } else {
      log(`error: plugin failed to activate: ${plugin.name} (${reason})`);
    }
  }
}

/** Assembly-side loader. Resolve modules by string name only. */
export class ConfigPluginLoader {
  constructor(
    private readonly registry: ExtensionRegistry,
    private readonly configDir: string,
    private readonly log: (line: string) => void = console.error
  ) {}

  loadFromFile(configPath: string): void {
    let parsed: PluginsFile;
    try {
      parsed = JSON.parse(fs.readFileSync(configPath, "utf8"));
      // Reject the whole file before any module can run.
      if (!Array.isArray(parsed?.plugins) || !parsed.plugins.every(validEntry)) {
        throw new Error("invalid plugins array");
      }
    } catch {
      this.log("error: invalid plugin config");
      return;
    }

    for (const entry of parsed.plugins) {
      if (entry.enabled !== false) this.loadOne(entry.module, entry.options);
    }
  }

  private loadOne(
    moduleId: string,
    options: Record<string, unknown> | undefined
  ): void {
    let resolved: string;
    try {
      resolved = this.resolveModule(moduleId);
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "MODULE_NOT_FOUND") {
        this.log(`error: plugin not found: ${moduleId}`);
      } else {
        this.log(`error: plugin failed to activate: ${moduleId} (${message(error)})`);
      }
      return;
    }

    // Once resolved, MODULE_NOT_FOUND is a dependency failure, not a missing plugin.
    try {
      const plugin = require(resolved)?.default;
      if (
        !plugin ||
        typeof plugin !== "object" ||
        typeof plugin.name !== "string" ||
        typeof plugin.activate !== "function"
      ) {
        this.log(`error: plugin has no default export: ${moduleId}`);
        return;
      }
      activateConfiguredPlugin(
        this.registry,
        plugin,
        this.readContributes(resolved),
        options,
        this.log
      );
    } catch (error) {
      const reason = message(error).split("\n")[0]; // omit Node's require stack
      this.log(`error: plugin failed to activate: ${moduleId} (${reason})`);
    }
  }

  private resolveModule(moduleId: string): string {
    if (moduleId.startsWith("./") || moduleId.startsWith("../")) {
      return require.resolve(path.resolve(this.configDir, moduleId));
    }
    return require.resolve(moduleId, { paths: [this.configDir, process.cwd()] });
  }

  private readContributes(resolved: string): PluginContributes {
    try {
      // Walk up looking for package.json next to the entry
      // Directory modules (the common `./src/plugins/foo` form) must start
      // their search in that directory; file modules start beside the file.
      let dir = resolved;
      try {
        if (!fs.statSync(resolved).isDirectory()) dir = path.dirname(resolved);
      } catch {
        dir = path.dirname(resolved);
      }
      for (let i = 0; i < 6; i++) {
        const pkgPath = path.join(dir, "package.json");
        if (fs.existsSync(pkgPath)) {
          return JSON.parse(fs.readFileSync(pkgPath, "utf8")).contributes ?? {};
        }
        const parent = path.dirname(dir);
        if (parent === dir) break;
        dir = parent;
      }
      return {};
    } catch (error) {
      throw new Error(`cannot read plugin manifest: ${message(error)}`);
    }
  }
}
