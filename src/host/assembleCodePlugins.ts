import type { CodePlugin } from "./createApp";

async function star(): Promise<CodePlugin[]> {
  const { default: plugin } = await import("../plugins/tree-modified-star");
  return [{ plugin, contributes: { decorators: ["modified-star"] } }];
}

async function boxStar(): Promise<CodePlugin[]> {
  const { default: box } = await import("../plugins/shape-box");
  return [{ plugin: box, contributes: {
    shapes: ["box"], decorators: ["box-type-label"], attributes: ["box-attributes"],
  } }, ...await star()];
}

async function all(): Promise<CodePlugin[]> {
  const { default: stats } = await import("../plugins/command-stats");
  const { default: dir } = await import("../plugins/command-dir");
  const { default: box } = await import("../plugins/shape-box");
  return [
    { plugin: stats, contributes: { commands: ["stats"] } },
    { plugin: dir, contributes: { commands: ["dir"] } },
    {
      plugin: box,
      contributes: {
        shapes: ["box"], decorators: ["box-type-label"], attributes: ["box-attributes"],
      },
    },
    ...await star(),
  ];
}

/** Only the explicit --code entry imports this composition root. */
export const profiles: Record<string, () => Promise<CodePlugin[]>> = {
  default: async () => [],
  star,
  "box-star": boxStar,
  all,
};
