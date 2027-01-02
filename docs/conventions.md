# Development conventions

These are the rules for two things that cut across the whole app: the interface text and the API errors. The typecheck and tests enforce most of them, so a change that breaks one fails `npm run typecheck -w web` or `npm test`. Run both before committing.

## Interface text

Every piece of text the web interface shows comes from a locale file. Never write it in the JSX or TS, and that includes `title`, `aria-label`, `placeholder` and error messages. The interface is English (`en`) and Simplified Chinese (`zh-CN`), using [i18next](https://www.i18next.com/) with react-i18next.

### What is not interface text
It stays as it is, in every language:
- **Content:** anything from the LLM (glosses, explanations, register, level, part of speech), dictionary data, the user's queries, and the sample queries on Home.
- **Prompts and schemas** in `server/src`.
- **Names:** the `zh` brand, proper nouns (ShangHover, Chrome Web Store, GitHub, CC-CEDICT, jieba), the language names in `LOCALES`, and the 简体 / 繁體 / 日本 script labels.

### Files
| file | role |
|---|---|
| `web/src/locales/en.json` | The source of truth. Its keys are the type of `t()`. |
| `web/src/locales/zh-CN.json` (and any other locale) | Must have every key `en.json` has. `satisfies typeof en` in `i18n.ts` checks it. |
| `web/src/i18n.ts` | Setup, `LOCALES`, `resolveLocale`, and the `errorMessage`/`errorDetail` helpers. |
| `web/src/i18next.d.ts` | Types `t()` against `en.json`, so a misspelt key doesn't compile. |
| `web/src/settings.ts` | The `locale` setting (`"auto"` or a locale), saved in `zh.settings`. |

### Writing a component
- In a component, call `const { t } = useTranslation()` and then `t("area.key")`. It re-renders when the language changes.
- Never turn text into a string at module level (a `const` map of labels, for example). It would be frozen in whatever language loaded first.
  - Keep a map of **keys**, or of the values keys are built from, and call `t` while rendering. See `RELATIONS` in `components/Scripts.tsx`, and `t(`kind.${k}`)` with `KINDS` in `App.tsx`.
  - Template keys such as `t(`sections.${kind}.${name}`)` are type-checked too, provided the variables have literal union types.
- A helper that isn't a component takes `t: TFunction` as a parameter, like `gradeLabel` in `components/Scripts.tsx` or `popupToggle` in `components/SettingsDialog.tsx`.
- Shared primitives (`IconButton`, `Card`, `Section`, `Toggle`…) take ready-made strings. The caller translates.

### Keys and messages
- **Keys are semantic, not English:** `settings.pinyin.title`, not `Pinyin`. They're nested by area:
  - `common` holds words reused across areas (Retry, Close, Look up…).
  - `kind` holds the entry types.
  - Each screen or component has its own area: `topBar`, `home`, `entry`, `word`, `hanzi`, `zhText`, `enText`, `grammar`, `question`, `views`, `readings`, `zhuyin`, `scripts`, `tooltip`, `selection`, `copy`, `speak`, `settings`.
  - Other blocks: `sections.<kind>.<name>` for the lazily loaded sections, and `errors.<code>` for errors (see below).
- **Values:** use `{{name}}` placeholders for values, as in `t("footer.generatedBy", { model })`. Don't concatenate translated fragments where word order could differ between languages.
- **Markup inside a sentence:** use `<Trans i18nKey="…" components={{ b: <span className="text-ink" />, links: <ExtensionLinks /> }} />`, with `<b>…</b>` or `<links/>` in the message.
- **Plurals:** use i18next suffixes (`strokes_one` / `strokes_other`) with `{ count }`. Every locale has both keys, because of the completeness check. Chinese repeats the same text.
- **Bilingual English labels:** English labels may carry the Chinese term ("Synonyms 近义词"). The Chinese locale shows just "近义词".
- **Casing:** write messages in the case they're shown in. CSS `uppercase` headings still get normal-case text.

### Adding or changing text
1. Add the key to `en.json`, in the right area.
2. Add it to every other locale in the same commit. Don't leave English in a Chinese file.
3. Use it with `t(...)`, then run `npm run typecheck -w web`.

Remove keys that nothing uses any more. Keys built from variables (`settings.shanghover.${extension}`, `errors.${code}`) count as used.

### Adding a language
1. Copy `web/src/locales/en.json` to `web/src/locales/<locale>.json` and translate every value. Use a BCP 47 tag such as `ja` or `zh-TW`.
2. In `web/src/i18n.ts`:
   - Add it to `LOCALES`, under its own name (`ja: "日本語"`).
   - Add it to `resources`, as `{ translation: x satisfies typeof en }`.
3. Nothing else changes: the settings toggle lists `LOCALES`, and `resolveLocale` matches browser languages against it. Two locales that share a language subtag (`zh-CN` and `zh-TW`) need `resolveLocale` to compare whole tags first.

## API errors

The server never sends text meant for the user. Every error is an `AppError` with a **code**, answered as an [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) problem with `Content-Type: application/problem+json`:

```json
{ "status": 400, "code": "query_too_long", "params": { "max": 2000 }, "detail": "optional English technical detail" }
```

The web turns the code into that language's `errors.<code>` message.

### Files
| file | role |
|---|---|
| `server/src/errors.ts` | `ErrorParams` (every code and its params), `STATUS` (each code's default HTTP status), `AppError`, `toProblem`. Imports nothing, because the web imports its types. |
| `server/src/index.ts` | Routes throw `AppError`s. The last middleware answers every error with `toProblem(err)`, and logs a 5xx with its stack and a 4xx as one line. |
| `server/src/llm.ts`, `server/src/tts.ts` | Map the provider's failures to codes (`llmError`, the `tts_failed` catch) where the call happens, not in the routes. |
| `server/src/errors.test.ts` | Tests for `toProblem` and the provider mapping. |
| `web/src/api.ts` | `ApiError`, `request`/`post` (every call goes through them), `problemFrom`, and the client-only codes in `ClientErrorParams`. |
| `web/src/i18n.ts` | `errorMessage(err)` and `errorDetail(err)`. |
| `web/src/components/ui.tsx` | `ErrorBox`, which shows the message with the detail on hover. |

### Server rules
- **Throw, don't answer.** Write `throw new AppError("empty_query")`, never `res.status(400).json(...)`. Express 5 passes sync throws and async rejections on to the error middleware.
- **`params`** holds only what the message needs: numbers and short strings, typed per code in `ErrorParams`. `AppError` requires them when the code has any: `new AppError("query_too_long", { params: { max: MAX_QUERY } })`.
- **`detail`** is English and technical: a provider's message, which field was wrong. It's for the log and the hover tooltip. The interface never depends on it, and it never holds secrets.
- **`status`** comes from `STATUS`. Override it only when one code covers several cases, like `llm_unreachable` giving 503, or 504 on a timeout.
- **A new code only when the user should see a different message.** A request the interface can't produce (wrong body, unknown section) is `bad_request`, with the specifics in `detail`.
- **Codes are a contract.** They're `snake_case`, describe the situation (`llm_rate_limited`, not `error_7`), and are never renamed or reused for something else.
- **Third-party failures are mapped in the module that calls the service,** turning the SDK's error types into codes, with a test in `errors.test.ts`.
- Anything unexpected becomes `server_error` (500), with the exception's message as `detail`.

### Client rules
- **Every API call goes through `request`/`post` in `api.ts`, never a raw `fetch`.** Failures then always arrive as an `ApiError`:
  - the server's problem → its code;
  - no answer at all → `network`;
  - any other answer → `http {status}`.
- **Keep the error object in state, not its message:** `setState({ error })`. Show it with `<ErrorBox error={…} />`, or with `errorMessage(error)` while rendering, so it follows a language change.
- **Never show `err.message`.** It's the code or the English detail.
- A failure that never reaches the server gets a client-only code in `ClientErrorParams` in `api.ts`, with the same message rules.
- A code this build doesn't know yet, say from a newer server, reads as `errors.unknown`.

### Adding an error
1. Add the code and its params to `ErrorParams` in `server/src/errors.ts`, and its status to `STATUS`. The compiler asks for both.
2. Throw it: `throw new AppError("my_code", { params, detail })`. If it maps a third-party failure, add a case to `errors.test.ts`.
3. Add `errors.my_code` to **every** locale file, using `{{param}}` for each param. `npm run typecheck -w web` fails until every code, server or client, has a message.
4. Run `npm test` and `npm run typecheck -w web`.
