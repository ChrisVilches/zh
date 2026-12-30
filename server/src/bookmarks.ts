import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import type { Kind } from "./schemas.ts";

// Bookmarked entries, each a query with the kind it's shown as. They're user data, so they
// live in their own file rather than next to the cache, which is safe to delete.
const here = path.dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(path.join(here, "..", "data", "bookmarks.sqlite"));
db.exec(`CREATE TABLE IF NOT EXISTS bookmarks (query TEXT NOT NULL, kind TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (query, kind))`);

export interface Bookmark {
  query: string;
  kind: Kind;
}

const listStmt = db.prepare("SELECT query, kind FROM bookmarks ORDER BY created DESC");
// Re-bookmarking keeps the original position.
const addStmt = db.prepare("INSERT OR IGNORE INTO bookmarks (query, kind, created) VALUES (?, ?, ?)");
const delStmt = db.prepare("DELETE FROM bookmarks WHERE query = ? AND kind = ?");

/** Newest first. */
export function listBookmarks(): Bookmark[] {
  return listStmt.all() as unknown as Bookmark[];
}

export function addBookmark({ query, kind }: Bookmark) {
  addStmt.run(query, kind, Date.now());
}

export function removeBookmark({ query, kind }: Bookmark) {
  delStmt.run(query, kind);
}
