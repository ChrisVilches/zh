# Web and server

The web and the server are separate npm workspaces (`web/`, `server/`) that run as separate processes and talk only over HTTP under `/api`. This document is the contract between them.

## How the web reaches the server

- **Development:** `npm run dev` starts both (`concurrently`). Vite serves the web on `:5173` and proxies `/api` to `http://localhost:8787` (`web/vite.config.ts`). The server's port is `PORT` (default 8787).
- **Production:** `npm run build -w web` writes `web/dist/`. The server doesn't serve static files, so whatever hosts the app (a reverse proxy; the deployment isn't in this repository) serves `web/dist/` and forwards `/api` to the server on the same origin. All URLs in the web are relative (`/api/...`), so they must share the origin. The proxy may add basic auth; the web's manifest is fetched with credentials so it passes it.
- There is no CORS, no auth and no API versioning. The server trusts whoever reaches it.

## Shared types

The web imports the server's types directly, so the two can't drift without failing `npm run typecheck -w web`:
- `web/src/types.ts` re-exports `Entry`, `Kind`, `Sections`, `SectionName`, `Token`, `DictEntry`, `CharLocal`, `KanjiInfo`, `ScriptRow` from `server/src/schemas.ts`, and `ErrorCode`, `ErrorParams`, `Problem` from `server/src/errors.ts`. Always `import type`.
- `EntryOf<K>` narrows `Entry` to one kind; each entry view takes one.
- Section views are typed by `Sections[kind][section]`, which is inferred from the zod schemas in `SECTIONS`.
- `web/src/components/Zh.tsx` imports `readWords` from `server/src/readings.ts` as code (see [architecture.md](architecture.md#shared-code)).

So changing a schema in `server/src/schemas.ts` changes the web's types at once: fix the views it breaks in the same change.

## The client side

Every call goes through `request`/`post` in `web/src/api.ts` (see [conventions.md](conventions.md#client-rules)). The one exception is audio: `SpeakButton` plays `/api/tts` through an `<audio>` element, and on failure fetches the same URL to read the problem with `problemFrom`.

`api.ts` also keeps the client caches: entries, sections, glosses and segments are memoized as promises, so concurrent renders share one request and going back is instant. A failed request is removed from its cache so it can be retried.

## Endpoints

All bodies are JSON. Every error is a problem (below).

| method and path | request | response | notes |
|---|---|---|---|
| `POST /api/query` | `{ q: string, kind?: Kind, refresh?: boolean }` | `Entry` = `{ kind, query, local, base }` | `kind` skips classification. `query` in the answer may differ from `q` (the LLM cleans it up); the web then replaces the URL. `refresh` regenerates the base struct. Errors: `empty_query`, `query_too_long {max}`, `llm_*`. Client: `fetchEntry`. |
| `POST /api/section` | `{ kind: Kind, query: string, section: string, refresh?: boolean }` | `Sections[kind][section]` | `query` is the entry's resolved query. An unknown kind or section is `bad_request`. The *readings* section's `syllables` (each with `numbered`, its pinyin with a tone number, and `reading`, the index of the citation reading it comes from, so the web can parse it again with its neighbours) , `citations` (`{ pinyin, gloss }[]`, each citation reading with tone marks and a short CC-CEDICT gloss or `null`, indexed by `reading`) and `tone_sandhi` (`{ id, syllables, text }[]`, the library's note id, the syllables it's about and its text) are computed by the server, the rest by the LLM. Client: `fetchSection`, used by `<Section>`. |
| `GET /api/bookmarks` | — | `Bookmark[]`, newest first | `Bookmark = { query, kind }`. Client: `fetchBookmarks`, via `web/src/bookmarks.ts`. |
| `POST /api/bookmarks` | `Bookmark` | the whole list | Adding one that exists keeps its position. |
| `DELETE /api/bookmarks` | `Bookmark` | the whole list | |
| `GET /api/info` | — | `{ model: string }` | The model name for the footer. Client: `fetchInfo`. |
| `GET /api/gloss?w=` | word (cut to 32 chars) | `{ word, pinyin, gloss: string \| null }` | Dictionary only, no LLM, for hover tooltips. Client: `fetchGloss`. |
| `POST /api/segment` | `{ runs: string[] }` (≤ 1000, each cut to 2000 chars) | `string[][]`, one word list per run | jieba word boundaries, used only when the browser's `Intl.Segmenter` can't split Chinese. The client batches every run requested in the same tick into one call. Client: `fetchSegments`. |
| `GET /api/tts?text=` | Chinese text (≤ 500 chars) | `audio/mpeg`, cached `immutable` for a year | Errors: `bad_request` (no Han characters), `text_too_long {max}`, `tts_unavailable` (no `SONIOX_API_KEY`), `tts_failed`. The web adds `&v=N`; bump it in `SpeakButton.tsx` when the audio changes. |
| `GET /api/tokenize?text=` | text (cut to 2000 chars) | `Token[]` | jieba tokens with POS, pinyin and gloss. The web doesn't call it (tokens come inside `zh_text` entries); it's there for debugging. |
| anything else under `/api` | | | `not_found` |

## Errors

The server never sends text meant for the user. Each error is an RFC 9457 problem with `Content-Type: application/problem+json`:

```json
{ "status": 400, "code": "query_too_long", "params": { "max": 2000 }, "detail": "optional English technical detail" }
```

- The codes and their params are `ErrorParams` in `server/src/errors.ts`; their default statuses are `STATUS`.
- The web turns a failed response into an `ApiError` (`problemFrom` in `web/src/api.ts`), adding its own codes for failures the server didn't answer: `network`, `http {status}`, `audio_failed`, `unknown`.
- `errorMessage(err)` in `web/src/i18n.ts` shows `errors.<code>` from the current locale; `errorDetail(err)` gives the English detail for a tooltip. `ErrorBox` in `web/src/components/ui.tsx` does both.

The rules for adding and throwing errors are in [conventions.md](conventions.md#api-errors).

## Changing the contract

- **A new endpoint:** add the route in `server/src/index.ts` (throw `AppError`s), put its response type where the web can import it (`schemas.ts` for entry data, or an exported interface), add a function in `web/src/api.ts` that goes through `request`/`post`, and add a row to the table above.
- **A changed request or response:** change both sides in the same commit. There is no versioning, and the web and server are deployed together.
- **A new error code:** follow [Adding an error](conventions.md#adding-an-error).
