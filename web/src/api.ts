import type { Entry, ErrorParams, Kind, Problem } from "./types.ts";

// Errors have a code that the UI translates (errorMessage in i18n.ts), never a message. The
// server's codes come in its problem responses (server/src/errors.ts); these are the failures
// that never reach it, or that it didn't answer.
interface ClientErrorParams {
  /** The request couldn't be sent: the server is down, or the device is offline. */
  network: Record<string, never>;
  /** An answer that isn't one of the server's problems, e.g. a reverse proxy's error page. */
  http: { status: number };
  /** The audio element failed although the server answered. */
  audio_failed: Record<string, never>;
  /** Anything thrown that isn't an ApiError. */
  unknown: Record<string, never>;
}

export type ApiErrorCode = keyof ErrorParams | keyof ClientErrorParams;

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly params?: Record<string, unknown>,
    /** Technical English detail, for the tooltip and the console; not for the message. */
    readonly detail?: string,
  ) {
    super(detail ?? code);
  }
}

/** The error a failed response stands for. */
export async function problemFrom(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => null)) as Partial<Problem> | null;
  return typeof body?.code === "string"
    ? new ApiError(body.code, body.params, body.detail)
    : new ApiError("http", { status: res.status });
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init).catch((err: unknown) => {
    throw new ApiError("network", undefined, String(err));
  });
  if (!res.ok) throw await problemFrom(res);
  return res.json() as Promise<T>;
}

const post = <T>(url: string, body: unknown, method = "POST") =>
  request<T>(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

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

// Word segmentation from the server (jieba), used only when the browser can't segment
// Chinese itself (see Zh.tsx). A page has one run of Chinese per sentence, label, pill...,
// and they all mount in the same render, so requests made in the same tick are sent
// together as one POST instead of dozens of GETs.
const segments = new Map<string, Promise<string[]>>();
const segmented = new Map<string, string[]>(); // resolved ones, readable synchronously
let pendingRuns: { run: string; resolve: (words: string[]) => void; reject: (err: unknown) => void }[] = [];

/** Already-fetched segmentation, so revisited text renders with words straight away. */
export function peekSegments(run: string): string[] | undefined {
  return segmented.get(run);
}

export function fetchSegments(run: string): Promise<string[]> {
  let p = segments.get(run);
  if (!p) {
    p = new Promise<string[]>((resolve, reject) => {
      if (!pendingRuns.length) setTimeout(flushSegments);
      pendingRuns.push({ run, resolve, reject });
    });
    p.then((words) => segmented.set(run, words), () => segments.delete(run));
    segments.set(run, p);
  }
  return p;
}

function flushSegments() {
  const batch = pendingRuns;
  pendingRuns = [];
  post<string[][]>("/api/segment", { runs: batch.map((b) => b.run) }).then(
    (res) => batch.forEach((b, i) => b.resolve(res[i])),
    (err) => batch.forEach((b) => b.reject(err)),
  );
}

export interface Info {
  model: string;
}

let info: Promise<Info> | undefined;

export function fetchInfo(): Promise<Info> {
  info ??= request<Info>("/api/info");
  return info;
}

export interface Bookmark {
  query: string;
  kind: Kind;
}

// Each call answers with the whole list, newest first.
export const fetchBookmarks = () => request<Bookmark[]>("/api/bookmarks");

export const addBookmark = (b: Bookmark) => post<Bookmark[]>("/api/bookmarks", b);
export const removeBookmark = (b: Bookmark) => post<Bookmark[]>("/api/bookmarks", b, "DELETE");

export function fetchGloss(word: string): Promise<Gloss> {
  let p = glosses.get(word);
  if (!p) {
    p = request<Gloss>(`/api/gloss?w=${encodeURIComponent(word)}`);
    glosses.set(word, p);
  }
  return p;
}
