import {
  AttributeHandler,
  CommandContribution,
  PluginRegistrationSnapshot,
  ShapeProvider,
  TreeDecorator,
} from "./types";

/**
 * Kernel-side stores for the four extension points.
 * Host/assembly owns the instance; plugins never import a global singleton.
 */
export class ExtensionRegistry {
  private readonly shapes = new Map<string, ShapeProvider>();
  private readonly commands = new Map<string, CommandContribution>();
  private readonly decorators: TreeDecorator[] = [];
  private readonly decoratorNames = new Set<string>();
  private readonly attributes: AttributeHandler[] = [];
  private readonly attributeNames = new Set<string>();

  /** Staging buffers used while activating one plugin (rollback on failure). */
  private staging: {
    shapes: string[];
    commands: string[];
    decorators: string[];
    attributes: string[];
  } | null = null;

  beginStaging(): void {
    if (this.staging) throw new Error("plugin activation already in progress");
    this.staging = {
      shapes: [],
      commands: [],
      decorators: [],
      attributes: [],
    };
  }

  commitStaging(): void {
    this.staging = null;
  }

  rollbackStaging(): void {
    if (!this.staging) return;
    for (const name of this.staging.shapes) this.shapes.delete(name);
    for (const name of this.staging.commands) this.commands.delete(name);
    for (const name of [...this.staging.decorators].reverse()) {
      const idx = this.decorators.findIndex((d) => d.name === name);
      if (idx >= 0) this.decorators.splice(idx, 1);
      this.decoratorNames.delete(name);
    }
    for (const name of [...this.staging.attributes].reverse()) {
      const idx = this.attributes.findIndex((h) => h.name === name);
      if (idx >= 0) this.attributes.splice(idx, 1);
      this.attributeNames.delete(name);
    }
    this.staging = null;
  }

  registerShape(provider: ShapeProvider): void {
    if (this.shapes.has(provider.typeName)) {
      throw new Error(
        `duplicate registration: shapes/${provider.typeName}`
      );
    }
    this.shapes.set(provider.typeName, provider);
    this.staging?.shapes.push(provider.typeName);
  }

  registerCommand(command: CommandContribution): void {
    if (this.commands.has(command.name)) {
      throw new Error(`duplicate registration: commands/${command.name}`);
    }
    this.commands.set(command.name, command);
    this.staging?.commands.push(command.name);
  }

  registerTreeDecorator(decorator: TreeDecorator): void {
    if (this.decoratorNames.has(decorator.name)) {
      throw new Error(
        `duplicate registration: decorators/${decorator.name}`
      );
    }
    this.decorators.push(decorator);
    this.decoratorNames.add(decorator.name);
    this.staging?.decorators.push(decorator.name);
  }

  registerAttributeHandler(handler: AttributeHandler): void {
    if (this.attributeNames.has(handler.name)) {
      throw new Error(
        `duplicate registration: attributes/${handler.name}`
      );
    }
    this.attributes.push(handler);
    this.attributeNames.add(handler.name);
    this.staging?.attributes.push(handler.name);
  }

  getShape(typeName: string): ShapeProvider | undefined {
    return this.shapes.get(typeName);
  }

  getCommand(name: string): CommandContribution | undefined {
    return this.commands.get(name);
  }

  listCommands(): CommandContribution[] {
    return [...this.commands.values()];
  }

  listTreeDecorators(): TreeDecorator[] {
    return [...this.decorators];
  }

  listAttributeHandlers(): AttributeHandler[] {
    return [...this.attributes];
  }

  /** All shape providers (for SVG read-back probes). */
  listShapeProviders(): ShapeProvider[] {
    return [...this.shapes.values()];
  }

  snapshot(): PluginRegistrationSnapshot {
    return {
      shapes: [...this.shapes.keys()].sort(),
      commands: [...this.commands.keys()].sort(),
      decorators: [...this.decoratorNames].sort(),
      attributes: [...this.attributeNames].sort(),
    };
  }

  /**
   * Names registered since beginStaging (for contributes mismatch checks).
   * Only valid while staging is active — call before commit/rollback.
   */
  stagingSnapshot(): PluginRegistrationSnapshot {
    if (!this.staging) {
      return { shapes: [], commands: [], decorators: [], attributes: [] };
    }
    return {
      shapes: [...this.staging.shapes].sort(),
      commands: [...this.staging.commands].sort(),
      decorators: [...this.staging.decorators].sort(),
      attributes: [...this.staging.attributes].sort(),
    };
  }
}
