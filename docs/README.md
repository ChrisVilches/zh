# zh documentation

zh is a Chinese study prompt. You type anything (a word, a character, a sentence, English, a grammar pattern or a free question) and it builds a study entry for it. An LLM writes the entry, and local dictionaries (CC-CEDICT, KANJIDIC2), a tokenizer (jieba), a pinyin library (pinyin-pro) and a Zhuyin library (bopomofo) add data that needs no LLM. The learner it's written for speaks English, studies Mandarin and knows some Japanese.

The repository is an npm workspace with two packages:

| package | what it is |
|---|---|
| `server/` | Node + Express 5 API on port 8787. Classifies queries, calls the LLM, caches results in SQLite, serves dictionary lookups, tokenization and text-to-speech. Runs TypeScript directly with `tsx`. |
| `web/` | React 19 single-page app built with Vite and Tailwind 4, on port 5173 in development. Shows entries, makes every Chinese word interactive, and is translated into English and Simplified Chinese. |

## Documents

Read the ones your change touches. Every change keeps them up to date (see [AGENTS.md](../AGENTS.md)).

| document | read it for |
|---|---|
| [architecture.md](architecture.md) | The big picture: the two packages, how a query becomes an entry, what is stored where, the caching layers, and the code the packages share. Start here. |
| [web-server.md](web-server.md) | The boundary between web and server: every endpoint with its request and response, the shared types, the error contract, and how the web reaches the server in development and behind a proxy. |
| [server.md](server.md) | The server's modules, the LLM pipeline (prompts, schemas, validation and retries), the local data, the storage files and the configuration. |
| [web.md](web.md) | The web app's modules: routing in the URL, the small stores (settings, bookmarks, extension state), the API client and its caches, the `<T>` text renderer, the entry views and the shared UI primitives. |
| [features.md](features.md) | What the app does, feature by feature, and where each one lives: entry kinds and sections, bookmarks, reading help (segmentation and pinyin), the ShangHover extension, the Japanese comparison, text-to-speech, installing it as an app, the interface language. Ends with the TODO list. |
| [conventions.md](conventions.md) | Rules for interface text (i18n) and API errors. Follow them whenever you change the web or the server. |
| [development.md](development.md) | Setup, environment variables, scripts, tests, the cache, and step-by-step recipes for common changes (adding a section, a kind, an endpoint, a setting). |

## Quick map of the code

```
server/
  src/index.ts          routes, classification, entry assembly, error middleware
  src/llm.ts            OpenAI-compatible client, generate() with schema validation and retries
  src/schemas.ts        entry kinds, base and section schemas (zod), API types the web imports
  src/prompts.ts        classification, base and section prompts
  src/cache.ts          SQLite cache of LLM results (data/cache.sqlite)
  src/bookmarks.ts      SQLite bookmarks (data/bookmarks.sqlite)
  src/cedict.ts         CC-CEDICT loading and lookup
  src/japanese.ts       KANJIDIC2 and kyūjitai→shinjitai, the script comparison rows
  src/nlp.ts            jieba tokenization and segmentation, local word/char data
  src/readings.ts       pinyin for running text (shared with the web)
  src/readingOverrides.ts, readings.cases.ts   misreading fixes and their test cases
  src/pronunciation.ts  syllables, readings and tone changes of the readings section (bopomofo library)
  src/zhuyinContext.ts  parseRow, the Zhuyin dialog's re-parse of a readings row (shared with the web)
  vendor/bopomofo/      the bopomofo library, a git submodule
  src/tts.ts            Soniox text-to-speech with a disk cache (data/tts/)
  src/errors.ts         error codes, AppError, RFC 9457 problems (types shared with the web)
  scripts/              fetch-data.sh (dictionaries), clear-cache.ts
web/
  index.html            fonts, manifest, ShangHover <meta>
  src/main.tsx          entry point
  src/App.tsx           top bar, home, entry view, footer
  src/api.ts            every API call, client caches, ApiError
  src/nav.ts            URL routing (?q=&k=) and recent searches
  src/settings.ts       settings store (localStorage zh.settings)
  src/bookmarks.ts      bookmarks store (server-backed)
  src/extension.ts      ShangHover detection
  src/i18n.ts           i18next setup, locales, error messages
  src/locales/*.json    interface text
  src/entries/          one view per entry kind, one view per section
  src/components/       <T> and tooltip, dialog, selection popover, settings, Zhuyin explanations, scripts card, UI primitives
```
