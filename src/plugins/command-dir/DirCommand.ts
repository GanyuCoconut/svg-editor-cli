import { ICommand } from "../../commands/ICommand";
import { DirectoryListingPort } from "./DirectoryListingPort";

export class DirCommand implements ICommand {
  readonly name = "dir";
  readonly isEdit = false;
  readonly clearsHistory = false;

  constructor(private readonly directory: DirectoryListingPort) {}

  execute(): string {
    const path = process.cwd();
    try {
      const entries = this.directory.list(path)
        .filter(entry => entry.name !== "." && entry.name !== "..")
        .sort((a, b) => {
          const group = Number(b.kind === "dir") - Number(a.kind === "dir");
          return group || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
        });
      return entries.length
        ? entries.map(entry => `[${entry.kind === "dir" ? "DIR" : "FILE"}]  ${entry.name}`).join("\n")
        : "(empty directory)";
    } catch {
      // The REPL adds the shared "error: " prefix, just as for built-in commands.
      throw new Error(`cannot read directory: ${path}`);
    }
  }

  undo(): string {
    return "";
  }
}
