import { useSyncExternalStore } from "react";
import type { Kind } from "./types.ts";

// The current prompt lives in the URL (?q=...&k=...), so browser back/forward walk the
// navigation stack and every entry is linkable.
export interface Route {
  q: string;
  kind?: Kind;
}

const listeners = new Set<() => void>();
let current = read();

function read(): Route {
  const p = new URLSearchParams(location.search);
  return { q: p.get("q") ?? "", kind: (p.get("k") as Kind) || undefined };
}

function emit() {
  current = read();
  listeners.forEach((l) => l());
}

window.addEventListener("popstate", emit);

function url({ q, kind }: Route) {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (kind) p.set("k", kind);
  const s = p.toString();
  return s ? `?${s}` : location.pathname;
}

export function navigate(q: string, kind?: Kind) {
  q = q.trim();
  if (q === current.q && kind === current.kind) return;
  history.pushState(null, "", url({ q, kind }));
  emit();
  window.scrollTo({ top: 0 });
  addHistory(q);
}

/** Pin the resolved kind into the URL without adding a history step. */
export function replaceRoute(route: Route) {
  history.replaceState(null, "", url(route));
  emit();
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => current,
  );
}

/** Navigate to a Chinese word with the right forced kind. */
export function openWord(word: string) {
  navigate(word, [...word].length === 1 ? "hanzi" : "word");
}

// --- recent searches (per browser) ---

const HISTORY_KEY = "zh.history";

export function getHistory(): string[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function addHistory(q: string) {
  if (!q) return;
  try {
    const h = [q, ...getHistory().filter((x) => x !== q)].slice(0, 50);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(h));
  } catch {
    /* storage unavailable */
  }
}
