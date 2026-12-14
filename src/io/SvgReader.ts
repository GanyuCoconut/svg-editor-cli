import { XMLParser } from "fast-xml-parser";
import { Document } from "../model/Document";
import { Group } from "../model/Group";
import { Shape } from "../model/Shape";
import { ExtensionRegistry } from "../plugin/ExtensionRegistry";

export interface ReadResult {
  document: Document;
  warnings: string[];
}

export class SvgReader {
  private warnings: string[] = [];
  private doc!: Document;

  constructor(private readonly extensions?: ExtensionRegistry) {}

  read(xml: string): ReadResult {
    this.warnings = [];
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
      textNodeName: "#text",
      preserveOrder: true,
      trimValues: true,
    });
    const ordered = parser.parse(xml) as Array<Record<string, unknown>>;
    const svgEntry = ordered.find((e) =>
      Object.prototype.hasOwnProperty.call(e, "svg")
    );
    if (!svgEntry) {
      throw new Error("cannot read file: invalid svg");
    }
    const svgChildren = svgEntry["svg"] as Array<Record<string, unknown>>;
    const svgAttrs = (svgEntry[":@"] as Record<string, string>) ?? {};
    const width = Number(svgAttrs["@_width"] ?? 800);
    const height = Number(svgAttrs["@_height"] ?? 600);
    this.doc = new Document(width, height);

    for (const child of svgChildren) {
      const shape = this.parseOrderedNode(child);
      if (shape) {
        this.doc.registerTree(shape);
        this.doc.getRoot().addChild(shape);
      }
    }
    return { document: this.doc, warnings: this.warnings };
  }

  private parseOrderedNode(node: Record<string, unknown>): Shape | null {
    const tag = Object.keys(node).find((k) => k !== ":@");
    if (!tag || tag === "#text") return null;
    const children = (node[tag] as Array<Record<string, unknown>>) ?? [];
    const rawAttrs = (node[":@"] as Record<string, string>) ?? {};
    const attrs: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawAttrs)) {
      attrs[k.replace(/^@_/, "")] = String(v);
    }

    let id = attrs.id;
    if (!id) {
      id = this.doc.allocateId(tag);
      this.warnings.push(`warning: assigned id ${id} to unnamed <${tag}>`);
    }

    const childShapes: Shape[] = [];
    let textContent = "";
    for (const child of children) {
      if (Object.prototype.hasOwnProperty.call(child, "#text")) {
        textContent += String(child["#text"] ?? "");
        continue;
      }
      const s = this.parseOrderedNode(child);
      if (s) childShapes.push(s);
    }

    if (this.extensions) {
      // Prefer providers that match data-kind / tag via fromSvg.
      // Probe non-"g" providers first so box can claim <g data-kind="box">.
      const providers = this.extensions.listShapeProviders();
      const ordered = [
        ...providers.filter((p) => p.typeName !== "g"),
        ...providers.filter((p) => p.typeName === "g"),
      ];
      for (const p of ordered) {
        if (!p.fromSvg) continue;
        const shaped = p.fromSvg(tag, id, attrs, childShapes, textContent);
        if (shaped) return shaped;
      }
    }

    // Fallback without registry (should not happen in normal createApp path)
    if (tag === "g") {
      const g = new Group(id);
      for (const c of childShapes) g.addChild(c);
      return g;
    }
    return null;
  }
}
