import express, { type NextFunction, type Request, type Response } from "express";
import { pinyin } from "pinyin-pro";
import { addBookmark, listBookmarks, removeBookmark, type Bookmark } from "./bookmarks.ts";
import { cached } from "./cache.ts";
import { createHash } from "node:crypto";
import { z } from "zod";
import { hasWord, loadCedict, lookup, shortGloss } from "./cedict.ts";
import { loadKanjidic, scriptRow } from "./japanese.ts";
import { AppError, toProblem } from "./errors.ts";
import { generate, MODEL } from "./llm.ts";
import { speech, ttsEnabled } from "./tts.ts";
import { isAllHan, isHan, segment, tokenize, wordLocal } from "./nlp.ts";
import { basePrompt, classifyPrompt, sectionPrompt } from "./prompts.ts";
import { pronunciation, pronunciationFacts } from "./pronunciation.ts";
import { BASES, Classification, KINDS, SECTIONS, type Bases, type Entry, type Kind, type Local, type ScriptRow } from "./schemas.ts";

// Bump to invalidate cached LLM output after changing prompts. Schema changes are picked up
// automatically: each cache key includes a short hash of the schema it was generated with.
const CACHE_VERSION = "v1";
const PORT = Number(process.env.PORT ?? 8787);
const MAX_QUERY = 2000;
const MAX_TTS_TEXT = 500;

const t0 = Date.now();
const n = loadCedict();
console.log(`[cedict] ${n} entries loaded in ${Date.now() - t0}ms`);
const t1 = Date.now();
const k = loadKanjidic();
console.log(`[kanjidic] ${k} kanji loaded in ${Date.now() - t1}ms`);

const schemaTags = new WeakMap<z.ZodType, string>();
function schemaTag(schema: z.ZodType): string {
  let tag = schemaTags.get(schema);
  if (!tag) {
    tag = createHash("sha1").update(JSON.stringify(z.toJSONSchema(schema))).digest("hex").slice(0, 8);
    schemaTags.set(schema, tag);
  }
  return tag;
}

async function classify(q: string): Promise<{ kind: Kind; query: string }> {
  // Cheap deterministic cases first; only ambiguous input goes to the LLM.
  if (isAllHan(q) && [...q].length === 1) return { kind: "hanzi", query: q };
  if (isAllHan(q) && hasWord(q)) return { kind: "word", query: q };
  return cached(`${CACHE_VERSION}|classify|${q}`, () => generate(Classification, classifyPrompt(q)));
}

function computeLocal(kind: Kind, query: string): Local {
  switch (kind) {
    case "word":
    case "hanzi":
      return { word: wordLocal(query) };
    case "zh_text":
      return { tokens: tokenize(query) };
    default:
      return isHan(query) && [...query].length <= 8 ? { word: wordLocal(query) } : {};
  }
}

/**
 * Simplified / traditional / Japanese spellings. CC-CEDICT decides the traditional forms when
 * it knows the word (every distinct one, e.g. 发 → 發, 髮); otherwise the LLM's traditional form.
 */
function scriptRows(kind: "word" | "hanzi", query: string, base: Bases["word"] | Bases["hanzi"]): ScriptRow[] {
  const pairs = new Set(lookup(query).map((e) => `${e.simplified}|${e.traditional}`));
  if (pairs.size) {
    return [...pairs].slice(0, 4).map((pair) => {
      const [simplified, traditional] = pair.split("|");
      return scriptRow(simplified, traditional);
    });
  }
  const simplified = kind === "hanzi" ? (base as Bases["hanzi"]).char : (base as Bases["word"]).headword;
  // The LLM may list alternatives ("發/髮"); keep the first.
  const traditional = base.traditional.split(/[/,、，;\s]+/)[0] || simplified;
  return [scriptRow(simplified, traditional)];
}

async function getEntry(kind: Kind, query: string, refresh = false): Promise<Entry> {
  const local = computeLocal(kind, query);
  const base = await cached(
    `${CACHE_VERSION}|base|${kind}|${schemaTag(BASES[kind])}|${query}`,
    () => generate(BASES[kind], basePrompt(kind, query, local)),
    refresh,
  );
  if (kind === "word" || kind === "hanzi") local.scripts = scriptRows(kind, query, base as Bases["word"] | Bases["hanzi"]);
  return { kind, query, local, base } as Entry;
}

const app = express();
app.use(express.json());

const isKind = (k: unknown): k is Kind => typeof k === "string" && (KINDS as readonly string[]).includes(k);

app.post("/api/query", async (req, res) => {
  const q = String(req.body?.q ?? "").trim();
  if (!q) throw new AppError("empty_query");
  if (q.length > MAX_QUERY) throw new AppError("query_too_long", { params: { max: MAX_QUERY } });
  const forced = req.body?.kind;
  // A forced kind (from navigation or the kind picker) skips classification entirely,
  // so clicking a word inside an entry always opens a word entry.
  const { kind, query } = isKind(forced) ? { kind: forced, query: q } : await classify(q);
  res.json(await getEntry(kind, query, Boolean(req.body?.refresh)));
});

app.post("/api/section", async (req, res) => {
  const { kind, query, section, refresh } = req.body ?? {};
  if (!isKind(kind) || typeof query !== "string") throw new AppError("bad_request", { detail: "Expected a kind and a query." });
  const defs: Record<string, { schema: z.ZodType; instruction: string }> = SECTIONS[kind];
  const def = defs[section];
  if (!def) throw new AppError("bad_request", { detail: `Unknown section ${kind}/${section}.` });
  const entry = await getEntry(kind, query);
  // Readings: the syllables, the citation readings and the tone changes are computed; the LLM writes only the prose, told the facts.
  // The computed fields are spread last, so the LLM's answer can never replace them.
  const computed = section === "readings" ? pronunciation(query) : null;
  const data = await cached(
    `${CACHE_VERSION}|section|${kind}|${section}|${schemaTag(def.schema)}|${query}`,
    () => generate(def.schema, sectionPrompt(kind, query, def.instruction, entry.base, computed && pronunciationFacts(computed))),
    Boolean(refresh),
  );
  res.json(computed ? { ...(data as object), ...computed } : data);
});

// Bookmarks: each change answers with the whole list, so the client can resync from it.
app.get("/api/bookmarks", (_req, res) => {
  res.json(listBookmarks());
});

function parseBookmark(body: unknown): Bookmark {
  const { query, kind } = (body ?? {}) as { query?: unknown; kind?: unknown };
  if (typeof query !== "string" || !query.trim() || query.length > MAX_QUERY || !isKind(kind)) {
    throw new AppError("bad_request", { detail: "Expected a query and a kind." });
  }
  return { query, kind };
}

app.post("/api/bookmarks", (req, res) => {
  addBookmark(parseBookmark(req.body));
  res.json(listBookmarks());
});

app.delete("/api/bookmarks", (req, res) => {
  removeBookmark(parseBookmark(req.body));
  res.json(listBookmarks());
});

// Shown in the page footer; one model serves every query.
app.get("/api/info", (_req, res) => {
  res.json({ model: MODEL });
});

// Hover tooltips: dictionary-only, no LLM, so it can be called for any word on screen.
app.get("/api/gloss", (req, res) => {
  const w = String(req.query.w ?? "").slice(0, 32);
  res.json({ word: w, pinyin: pinyin(w), gloss: shortGloss(w) });
});

// Pronunciation audio (MP3). GET so the browser can play it straight from the URL.
app.get("/api/tts", async (req, res) => {
  const text = String(req.query.text ?? "").trim();
  if (!text || !isHan(text)) throw new AppError("bad_request", { detail: "The text must contain Chinese characters." });
  if (text.length > MAX_TTS_TEXT) throw new AppError("text_too_long", { params: { max: MAX_TTS_TEXT } });
  const audio = await speech(text);
  res.set({ "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=31536000, immutable" }).send(audio);
});

app.get("/api/tokenize", (req, res) => {
  res.json(tokenize(String(req.query.text ?? "").slice(0, 2000)));
});

// Word boundaries for many runs of Chinese at once: the web client batches every run on
// screen into one request when the browser can't segment Chinese itself.
app.post("/api/segment", (req, res) => {
  const runs = req.body?.runs;
  if (!Array.isArray(runs) || runs.length > 1000) throw new AppError("bad_request", { detail: "Expected at most 1000 runs." });
  res.json(runs.map((r) => segment(String(r).slice(0, 2000))));
});

app.use("/api", () => {
  throw new AppError("not_found");
});

// Every error is answered as a problem (errors.ts); the client shows its code's message.
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const problem = toProblem(err);
  if (problem.status >= 500) console.error(err);
  else console.warn(`[api] ${req.method} ${req.path}: ${problem.status} ${problem.code}${problem.detail ? ` (${problem.detail})` : ""}`);
  res.status(problem.status).type("application/problem+json").json(problem);
});

app.listen(PORT, () => console.log(`[server] http://localhost:${PORT}${ttsEnabled() ? "" : " (TTS off: SONIOX_API_KEY not set)"}`));
