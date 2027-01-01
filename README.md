# zh — Chinese study prompt

Type anything (a word, a character, a sentence, English, a grammar pattern, or a free question) and get a study entry for it.

```sh
npm run setup        # install deps + download CC-CEDICT and KANJIDIC2 into server/data/
export DEEPSEEK_API_KEY=...    # or ZH_API_KEY for another OpenAI-compatible provider
npm run dev          # server on :8787, web on http://localhost:5173
```

Env (server): `ZH_BASE_URL` (default `https://api.deepseek.com`; any OpenAI-compatible endpoint), `ZH_MODEL` (default `deepseek-flash`, thinking disabled on DeepSeek), `ZH_API_KEY` (falls back to `DEEPSEEK_API_KEY`), `PORT`.

Text-to-speech (optional): `SONIOX_API_KEY` enables the 🔊 buttons on the main word, character or sentence of an entry (Soniox `tts-rt-v2`, MP3). The defaults aim for a clear, neutral teacher voice. `ZH_TTS_VOICE` sets the voice (default `Haoran`, described by Soniox as having textbook enunciation; other Chinese-named voices are `Zihan`, `Wei` and `Meilin`, and any Soniox voice works). `ZH_TTS_SPEED` sets the speed (0.7–1.3, default 0.85). `ZH_TTS_STYLE` is an inline audio tag such as `calm`, `warm` or `serious` (default `calm`; empty disables it). Soniox has no separate emotion setting. Audio is cached in `server/data/tts/` per voice, speed and style, so each text is synthesized once. `npm run clear-cache` does not touch it; delete that folder to remove old clips.

## How it works

1. **Classify.** `POST /api/query {q, kind?}`. A single Han character is classified as `hanzi`, and a word found in CC-CEDICT as `word`, with no LLM call. Anything else is classified by the LLM into one of
   `word | hanzi | zh_text | en_text | grammar | question` (`server/src/schemas.ts`).
   Passing `kind` forces the struct type and skips classification. Navigation uses this: clicking a word always opens a `word`/`hanzi` entry, ↗ on a sentence opens `zh_text`, and so on.
2. **Base struct.** The LLM fills the kind's base schema. It runs in JSON mode with the JSON Schema in the prompt, the output is validated with zod, and validation errors are sent back for up to 3 attempts. Local data is attached alongside it and is also given to the LLM as context. This local data needs no LLM: CC-CEDICT entries, per-character readings (pinyin-pro), and jieba tokens with POS tags.
3. **Sections ("pimping").** Each kind has extra sections (synonyms, examples, collocations, usage, character breakdown, pronunciation, related words, paraphrases, grammar in depth, …). The UI loads one when you open it with `POST /api/section`. ☆ pins a section so it loads automatically for every entry of that kind.
4. **Caching.** Every LLM result is stored in `server/data/cache.sqlite`, and the client also caches in memory. The URL holds `?q=&k=`, so browser back/forward walk the navigation stack instantly. Bump `CACHE_VERSION` in `server/src/index.ts` after changing prompts or schemas. To clear the cache, run `npm run clear-cache` (everything) or `npm run clear-cache -- 学习` (one query); it is safe while the server runs.

## Bookmarks

The bookmark button next to ↻ on an entry saves it as its query and the type it's shown as, so `是…的` as Grammar and as a Question are separate bookmarks. Home lists them newest first, each with ✕ to remove it, in place of the sample queries, which show only while there are none. They're kept on the server in `server/data/bookmarks.sqlite` (`GET`/`POST`/`DELETE /api/bookmarks`), so every device sees the same list, and `npm run clear-cache` doesn't touch them.

## Reading help everywhere

All Chinese text on the page, including LLM output, goes through `<T>` (`web/src/components/Zh.tsx`):
- Words are split by the browser's ICU segmenter (`Intl.Segmenter`). Pinyin comes from pinyin-pro over the whole run, so polyphones are read in context, corrected by `server/src/readings.ts` (shared with the server's tokenizer): each multi-character word is read on its own, rules fix the particles 的, 了, 得 and 地, and `server/src/readingOverrides.ts` lists phrases pinyin-pro misreads. `server/src/readings.cases.ts` lists phrases whose reading is easy to get wrong, with the expected pinyin; `npm test` checks every one with both segmenters (jieba and `Intl.Segmenter`), and the deploy script refuses to deploy if it fails. To fix a misreading, add the phrase to the overrides and its sentence to the cases. One you can't fix yet goes in the cases with a `known` note: it is reported as a TODO without failing the run.
- **pinyin on hover** shows a tooltip with pinyin and the CC-CEDICT gloss. **pīnyīn** shows ruby above every character. **off** hides both.
- Click a word to open it. Select any text to get a popover: Look up / Word / Sentence / EN→ZH / Ask.
- Press `/` to focus the prompt with the cursor at the end; `Esc` leaves it.

## Pop-ups and the ShangHover extension

The word tooltip and the selection popover are fallbacks for [ShangHover](https://github.com/ChrisVilches/ShangHover) ([Chrome Web Store](https://chromewebstore.google.com/detail/shanghover-%E2%80%93-chinese-hove/ifajdeeadlmcjcobbhibghdnjpocjone)), a sibling browser extension that shows full dictionary entries when hovering Chinese on any site. `index.html` asks it with `<meta name="shanghover">`, and it answers with `<html data-shanghover="active|inactive">` (`web/src/extension.ts`). No attribute 1.5 s after the page loads means it isn't installed.

**Built-in pop-ups** in the footer (saved in `localStorage` under `zh.settings`), with a line under it explaining what the selected mode does right now:
- **auto** (default): touch always gets the built-in pop-ups. The mouse gets them unless ShangHover is active on the page, so a phone, a desktop without the extension, or one where it's switched off for the site keeps working as before.
- **always**: the built-in pop-ups show even with the extension, so both appear for the mouse.
- **off**: no built-in pop-ups. A tap opens the word, like a click.

When the extension isn't detected, the footer, the settings and a dismissible suggestion on Home link to every place to get it (`EXTENSION_LINKS`), all listed instead of picking one by browser. They appear only on mouse devices (`(hover: hover) and (pointer: fine)`), since mobile browsers mostly can't install extensions.

## Japanese comparison

Word and character entries show the simplified, traditional and Japanese (shinjitai) spellings side by side (`server/src/japanese.ts`). This is deterministic:
- **Traditional forms:** from CC-CEDICT. All of them are listed, so 发 shows both 發 and 髮.
- **Japanese forms:** the traditional form mapped through the kyūjitai→shinjitai table (學→学, 氣→気).
- **Readings:** on/kun readings, meanings and jōyō grade come from KANJIDIC2. A character missing there is marked as not used in Japanese.
- **Word-level notes:** the LLM adds the closest Japanese word, whether it is a false friend (手纸 vs 手紙), and usage notes.

Each row is tagged `lang="zh-Hans"`, `"zh-Hant"` or `"ja"` with matching Noto fonts, so the glyph differences between regions actually show.

## Installing it as an app

Reached over HTTPS (or on localhost), it can be installed from a phone's browser: "Add to Home screen" or "Install app" in its menu (Chrome, Edge), or Share → "Add to Home Screen" (Safari). It then opens from its 中 icon as an app, without the browser's bars. Over plain HTTP on another host, the browser installs a link that opens in the browser instead. There is no service worker, so it needs the server to be reachable, as it does anyway for every lookup.

It is `web/public/manifest.webmanifest` (`display: standalone`), fetched with the browser's credentials so that it passes a reverse proxy's basic auth. The status bar takes the top bar's color for the theme (`theme-color` in `web/index.html`). The icons are `web/public/favicon.svg`, and for the ones a phone cuts to its own shape (`maskable`, and Safari's) `web/icons/maskable.svg`, the same with its background to the edges and the 中 inside the circle that is always kept. The PNGs need a Noto Serif CJK SC font installed. To make them again after changing the SVGs, from `web/`:

```sh
rsvg-convert -w 192 -h 192 public/favicon.svg -o public/icon-192.png
rsvg-convert -w 512 -h 512 public/favicon.svg -o public/icon-512.png
rsvg-convert -w 512 -h 512 icons/maskable.svg -o public/icon-maskable-512.png
rsvg-convert -w 180 -h 180 icons/maskable.svg -o public/apple-touch-icon.png
```

## Interface language

The interface is in English or Simplified Chinese ([i18next](https://www.i18next.com/) with react-i18next). Only the interface is translated, error messages included: prompts, entries and dictionary data stay as they are. Settings → Language offers auto, which follows the browser's languages (the first one zh has, else English), or a fixed language, saved in `localStorage` under `zh.settings`. The page's `lang` attribute follows the language, so the browser picks Simplified glyphs.

The server answers errors with a code instead of a message (RFC 9457 problem details, `application/problem+json`), such as `{"status":400,"code":"query_too_long","params":{"max":2000}}`, and the web shows that code's message in the current language. Some errors also carry a `detail` in English, such as the provider's own message; it goes to the server log and shows when hovering the error.

## Development

[CONTRIBUTING.md](CONTRIBUTING.md) has the conventions to follow when changing the code: where interface texts go and how to add one, how to add a language, and how to add an error. `npm test` and `npm run typecheck -w web` check them.

### Adding a section

1. Add a schema and an instruction to `SECTIONS[kind]` in `server/src/schemas.ts`.
2. Add a renderer in `web/src/entries/sectionViews.tsx` and a `<Section>` line in that kind's entry in `web/src/entries/entries.tsx`.
3. Add its label under `sections.<kind>` in every `web/src/locales/*.json`.

## TODO
- Pronunciation audio for examples and other text (only entry headwords/sentences have it so far; see the TODO in `web/src/components/Zh.tsx`).
- Example-sentence pinyin is computed with pinyin-pro plus the corrections above and can still misread polyphones whose reading depends on meaning (他得第一名 dé/děi, 一场雨 cháng/chǎng; see the `known` cases). Headwords use the LLM/dictionary reading.

Dictionary data: [CC-CEDICT](https://cc-cedict.org/) (CC BY-SA 4.0), [KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project) (EDRDG, CC BY-SA 4.0), kyūjitai→shinjitai table from [kyujitai](https://github.com/hakatashi/kyujitai.js) (MIT).
