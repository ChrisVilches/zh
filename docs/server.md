# Server

`server/` is a Node + Express 5 app, run as TypeScript by `tsx` (`npm run dev -w server` watches, `npm start -w server` doesn't). There is no build step and no framework beyond Express. Its HTTP API is documented in [web-server.md](web-server.md).

## Startup

`src/index.ts` does everything at import time, in this order:
1. Loads CC-CEDICT (`loadCedict`) and KANJIDIC2 (`loadKanjidic`) into memory from `server/data/`, logging how long each took. Both files must exist: run `npm run setup` first.
2. Opens `data/cache.sqlite` and `data/bookmarks.sqlite` (when `cache.ts` and `bookmarks.ts` are imported) and creates `data/tts/`.
3. Builds the Express app, registers the routes, the `/api` 404 and the error middleware, and listens on `PORT` (default 8787). The log says whether TTS is off.

## Modules

| file | role |
|---|---|
| `src/index.ts` | Routes, input limits (`MAX_QUERY` 2000, `MAX_TTS_TEXT` 500), `CACHE_VERSION`, classification (`classify`), local data (`computeLocal`), entry assembly (`getEntry`, `scriptRows`), the error middleware. |
| `src/schemas.ts` | `KINDS`; the zod schemas: `Classification`, one base struct per kind in `BASES`, and the sections per kind in `SECTIONS` (the schema the LLM fills, an instruction, and a `response` schema when the server adds computed fields to the answer); the API types (`Entry`, `Local`, `Token`, `ScriptRow`…). The web imports its types. |
| `src/prompts.ts` | `KIND_DESCRIPTIONS`, `classifyPrompt`, `basePrompt` (per-kind instruction, the query, and the local data as context), `sectionPrompt` (the section's instruction with the base entry for consistency, plus computed facts when there are some). |
| `src/llm.ts` | The OpenAI SDK client, `MODEL`, the system prompt (`SYSTEM`, which describes the learner), `generate(schema, prompt)`, and `llmError`, which maps SDK failures to error codes. |
| `src/cache.ts` | `cached(key, compute, refresh)`: SQLite-backed memoization of LLM results, sharing in-flight promises. `clearCache(query?)`. |
| `src/bookmarks.ts` | `listBookmarks`, `addBookmark`, `removeBookmark` on `data/bookmarks.sqlite`. Primary key `(query, kind)`. |
| `src/cedict.ts` | Parses `data/cedict.txt` into maps by simplified and traditional form. `lookup` (less useful senses last: proper nouns, variants, surnames), `hasWord`, `shortGloss` (first 3 definitions), `toSimplified` (longest-match conversion, used by TTS), numbered pinyin → tone marks. |
| `src/japanese.ts` | Parses `data/kanjidic2.xml` (on/kun readings, English meanings, grade, JLPT) and the `kyujitai` package's kyūjitai→shinjitai table. `toJapanese`, `scriptRow`. |
| `src/nlp.ts` | jieba (`@node-rs/jieba`): `segment` (boundaries), `tokenize` (POS tags mapped to readable labels, pinyin, glosses); `isHan`, `isAllHan`; `wordLocal`/`charLocal` (the local data for words and characters). |
| `src/readings.ts` | `readWords(text, words)`: pinyin for running text, with fixes on top of pinyin-pro. **Shared with the web**, so browser-safe only. See [features.md](features.md#reading-help). |
| `src/readingOverrides.ts` | Phrases pinyin-pro misreads, with their pinyin, loaded with `customPinyin`. Shared with the web. |
| `src/readings.cases.ts` | Phrases whose reading is easy to get wrong, with expected pinyin, for `readings.test.ts`. |
| `src/pronunciation.ts` | The computed part of the *readings* section: `pronunciation(word)` parses each CC-CEDICT citation reading (`pinyinNumbered`) with the bopomofo library into the syllable rows (each with its numbered pinyin and the index of its reading, for the web's Zhuyin dialog), the readings with their `shortGloss` (the table's headings when there are several) and the tone changes; `pronunciationFacts` words them for the prompt. See [features.md](features.md#the-readings-section). |
| `src/zhuyinContext.ts` | `parseRow`: parses a row of the readings table again with the rest of its reading, for the web's Zhuyin dialog. **Shared with the web**, so browser-safe only; it takes the library as a parameter. |
| `src/bopomofo.d.ts` | Types for the parts of the bopomofo library zh uses, here and in the web's Zhuyin dialog (the web's `tsconfig.json` includes it). |
| `vendor/bopomofo/` | The [bopomofo](https://github.com/ChrisVilches/bopomofo) library, a git submodule pinned to one commit, installed as the `bopomofo` package (`file:vendor/bopomofo`). Its API is in its `docs/api.md`. |
| `src/tts.ts` | Soniox text-to-speech: `ttsEnabled`, `speech(text)`. Converts to simplified, ends the text with punctuation, adds the style tag, caches MP3s on disk. |
| `src/errors.ts` | `ErrorParams`, `STATUS`, `AppError`, `Problem`, `toProblem`. Imports nothing (the web imports its types). See [conventions.md](conventions.md#api-errors). |
| `scripts/fetch-data.sh` | Downloads CC-CEDICT and KANJIDIC2 into `data/`. |
| `scripts/clear-cache.ts` | `npm run clear-cache [query]`: deletes cached LLM results, all or one query's. |

## The LLM pipeline

- **Provider.** Any OpenAI-compatible endpoint (`ZH_BASE_URL`, default DeepSeek). On `deepseek.com`, thinking is disabled (`EXTRA_PARAMS`), since it's much slower for no gain here; other providers don't get the parameter.
- **`generate(schema, prompt)`** sends the system prompt and the user prompt with the schema's JSON Schema (`z.toJSONSchema`) appended, in JSON mode (`response_format: json_object`, `max_tokens` 8000). It then:
  - retries when the answer is cut off (`finish_reason: length`) or empty (DeepSeek's JSON mode sometimes answers nothing);
  - on invalid JSON or a schema mismatch, appends the answer and the zod error (`z.prettifyError`) to the conversation and asks again;
  - gives up after 3 attempts with `llm_invalid_output`, the last problem as `detail`.
  The SDK's own retries cover network failures; what's left is mapped by `llmError` (`llm_unreachable` 503/504, `llm_rate_limited`, `llm_auth`, `llm_failed`).
- **Schemas are the prompt.** `.describe()` texts on zod fields are what the LLM reads about each field, so they're part of the prompt. Content the LLM writes (glosses, explanations, register…) is English and Chinese whatever the interface language is.
- **Cache keys** are `CACHE_VERSION|classify|<q>`, `CACHE_VERSION|base|<kind>|<schema tag>|<query>` and `CACHE_VERSION|section|<kind>|<section>|<schema tag>|<query>`. The schema tag is a hash of the schema's JSON Schema, so changing a schema regenerates its entries by itself. Bump `CACHE_VERSION` after changing a prompt or the system prompt. Every key ends in `|<query>`, which is how `clearCache(query)` finds one query's entries.
- **Sections** rebuild the base entry through `getEntry` (a cache hit in practice) and pass it to `sectionPrompt`, so a section agrees with the entry it extends.
- **Computed sections.** For `readings` (word and hanzi), `/api/section` computes the syllables, the readings and the tone changes with `pronunciation()`, gives them to the LLM as authoritative context (`pronunciationFacts`), asks it only for the prose (`ReadingsProse`: alternatives, Taiwan, erhua, tips) and answers with both merged (`Readings`). The computed fields are merged last, so the LLM can never replace them, and `pronunciation.test.ts` checks that the prose schema asks for none of them. Only the prose is cached; the computed part is rebuilt on every request.

## Entry kinds

| kind | for | local data | base struct |
|---|---|---|---|
| `word` | a word, compound, chengyu or set phrase | `word` (pinyin, CC-CEDICT, per-char data), `scripts` | `WordBase`: headword, traditional, pinyin, gloss, senses with POS and examples, register, frequency, HSK, notes, Japanese comparison |
| `hanzi` | one character | `word`, `scripts` | `HanziBase`: readings with words, radical, components, structure, strokes, etymology, Japanese note |
| `zh_text` | Chinese phrase or text | `tokens` (jieba) | `ZhTextBase`: translation, literal translation, whether it's natural (with a correction), words, grammar points, register |
| `en_text` | English to say in Chinese | `word` if the query is Han text of up to 8 characters | `EnTextBase`: interpretation, translations by register with back-translations, notes |
| `grammar` | a grammar point | same | `GrammarBase`: names, structure formula, level, summary, explanation, examples |
| `question` | a free question | same | `QuestionBase`: an answer in light Markdown, key terms, follow-up queries |

The full schemas and the sections of each kind are in `src/schemas.ts`; what they look like in the app is in [features.md](features.md#entries-and-sections).

## Configuration

| variable | default | |
|---|---|---|
| `ZH_API_KEY` | `DEEPSEEK_API_KEY` | LLM API key |
| `ZH_BASE_URL` | `https://api.deepseek.com` | any OpenAI-compatible endpoint |
| `ZH_MODEL` | `deepseek-flash` | shown in the web's footer via `/api/info` |
| `PORT` | `8787` | |
| `SONIOX_API_KEY` | unset (TTS off) | enables `/api/tts` |
| `ZH_TTS_VOICE` | `Haoran` | any Soniox voice; Chinese-named ones are Haoran, Zihan, Wei, Meilin |
| `ZH_TTS_SPEED` | `0.85` | 0.7–1.3 |
| `ZH_TTS_STYLE` | `calm` | inline audio tag such as `warm` or `serious`; empty disables it |

Changing the voice, speed or style changes the TTS cache key, so new clips are made; old ones stay in `data/tts/` until deleted.

## Logging

- Startup: dictionary load times and the listening URL.
- Errors, in the error middleware: a 5xx logs the whole error with its stack (`console.error`), a 4xx one line with method, path, status, code and detail (`console.warn`).

## Tests

`npm test` runs `tsx --test src/*.test.ts`:
- `cedict.test.ts`: traditional → simplified conversion (`toSimplified`); skipped without `data/cedict.txt`.
- `errors.test.ts`: `toProblem` and the mapping of provider failures to codes.
- `pronunciation.test.ts`: the computed tone changes (一天, 第一, 不是, 你好…) and syllable rows; the CC-CEDICT ones are skipped without `data/cedict.txt`.
- `zhuyinContext.test.ts`: `parseRow` finds every row of the readings table (erhua, ü, letters, several readings) with its symbols and tone, and the notes that apply in context (你好, 一天, 第一, 不是, 知道), so the Zhuyin dialog never quietly loses them.
- `readings.test.ts`: every case in `readings.cases.ts` with both segmenters (jieba, as the server uses, and `Intl.Segmenter`, as the web does). Cases with a `known` note are reported as TODOs without failing.

Run `npm run setup` first so the dictionary tests don't skip.
