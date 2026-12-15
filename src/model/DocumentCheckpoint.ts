import { Document } from "./Document";

/**
 * Capture document-owned state in place so history closures retain their objects.
 * Supports ordinary own fields, arrays, Map, Set and Date, including cycles.
 * Prototypes, external resources and ECMAScript #private fields are outside this
 * synchronous document transaction. Plugins must keep editable state in model fields.
 */
export function checkpointDocument(doc: Document): () => void {
  const restorers: Array<() => void> = [];
  const seen = new Set<object>();
  const visit = (value: unknown): void => {
    if (value === null || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    const target = value as object;
    if (target instanceof Map) {
      const entries = [...target.entries()];
      restorers.push(() => { target.clear(); entries.forEach(([k, v]) => target.set(k, v)); });
      entries.forEach(([k, v]) => { visit(k); visit(v); });
    } else if (target instanceof Set) {
      const entries = [...target.values()];
      restorers.push(() => { target.clear(); entries.forEach(v => target.add(v)); });
      entries.forEach(visit);
    } else if (target instanceof Date) {
      const time = target.getTime();
      restorers.push(() => target.setTime(time));
    } else if (!Array.isArray(target)) {
      const ctor = Object.getPrototypeOf(target)?.constructor;
      if (ctor && ctor !== Object && Function.prototype.toString.call(ctor).includes("[native code]")) {
        throw new Error("unsupported document state in attribute transaction");
      }
    }
    const descriptors = Object.getOwnPropertyDescriptors(target);
    const keys = new Set(Reflect.ownKeys(descriptors));
    restorers.push(() => {
      for (const key of Reflect.ownKeys(target)) {
        if (!keys.has(key)) Reflect.deleteProperty(target, key);
      }
      Object.defineProperties(target, descriptors);
    });
    for (const key of Reflect.ownKeys(descriptors)) {
      const descriptor = Object.getOwnPropertyDescriptor(target, key)!;
      if ("value" in descriptor) visit(descriptor.value);
    }
  };
  visit(doc);
  return () => { for (const restore of restorers) restore(); };
}
