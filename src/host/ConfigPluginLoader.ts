import * as fs from "fs";
import * as path from "path";
import { ExtensionRegistry } from "../plugin/ExtensionRegistry";
import { activatePlugin } from "../plugin/activatePlugin";
import {
  PluginContributes,
  PluginsFile,
  SvgPlugin,
} from "../plugin/types";

/**
 * Assembly-side loader (NOT kernel). Resolves modules by string name only —
 * no hard-coded plugin imports or name switch tables.
 */
export class ConfigPluginLoader {
  constructor(
    private readonly registry: ExtensionRegistry,
    private readonly configDir: string,
    private readonly log: (line: string) => void = console.error
  ) {}

  loadFromFile(configPath: string): void {
    let raw: string;
    try {
      raw = fs.readFileSync(configPath, "utf8");
    } catch {
      this.log(`error: invalid plugin config`);
      return;
    }

    let parsed: PluginsFile;
    try {
      parsed = JSON.parse(raw) as PluginsFile;
      if (!parsed || !Array.isArray(parsed.plugins)) {
        throw new Error("missing plugins array");
      }
    } catch {
      this.log(`error: invalid plugin config`);
      return;
    }

    for (const entry of parsed.plugins) {
      if (!entry || typeof entry.module !== "string") {
        this.log(`error: invalid plugin config`);
        continue;
      }
      if (entry.enabled === false) {
        continue;
      }
      this.loadOne(entry.module, entry.options);
    }
  }

  private loadOne(
    moduleId: string,
    options: Record<string, unknown> | undefined
  ): void {
    let mod: unknown;
    try {
      const resolved = this.resolveModule(moduleId);
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      mod = require(resolved);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // Distinguish missing module vs evaluate failure when possible
      if (
        /Cannot find module/i.test(msg) ||
        (e as NodeJS.ErrnoException)?.code === "MODULE_NOT_FOUND"
      ) {
        this.log(`error: plugin not found: ${moduleId}`);
      } else {
        this.log(
          `error: plugin failed to activate: ${moduleId} (${msg})`
        );
      }
      return;
    }

    const plugin = this.extractDefault(mod, moduleId);
    if (!plugin) {
      this.log(`error: plugin has no default export: ${moduleId}`);
      return;
    }

    // Optional: pass options via activate if plugin defines configure — not required.
    const configurable = plugin as SvgPlugin & {
      configure?: (o: Record<string, unknown>) => void;
    };
    if (options && typeof configurable.configure === "function") {
      try {
        configurable.configure(options);
      } catch (e) {
        const reason = e instanceof Error ? e.message : String(e);
        this.log(
          `error: plugin failed to activate: ${plugin.name} (${reason})`
        );
        return;
      }
    }

    const contributes = this.readContributes(moduleId);
    try {
      activatePlugin(this.registry, plugin, contributes);
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      if (reason.startsWith("plugin manifest mismatch:")) {
        this.log(`error: ${reason}`);
      } else if (reason.startsWith("duplicate registration:")) {
        this.log(`error: ${reason}`);
      } else {
        this.log(
          `error: plugin failed to activate: ${plugin.name} (${reason})`
        );
      }
    }
  }

  private resolveModule(moduleId: string): string {
    if (moduleId.startsWith("./") || moduleId.startsWith("../")) {
      return path.resolve(this.configDir, moduleId);
    }
    // Package names: let Node resolve from cwd / node_modules
    return require.resolve(moduleId, { paths: [this.configDir, process.cwd()] });
  }

  private extractDefault(mod: unknown, moduleId: string): SvgPlugin | null {
    const candidate =
      mod && typeof mod === "object" && "default" in (mod as object)
        ? (mod as { default: unknown }).default
        : mod;
    if (
      candidate &&
      typeof candidate === "object" &&
      typeof (candidate as SvgPlugin).name === "string" &&
      typeof (candidate as SvgPlugin).activate === "function"
    ) {
      return candidate as SvgPlugin;
    }
    // Also accept module.exports = { name, activate } without .default under CJS interop
    if (
      mod &&
      typeof mod === "object" &&
      typeof (mod as SvgPlugin).name === "string" &&
      typeof (mod as SvgPlugin).activate === "function"
    ) {
      return mod as SvgPlugin;
    }
    void moduleId;
    return null;
  }

  private readContributes(moduleId: string): PluginContributes | undefined {
    try {
      const resolved = this.resolveModule(moduleId);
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
          const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
            contributes?: PluginContributes;
            name?: string;
          };
          return pkg.contributes ?? {
            shapes: [],
            commands: [],
            decorators: [],
            attributes: [],
          };
        }
        const parent = path.dirname(dir);
        if (parent === dir) break;
        dir = parent;
      }
    } catch {
      // no package.json — treat as empty contributes (still activate)
    }
    return {
      shapes: [],
      commands: [],
      decorators: [],
      attributes: [],
    };
  }
}
