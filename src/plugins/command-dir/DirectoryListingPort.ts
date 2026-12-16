export interface DirectoryEntry {
  name: string;
  kind: "dir" | "file" | "other";
}

/** The command's filesystem boundary; implementations may throw on read failure. */
export interface DirectoryListingPort {
  list(path: string): DirectoryEntry[];
}
