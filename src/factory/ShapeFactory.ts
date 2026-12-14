import { ExtensionRegistry } from "../plugin/ExtensionRegistry";
import { Shape } from "../model/Shape";

export interface CreateParams {
  id: string;
  nums: number[];
  color?: string;
  text?: string;
  /** Remaining non-numeric tokens after nums (plugin-defined). */
  extras?: string[];
}

/**
 * Thin façade over ShapeProvider registrations.
 * Name→type dispatch lives in providers registered on the extension registry.
 */
export class ShapeFactory {
  constructor(private readonly extensions: ExtensionRegistry) {}

  create(type: string, params: CreateParams): Shape {
    const provider = this.extensions.getShape(type);
    if (!provider) {
      throw new Error(
        `unknown shape type: ${type} (is the plugin loaded?)`
      );
    }
    return provider.create(params);
  }
}
