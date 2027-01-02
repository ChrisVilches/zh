# Features

What the app does, and where each feature lives. For the modules themselves see [server.md](server.md) and [web.md](web.md).

## Entries and sections

Type anything in the prompt and it becomes an entry of one of six kinds: `word`, `hanzi`, `zh_text`, `en_text`, `grammar`, `question`. How the kind is chosen and how the entry is built is in [architecture.md](architecture.md#how-a-query-becomes-an-entry).

- **The kind selector** next to the prompt forces a kind for a new query. The line above an entry says which kind it's shown as.
- **Navigation forces kinds:** clicking a word always opens a `word` or `hanzi` entry, ↗ on a sentence opens `zh_text`, and the selection bar's buttons pick their kind. Only typed queries and "Look up" go through classification.
- **Sections** extend an entry on demand, one LLM call each ("pimping" the entry). ☆ pins a section so it loads automatically for every entry of that kind (`autoSections` in the settings). ↻ regenerates a section, and ↻ on the entry regenerates its base.

| kind | sections (`SECTIONS` in `server/src/schemas.ts`) |
|---|---|
| `word` | synonyms, examples, collocations, related, hanzi (character breakdown), usage, readings |
| `hanzi` | words, examples, lookalikes, homophones, readings |
| `zh_text` | grammar, paraphrases, examples |
| `en_text` | breakdown, examples, related |
| `grammar` | mistakes, compare, examples |
| `question` | examples |

A `zh_text` entry can switch between the teacher's segmentation (from the LLM) and the tokenizer's (jieba, deterministic).

## Bookmarks

The bookmark button next to ↻ saves an entry as its query and the kind it's shown as, so `是…的` as Grammar and as a Question are separate bookmarks. Home lists them newest first, each with ✕ to remove it, in place of the sample queries, which show only while there are none.

They're kept on the server (`server/src/bookmarks.ts`, `data/bookmarks.sqlite`), so every device sees the same list, and `npm run clear-cache` doesn't touch them. The web keeps a copy and updates it optimistically (`web/src/bookmarks.ts`).

Home also lists recent searches, kept per browser (`zh.history` in `localStorage`, the last 50).

## Reading help

All Chinese on the page, including LLM output, goes through `<T>` (`web/src/components/Zh.tsx`):
- **Words:** split by the browser's ICU segmenter (`Intl.Segmenter`), or by the server's jieba (`/api/segment`) when the browser lacks the CJK dictionary.
- **Pinyin:** pinyin-pro over the whole run, so polyphones are read in context, corrected by `server/src/readings.ts` (shared by the server's tokenizer and the web):
  - each multi-character word is also read on its own, since pinyin-pro can match a word across real word boundaries (学生还是 read as 学|生还|是);
  - rules fix the particles 的, 了, 得 and 地 from their neighbours;
  - `server/src/readingOverrides.ts` lists phrases pinyin-pro misreads.
- **Pinyin setting:** *pinyin on hover* shows a tooltip with pinyin and the CC-CEDICT gloss; *pīnyīn* shows ruby above every character; *off* hides both.
- **Click** a word to open it. **Select** any text to get the selection bar: Look up / Word / Sentence / EN→ZH / Ask.
- **Keyboard:** `/` focuses the prompt with the cursor at the end; `Esc` leaves it.

`server/src/readings.cases.ts` lists phrases whose reading is easy to get wrong, with the expected pinyin, and `npm test` checks every one with both segmenters (jieba and `Intl.Segmenter`). To fix a misreading, add the phrase to the overrides (or a rule to `readings.ts`) and its sentence to the cases. One you can't fix yet goes in the cases with a `known` note: it is reported as a TODO without failing the run.

Headwords use the LLM's or the dictionary's reading, not this pipeline.

## The readings section

The *readings* section of `word` and `hanzi` entries has a table of syllables (character, pinyin, tone, initial, final, Zhuyin) and a list of tone changes, then prose.

- **Computed, not written by the LLM:** the table and the tone changes come from the [bopomofo](https://github.com/ChrisVilches/bopomofo) library (`server/src/pronunciation.ts`, the library is the git submodule `server/vendor/bopomofo`). Each CC-CEDICT reading of the query, as written in the dictionary with tone numbers (`yi1 tian1`), is parsed with the characters (so the 一 and 不 notes apply only to 一 and 不, not 衣 or 布) and the mainland notes. A word with several readings (了 *le*, *liǎo*, *liào*) gets rows for each, under a heading with that reading and a short CC-CEDICT gloss (看: *kān* · to look after; *kàn* · to look at), and a tone change found in any of them. The gloss is the first sense, plus the second when both are short, leaving out classifiers and surnames (`shortGloss`). A word CC-CEDICT lacks uses pinyin-pro's reading without its 一/不 changes.
- **Tone changes** are the library's notes marked as a tone change (`sandhi`) that apply here: a third tone before another (你好), 一 and 不 from the next syllable, runs of third tones, a third tone before a neutral one. Each names the syllables it's about. The half third (好吃) isn't one, since almost every third tone is said that way before another syllable.
- **Readings are never rewritten:** 一天 stays *yī tiān* in the table, and its note says it's said *yì*. Some changes can't be decided from the pinyin (which third tones change in a run of three or more, a third tone before a neutral one such as 小姐, 一 in dates such as 一月), so those notes give both possibilities.
- **Every Zhuyin symbol explains itself:** each symbol in the table's Zhuyin column, tone marks included, is a button that opens a dialog (`web/src/components/Zhuyin.tsx`). The web loads the bopomofo library on the first click and parses the syllable's whole reading again (its `numbered` pinyin, grouped by `reading`) with the characters and both regions, so the library marks the notes that apply in this context. A sound shows its IPA, pinyin spellings, category and role here, manner and aspiration, a hint, the "watch out here" notes that apply to this syllable and its neighbours, where and how it's made, English comparisons (best first) and how it differs, the sounds it's confused with (each opens that sound on its own), an example word, the symbol's origin (the stand-in for the rare characters most fonts lack) and the remaining notes, tagged by region. The tone (a button even for the unwritten first tone, from the dialog) shows its pitch and contour, the notes that apply here, with tone changes marked, the English comparisons and the rest. A strip at the top shows the reading's syllables (one for a one-syllable reading) with the picked one highlighted, and the symbols of the picked one, all buttons to move between them, and Back returns to the previous symbol.
- **The LLM writes the rest** (other readings and when they apply, the Taiwan reading, erhua, tips), and is given the computed syllables and tone changes as authoritative, so the tips don't contradict them.
- **Labelled in the page:** `ReadingsView` puts "From the dictionary…" above the table and the tone changes and "Written by AI…" (after a rule) above the prose (`readings.computed` and `readings.generated` in the locales), so the reader knows which part is computed the same way every time and which the LLM wrote.

## The ShangHover extension

The word tooltip and the selection bar are fallbacks for [ShangHover](https://github.com/ChrisVilches/ShangHover) ([Chrome Web Store](https://chromewebstore.google.com/detail/shanghover-%E2%80%93-chinese-hove/ifajdeeadlmcjcobbhibghdnjpocjone)), a sibling browser extension that shows full dictionary entries when hovering Chinese on any site.

- **Handshake:** `web/index.html` asks for it with `<meta name="shanghover">`, and it answers with `<html data-shanghover="active|inactive">`. No attribute 1.5 s after the page loads means it isn't installed (`web/src/extension.ts`). A `MutationObserver` follows it being switched off or removed.
- **Pop-up settings** (`tooltips` and `selectionBar`), each `auto`, `on` or `off`:
  - **auto:** touch always gets the built-in pop-up; the mouse gets it unless ShangHover is active on the page. Default for the tooltip.
  - **on:** the built-in pop-up shows even with the extension. Default for the selection bar, since ShangHover does nothing with selected text.
  - **off:** no built-in pop-up. A tap opens the word, like a click.
- **Install links:** when the extension isn't detected, the footer, the settings and a dismissible hint on Home link to every place to get it (`EXTENSION_LINKS`), all listed rather than picked by browser. They show only on mouse devices (`(hover: hover) and (pointer: fine)`), since mobile browsers mostly can't install extensions.

## Japanese comparison

Word and character entries show the simplified, traditional and Japanese (shinjitai) spellings side by side (`server/src/japanese.ts`, `web/src/components/Scripts.tsx`). It's deterministic:
- **Traditional forms:** from CC-CEDICT, all of them, so 发 shows both 發 and 髮. Without a dictionary entry, the LLM's traditional form.
- **Japanese forms:** the traditional form mapped through the kyūjitai→shinjitai table (學→学, 氣→気).
- **Readings:** on/kun readings, meanings and jōyō grade from KANJIDIC2. A character missing there is marked as not used in Japanese.
- **Word-level notes:** the LLM adds the closest Japanese word, its relation (same, similar, false friend, not used; 手纸 vs 手紙) and usage notes.

Each row is tagged `lang="zh-Hans"`, `"zh-Hant"` or `"ja"` with matching Noto fonts, so the glyph differences between regions show.

## Text-to-speech

With `SONIOX_API_KEY` set, 🔊 buttons read the main word, character or sentence of an entry (Soniox `tts-rt-v2`, MP3, `server/src/tts.ts`; `web/src/components/SpeakButton.tsx`). The defaults aim for a clear, neutral teacher voice; the voice, speed and style are configurable ([server.md](server.md#configuration)).

Before synthesis the text is converted to simplified characters (Soniox doesn't support traditional, and characters shared with Japanese can get a Japanese reading) and ended with punctuation (otherwise a lone character runs on into invented syllables). Audio is cached in `server/data/tts/`, so each text is synthesized once. `npm run clear-cache` doesn't touch it; delete that folder to remove old clips.

## Installing it as an app

Reached over HTTPS (or on localhost), it can be installed from a phone's browser: "Add to Home screen" or "Install app" (Chrome, Edge), or Share → "Add to Home Screen" (Safari). It then opens from its 中 icon without the browser's bars. Over plain HTTP on another host, the browser installs a link that opens in the browser instead. There is no service worker, so it needs the server, as every lookup does anyway.

- `web/public/manifest.webmanifest` (`display: standalone`), fetched with credentials so it passes a reverse proxy's basic auth.
- The status bar takes the top bar's color for the theme (`theme-color` in `web/index.html`, matching `--color-canvas` in `styles.css`).
- Icons: `web/public/favicon.svg`, and for the ones a phone cuts to its own shape (maskable, and Safari's) `web/icons/maskable.svg`, the same with its background to the edges and the 中 inside the circle that is always kept. Making the PNGs is in [development.md](development.md#regenerating-the-icons).

## Interface language

The interface is in English or Simplified Chinese (i18next). Only the interface is translated, error messages included; prompts, entries and dictionary data stay as they are, since Chinese is what's being studied and English is what explains it. Settings → Language offers auto, which follows the browser's languages (the first one zh has, else English), or a fixed language. The page's `lang` attribute follows the language, so the browser picks Simplified glyphs.

Errors arrive from the server as codes and are shown in the current language; the English `detail`, when there is one, shows on hover. See [conventions.md](conventions.md).

## TODO

- Pronunciation audio for examples and other text: only entry headwords and sentences have it so far (see the TODO in `web/src/components/Zh.tsx`).
- Example-sentence pinyin can still misread polyphones whose reading depends on meaning (他得第一名 dé/děi, 一场雨 cháng/chǎng; see the `known` cases).
- Source labels everywhere: the *readings* section labels its computed part ("From the dictionary…") and its LLM part ("Written by AI…"). Make the labels lighter and simpler (a small icon or a one-word tag with the explanation in a tooltip, not a sentence and a divider) so they don't crowd the interface, then put them on every place that shows AI-generated content or content from a dictionary or library (CC-CEDICT glosses, KANJIDIC2 readings, the tokenizer's pinyin, the bopomofo tone changes, the LLM's entries and sections). Add a setting in the settings dialog to turn them on or off, for readers who find them too invasive.
