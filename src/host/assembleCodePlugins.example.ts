/**
 * EXAMPLE only — Part 5 copies this pattern into createApp({ codePlugins: [...] })
 * or a dedicated assembleCodePlugins.ts used by a demo entry.
 *
 * import stats from "../../plugins/command-stats";
 * import dir from "../../plugins/command-dir";
 * import box from "../../plugins/shape-box";
 * import star from "../../plugins/tree-modified-star";
 *
 * export const demoCodePlugins = [
 *   { plugin: stats, contributes: { commands: ["stats"] } },
 *   { plugin: dir, contributes: { commands: ["dir"] } },
 *   { plugin: box, contributes: { shapes: ["box"], decorators: ["box-type-label"], attributes: ["box-attributes"] } },
 *   { plugin: star, contributes: { decorators: ["modified-star"] } },
 * ];
 */
export {};
