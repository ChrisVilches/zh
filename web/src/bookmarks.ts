import { useSyncExternalStore } from "react";
import { addBookmark, fetchBookmarks, removeBookmark, type Bookmark } from "./api.ts";
import type { Kind } from "./types.ts";

// Bookmarks live on the server, so every device sees the same list. This keeps a copy for
// the UI, loaded on first use and updated optimistically.
let bookmarks: Bookmark[] | undefined;
let loading = false;
let lastToggle = 0;
const listeners = new Set<() => void>();

function set(next: Bookmark[]) {
  bookmarks = next;
  listeners.forEach((l) => l());
}

function load() {
  if (loading) return;
  loading = true;
  fetchBookmarks()
    .then(set, () => set(bookmarks ?? []))
    .finally(() => (loading = false));
}

export const isBookmarked = (list: Bookmark[] | undefined, query: string, kind: Kind) =>
  !!list?.some((b) => b.query === query && b.kind === kind);

export function toggleBookmark(query: string, kind: Kind) {
  const b = { query, kind };
  const on = isBookmarked(bookmarks, query, kind);
  const others = (bookmarks ?? []).filter((x) => !(x.query === query && x.kind === kind));
  set(on ? others : [b, ...others]);
  // The server's answer is the source of truth, unless a later toggle is still on its way;
  // if the request fails, fetch the list again.
  const id = ++lastToggle;
  (on ? removeBookmark(b) : addBookmark(b)).then((list) => id === lastToggle && set(list), load);
}

/** The bookmarks, newest first, or undefined until they've loaded. */
export function useBookmarks(): Bookmark[] | undefined {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      if (!bookmarks) load();
      return () => listeners.delete(l);
    },
    () => bookmarks,
  );
}
