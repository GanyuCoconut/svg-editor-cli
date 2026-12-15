import { Document } from "../model/Document";
import { Shape } from "../model/Shape";
import { CreateParams } from "../factory/ShapeFactory";
import { EditorContext } from "../commands/EditorContext";
import { ICommand } from "../commands/ICommand";

/** One registered shape type (kernel depends on this interface only). */
export interface ShapeProvider {
  /** Registration name and create type, e.g. "rect" or "box". */
  readonly typeName: string;
  create(params: CreateParams): Shape;
  /**
   * Optional SVG read-back. Return a shape to claim this node; return null to skip.
   * For composite kinds, match attrs["data-kind"] (e.g. "box").
   */
  fromSvg?(
    tag: string,
    id: string,
    attrs: Record<string, string>,
    children: Shape[],
    textContent?: string
  ): Shape | null;
  /** Optional success line after create; default is `<type>#<id> created`. */
  formatCreated?(shape: Shape, containerId?: string): string;
  /** Optional container move/undo line. dx/dy are the delta applied by this call. */
  formatMoved?(shape: Shape, dx: number, dy: number, undo: boolean): string;
}

/**
 * Snapshot returned by AttributeHandler.apply so SetCommand can undo
 * the whole set as one history unit (even if multiple children changed).
 */
export interface AttributeMutation {
  /** Human-readable success line for execute. */
  readonly message: string;
  /** Restore document to pre-apply state. Must not push history. */
  undo(): void;
}

/** Domain semantics for set <id> <attr> <value> on specific shapes. */
export interface AttributeHandler {
  /** Stable registration name, e.g. "box-attributes". */
  readonly name: string;
  /** Must not modify the document. */
  handles(doc: Document, shapeId: string, attr: string): boolean;
  /**
   * Apply one synchronous mutation. SetCommand restores document-owned state
   * if this throws before returning. Return undo for the entire successful edit.
   * Editable state uses own model fields, arrays, Map, Set or Date.
   * External side effects and ECMAScript #private state are outside rollback.
   */
  apply(
    doc: Document,
    shapeId: string,
    attr: string,
    value: string
  ): AttributeMutation;
}

/** Appends suffix labels to a tree line without changing TreePrinter core. */
export interface TreeDecorator {
  /** Stable registration name, e.g. "modified-star" or "box-type-label". */
  readonly name: string;
  /**
   * Return extra suffix text (may be empty). Kernel concatenates all suffixes
   * in registration order, each prefixed by a single space when non-empty.
   * @param shape null when decorating the root "svg (WxH)" line
   */
  decorate(args: {
    doc: Document;
    shape: Shape | null;
    baseLine: string;
  }): string;
}

/** Plugin-supplied command (stats, dir, …). */
export interface CommandContribution {
  readonly name: string;
  /** One help line shown by `help` (without leading spaces). */
  readonly helpLine: string;
  readonly isEdit: boolean;
  readonly clearsHistory: boolean;
  /** If false, command may run before init/read (e.g. dir). */
  readonly requiresDocument: boolean;
  build(ctx: EditorContext, args: string[]): ICommand;
}

/** What a plugin may register during activate. */
export interface PluginContext {
  registerShape(provider: ShapeProvider): void;
  registerCommand(command: CommandContribution): void;
  registerTreeDecorator(decorator: TreeDecorator): void;
  registerAttributeHandler(handler: AttributeHandler): void;
  /** Read-only view of names registered in the current (possibly staged) session. */
  listRegistrations(): PluginRegistrationSnapshot;
}

export interface PluginRegistrationSnapshot {
  shapes: string[];
  commands: string[];
  decorators: string[];
  attributes: string[];
}

/**
 * Plugin module contract for both code assembly and config assembly.
 * Default export must be an object implementing this interface.
 */
export interface SvgPlugin {
  readonly name: string;
  activate(ctx: PluginContext): void;
}

/** package.json / contributes declaration used by the config loader. */
export interface PluginContributes {
  shapes?: string[];
  commands?: string[];
  decorators?: string[];
  attributes?: string[];
}

export interface PluginConfigEntry {
  module: string;
  enabled?: boolean;
  options?: Record<string, unknown>;
}

export interface PluginsFile {
  plugins: PluginConfigEntry[];
}
