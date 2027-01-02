# Architecture

## The shape of it

```
browser ──► web (React SPA, Vite) ──/api──► server (Express 5) ──► LLM (OpenAI-compatible, DeepSeek by default)
                 │                               │               └─► Soniox (text-to-speech, optional)
                 │                               ├─ data/cedict.txt, data/kanjidic2.xml   (downloaded dictionaries)
                 │                               ├─ data/cache.sqlite                     (LLM results)
                 │                               ├─ data/bookmarks.sqlite                 (user data)
                 │                               └─ data/tts/*.mp3                        (audio)
                 └─ localStorage: zh.settings, zh.history
```

- **One server, one user.** There are no accounts: bookmarks are global to the server, and it's meant to sit behind a reverse proxy with basic auth when exposed. Settings and recent searches are per browser.
- **The server does everything that needs data or secrets:** the LLM, the dictionaries, the tokenizer, TTS, storage. The web never talks to a third party except Google Fonts.
- **The web is a static SPA.** It holds no server-side rendering; all state is in the URL, in memory and in `localStorage`. See [web.md](web.md).
- **The packages share TypeScript, not a runtime.** The web imports the server's types with `import type`, and one module (`server/src/readings.ts`) and the bopomofo library as code. See [Shared code](#shared-code) and [web-server.md](web-server.md).

## How a query becomes an entry

1. **The URL holds the query.** Submitting the prompt calls `navigate(q, kind?)` (`web/src/nav.ts`), which pushes `?q=…&k=…`. `EntryView` in `web/src/App.tsx` reacts to the route and calls `fetchEntry` (`web/src/api.ts`).
2. **`POST /api/query {q, kind?, refresh?}`.** The server trims and checks the query (`empty_query`, `query_too_long`).
3. **Classification** (`classify` in `server/src/index.ts`), skipped when `kind` is given:
   - a single Han character → `hanzi`, without the LLM;
   - an all-Han string found in CC-CEDICT → `word`, without the LLM;
   - anything else → the LLM picks one of `word | hanzi | zh_text | en_text | grammar | question` and may clean up the query (`Classification` in `schemas.ts`, `classifyPrompt` in `prompts.ts`). Cached.
4. **Local data** (`computeLocal`): CC-CEDICT entries and per-character readings for words and characters, jieba tokens with POS, pinyin and glosses for Chinese text. It needs no LLM, goes to the LLM as context, and is returned to the client alongside the entry.
5. **Base struct** (`getEntry`): the LLM fills the kind's base schema (`BASES[kind]`) through `generate()` (`server/src/llm.ts`): JSON mode, the JSON Schema in the prompt, zod validation, and the validation error sent back for up to 3 attempts. Cached.
6. **Script rows** for `word` and `hanzi`: simplified, traditional and Japanese spellings from CC-CEDICT, the kyūjitai→shinjitai table and KANJIDIC2 (`server/src/japanese.ts`).
7. **The response** is an `Entry`: `{ kind, query, local, base }`. The web stores it in its client cache, replaces the URL with the resolved kind and query (`replaceRoute`, no new history step) so back/forward return to the same view, and renders the kind's view from `web/src/entries/entries.tsx`.
8. **Sections**, one request each, when the user opens one or has pinned it: `POST /api/section {kind, query, section}`. The server rebuilds (from cache) the base entry, then asks the LLM for `SECTIONS[kind][section]` with the base entry as context. Cached. The *readings* section is partly computed: the syllables and tone changes come from the bopomofo library (`server/src/pronunciation.ts`), are given to the LLM as context, and are merged with its prose in the response.

While an entry is shown, every Chinese run in it goes through `<T>` (`web/src/components/Zh.tsx`), which segments it into clickable words with pinyin, fetching `/api/gloss` for tooltips and `/api/segment` when the browser can't segment Chinese. See [features.md](features.md#reading-help).

## Caching layers

| layer | where | key | cleared by |
|---|---|---|---|
| LLM results (classification, base, sections) | `server/data/cache.sqlite`, `cache.ts` | `v1\|base\|<kind>\|<schema hash>\|<query>` and similar | `npm run clear-cache [query]`, the ↻ buttons (`refresh`), bumping `CACHE_VERSION` in `server/src/index.ts` after changing prompts. Schema changes invalidate by themselves through the schema hash. |
| In-flight LLM calls | memory, `cache.ts` | same key | — (concurrent callers share one promise) |
| TTS audio | `server/data/tts/<sha1>.mp3`, `tts.ts` | model, voice, speed, input text | deleting the folder |
| Entries, sections, glosses, segments, info | memory, `web/src/api.ts` | `<kind or auto>\|<query>`, `<kind>\|<query>\|<section>`… | page reload; ↻ refreshes one entry and its sections |
| TTS responses | browser HTTP cache | `/api/tts?text=…&v=N` (`immutable`) | bumping `v` in `SpeakButton.tsx` |

## Storage

| file | contents | safe to delete? |
|---|---|---|
| `server/data/cedict.txt`, `kanjidic2.xml` | dictionaries, downloaded by `npm run fetch-data -w server` (`npm run setup`) | yes, download them again |
| `server/data/cache.sqlite` | LLM results | yes, they're regenerated (and billed) on demand |
| `server/data/bookmarks.sqlite` | bookmarks | **no**, it's user data |
| `server/data/tts/` | synthesized audio | yes |
| `localStorage` `zh.settings` | settings (`web/src/settings.ts`) | per browser |
| `localStorage` `zh.history` | the last 50 queries (`web/src/nav.ts`) | per browser |

`server/data/` is in `.gitignore`.

## Shared code

| what | from | used by the web as |
|---|---|---|
| Entry and section types (`Entry`, `Kind`, `Sections`, `Token`, `ScriptRow`…) | `server/src/schemas.ts` | `import type`, re-exported from `web/src/types.ts` |
| Error types (`ErrorCode`, `ErrorParams`, `Problem`) | `server/src/errors.ts` | `import type`, in `web/src/types.ts` and `api.ts` |
| Pinyin for running text (`readWords`) | `server/src/readings.ts` and `readingOverrides.ts` | real code, bundled by Vite into the web, so the tooltip and ruby pinyin match the server's tokenizer |
| The bopomofo library and its types | `server/vendor/bopomofo` (a dependency of both packages), `server/src/bopomofo.d.ts` (in the web's `tsconfig.json`) | real code, a lazily loaded chunk for the Zhuyin dialog, so its explanations come from the same parse as the server's syllables and tone changes |
| Re-parsing a readings row in context (`parseRow`) | `server/src/zhuyinContext.ts` | real code in the Zhuyin dialog, tested on the server (`zhuyinContext.test.ts`) |

Rules that keep this working:
- The web imports `schemas.ts` only as types. Importing it as a value would pull zod into the bundle; that's why `web/src/types.ts` keeps its own `KINDS` list.
- `errors.ts` imports nothing, so the web can depend on its types.
- `readings.ts` and `readingOverrides.ts` must stay runnable in a browser: no Node APIs, only `pinyin-pro`.
- `zhuyinContext.ts` must stay runnable in a browser too: it imports only types, and gets the bopomofo library as a parameter.

## Technology

| | server | web |
|---|---|---|
| language | TypeScript, run by `tsx` (no build) | TypeScript, built by Vite |
| framework | Express 5 | React 19, Tailwind 4 |
| storage | `node:sqlite` (`DatabaseSync`) | `localStorage` |
| LLM | `openai` SDK against any OpenAI-compatible endpoint | — |
| validation | zod 4 (also generates the JSON Schemas in prompts) | — |
| Chinese | `@node-rs/jieba`, `pinyin-pro`, `bopomofo` (git submodule), CC-CEDICT, KANJIDIC2, `kyujitai` | `Intl.Segmenter`, `pinyin-pro` via `readings.ts`, `bopomofo` (Zhuyin dialog) |
| TTS | `@soniox/node` | `<audio>` |
| i18n | — (codes only) | i18next, react-i18next |
| tests | `node --test` via `tsx --test src/*.test.ts` | typecheck only |
