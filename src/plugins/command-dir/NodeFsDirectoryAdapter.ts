import { readdirSync } from "fs";
import { DirectoryEntry, DirectoryListingPort } from "./DirectoryListingPort";

export class NodeFsDirectoryAdapter implements DirectoryListingPort {
  list(path: string): DirectoryEntry[] {
    // Dirents classify entries without following symlinks (including dangling ones).
    return readdirSync(path, { withFileTypes: true }).map(entry => ({
      name: entry.name,
      kind: entry.isDirectory() ? "dir" : entry.isFile() ? "file" : "other",
    }));
  }
}
