import type { Entry, Kind } from "./types.ts";

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data as T;
}

// Client-side caches (the server also caches persistently). Keyed by promise so
// concurrent renders share one request, and back-navigation is instant.
const entries = new Map<string, Promise<Entry>>();
const sections = new Map<string, Promise<unknown>>();
const glosses = new Map<string, Promise<Gloss>>();

const entryKey = (q: string, kind?: Kind) => `${kind ?? "auto"}|${q}`;

export function peekEntry(q: string, kind?: Kind) {
  return entries.get(entryKey(q, kind));
}

export function fetchEntry(q: string, kind?: Kind, refresh = false): Promise<Entry> {
  const key = entryKey(q, kind);
  const hit = entries.get(key);
  if (hit && !refresh) return hit;
  const p = post<Entry>("/api/query", { q, kind, refresh }).then((e) => {
    // Also index under the resolved kind so navigating with an explicit kind hits the cache.
    entries.set(entryKey(e.query, e.kind), Promise.resolve(e));
    return e;
  });
  p.catch(() => entries.delete(key));
  entries.set(key, p);
  if (refresh) for (const k of sections.keys()) if (k.startsWith(`${kind}|${q}|`)) sections.delete(k);
  return p;
}

export function fetchSection<T>(kind: Kind, query: string, section: string, refresh = false): Promise<T> {
  const key = `${kind}|${query}|${section}`;
  const hit = sections.get(key);
  if (hit && !refresh) return hit as Promise<T>;
  const p = post<T>("/api/section", { kind, query, section, refresh });
  p.catch(() => sections.delete(key));
  sections.set(key, p);
  return p;
}

export interface Gloss {
  word: string;
  pinyin: string;
  gloss: string | null;
}

export function fetchGloss(word: string): Promise<Gloss> {
  let p = glosses.get(word);
  if (!p) {
    p = fetch(`/api/gloss?w=${encodeURIComponent(word)}`).then((r) => r.json());
    glosses.set(word, p);
  }
  return p;
}
