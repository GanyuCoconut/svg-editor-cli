import { Shape } from "../../model/Shape";
import { SvgPlugin } from "../../plugin/types";

const plugin: SvgPlugin = {
  name: "@svgframe/plugin-command-stats",
  activate(ctx) {
    ctx.registerCommand({
      name: "stats",
      helpLine: "stats                                 count shapes on canvas",
      isEdit: false,
      clearsHistory: false,
      requiresDocument: true,
      build(editor, args) {
        if (args.length) throw new Error("usage: stats");
        return {
          name: "stats",
          isEdit: false,
          clearsHistory: false,
          execute() {
            const counts = new Map<string, number>();
            let total = 0;
            let containers = 0;
            const visit = (shape: Shape): void => {
              if (shape.isContainer()) {
                containers++;
                shape.getChildren().forEach(visit);
              } else {
                counts.set(shape.typeName, (counts.get(shape.typeName) ?? 0) + 1);
                total++;
              }
            };
            editor.requireDocument().getRoot().getChildren().forEach(visit);
            return [
              ...Array.from(counts, ([type, count]) => `${type}: ${count}`),
              `(total ${total}, containers ${containers})`,
            ].join("  ");
          },
          undo: () => "",
        };
      },
    });
  },
};

export default plugin;
