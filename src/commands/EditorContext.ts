import { Document } from "../model/Document";
import { ShapeFactory } from "../factory/ShapeFactory";
import { ExtensionRegistry } from "../plugin/ExtensionRegistry";
import { History } from "./History";

/** Shared runtime state for all commands. */
export class EditorContext {
  document: Document | null = null;
  readonly history = new History();
  readonly factory: ShapeFactory;
  readonly extensions: ExtensionRegistry;

  constructor(extensions: ExtensionRegistry) {
    this.extensions = extensions;
    this.factory = new ShapeFactory(extensions);
  }

  requireDocument(): Document {
    if (!this.document) {
      throw new Error("no document. use 'init' or 'read' first");
    }
    return this.document;
  }
}
