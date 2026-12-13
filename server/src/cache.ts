import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

// Persistent cache for LLM results so revisiting a query (or going back) is instant and free.
const here = path.dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(path.join(here, "..", "data", "cache.sqlite"));
db.exec(`CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, value TEXT NOT NULL, created INTEGER NOT NULL)`);

const getStmt = db.prepare("SELECT value FROM cache WHERE key = ?");
const putStmt = db.prepare("INSERT OR REPLACE INTO cache (key, value, created) VALUES (?, ?, ?)");
const delStmt = db.prepare("DELETE FROM cache WHERE key = ?");

const inflight = new Map<string, Promise<unknown>>();

/** Returns the cached value for `key`, or computes it once (concurrent callers share the promise). */
export async function cached<T>(key: string, compute: () => Promise<T>, refresh = false): Promise<T> {
  if (refresh) delStmt.run(key);
  else {
    const row = getStmt.get(key) as { value: string } | undefined;
    if (row) return JSON.parse(row.value) as T;
  }
  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;
  const p = compute()
    .then((value) => {
      putStmt.run(key, JSON.stringify(value), Date.now());
      return value;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/**
 * Deletes cached entries and returns how many were removed. With `query`, only that
 * query's entries go (its classification, base entries for every kind, and sections),
 * since every key ends in `|<query>`.
 */
export function clearCache(query?: string): number {
  if (query === undefined) return Number(db.prepare("DELETE FROM cache").run().changes);
  const keys = (db.prepare("SELECT key FROM cache").all() as { key: string }[])
    .map((r) => r.key)
    .filter((k) => k.endsWith(`|${query}`));
  for (const k of keys) delStmt.run(k);
  return keys.length;
}
