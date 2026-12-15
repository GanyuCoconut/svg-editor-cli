import { SvgPlugin } from "../../plugin/types";
import { DirCommand } from "./DirCommand";
import { DirectoryListingPort } from "./DirectoryListingPort";
import { NodeFsDirectoryAdapter } from "./NodeFsDirectoryAdapter";

/** Both assembly paths use this plugin; tests can supply a filesystem substitute. */
export function createDirPlugin(directory: DirectoryListingPort): SvgPlugin {
  return {
    name: "@svgframe/plugin-command-dir",
    activate(ctx) {
      ctx.registerCommand({
        name: "dir",
        helpLine: "dir                                   list current directory",
        isEdit: false,
        clearsHistory: false,
        requiresDocument: false,
        build(_editor, args) {
          if (args.length) throw new Error("usage: dir");
          return new DirCommand(directory);
        },
      });
    },
  };
}

export default createDirPlugin(new NodeFsDirectoryAdapter());
