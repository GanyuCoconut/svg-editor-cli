import { ExtensionRegistry } from "./ExtensionRegistry";
import {
  AttributeHandler,
  CommandContribution,
  PluginContext,
  PluginRegistrationSnapshot,
  ShapeProvider,
  TreeDecorator,
} from "./types";

export class PluginContextImpl implements PluginContext {
  constructor(private readonly registry: ExtensionRegistry) {}

  registerShape(provider: ShapeProvider): void {
    this.registry.registerShape(provider);
  }

  registerCommand(command: CommandContribution): void {
    this.registry.registerCommand(command);
  }

  registerTreeDecorator(decorator: TreeDecorator): void {
    this.registry.registerTreeDecorator(decorator);
  }

  registerAttributeHandler(handler: AttributeHandler): void {
    this.registry.registerAttributeHandler(handler);
  }

  listRegistrations(): PluginRegistrationSnapshot {
    return this.registry.snapshot();
  }
}
