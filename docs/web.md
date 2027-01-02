# Web

`web/` is a React 19 single-page app, built with Vite 8 and styled with Tailwind 4. It has no router library, no state library and no component library: routing is the URL, state lives in a few small stores built on `useSyncExternalStore`, and the UI primitives are in `src/components/ui.tsx`. It talks to the server only through `src/api.ts` (see [web-server.md](web-server.md)).

All interface text comes from `src/locales/*.json`. Read [conventions.md](conventions.md) before changing any component.

## Modules

| file | role |
|---|---|
| `index.html` | Fonts (Noto Serif SC/TC/JP, Noto Sans SC, Inter from Google Fonts), the PWA manifest and icons, `theme-color`, and `<meta name="shanghover">`. |
| `src/main.tsx` | Imports `i18n.ts` (so i18next is ready before the first render) and `styles.css`, renders `<App>` in `StrictMode`. |
| `src/App.tsx` | The page: `TopBar` (logo, prompt, kind selector, settings), `Home` (intro, bookmarks or samples, recent searches, extension hint) or `EntryView` (loads the entry, shows "showing as", ↻, bookmark button, and the kind's view), `Footer` (model name, extension links), plus the global `<Tooltip>` and `<SelectionPopover>`. Sets the page `<title>`. |
| `src/api.ts` | `request`/`post`, `ApiError`, `problemFrom`, the client-only error codes, and one function per endpoint with its client cache. |
| `src/nav.ts` | Routing: `useRoute`, `navigate`, `replaceRoute`, `entryHref` + `linkClick` for real links, `openWord` (forces `hanzi` or `word`), and recent searches (`zh.history`). |
| `src/settings.ts` | The settings store, saved in `localStorage` under `zh.settings`: `locale`, `pinyin` (`hover`/`always`/`off`), `tooltips` and `selectionBar` (`auto`/`on`/`off`), `extensionHintDismissed`, `autoSections` (pinned sections per kind). `useSettings`, `getSettings`, `updateSettings`, `subscribeSettings`, `toggleAutoSection`. `load()` migrates old stored shapes. |
| `src/bookmarks.ts` | The bookmarks store: loads from the server on first use, toggles optimistically, and takes the server's list as the truth unless a later toggle is pending. `useBookmarks`, `toggleBookmark`, `isBookmarked`. |
| `src/extension.ts` | ShangHover detection (`useExtension`: `checking`/`active`/`inactive`/`missing`), `EXTENSION_LINKS`, `canUseExtension` (mouse devices), and `nativePopups`, which decides whether a built-in pop-up shows. See [features.md](features.md#the-shanghover-extension). |
| `src/i18n.ts` | i18next setup, `LOCALES`, `resolveLocale`, `errorMessage`, `errorDetail`. Follows the `locale` setting and the browser's `languagechange`, and keeps `<html lang>` in step. |
| `src/i18next.d.ts` | Types `t()` against `locales/en.json`. |
| `src/locales/en.json`, `zh-CN.json` | Interface text. `en.json` is the source of truth. |
| `src/types.ts` | Re-exports the server's types, `EntryOf<K>`, and `KINDS` in the selector's order. |
| `src/styles.css` | Tailwind import and the design tokens (`@theme`): colors for surfaces, accent, parts of speech and tones, and the fonts. Dark mode swaps the variables under `prefers-color-scheme: dark`, so components don't use `dark:` variants. |
| `src/entries/entries.tsx` | One view per kind (`WordEntry`, `HanziEntry`, `ZhTextEntry`, `EnTextEntry`, `GrammarEntry`, `QuestionEntry`), each with its header, cards and a `<Sections>` list of that kind's `<Section>`s. |
| `src/entries/sectionViews.tsx` | One renderer per section (`SynonymsView`, `ExamplesView`, `ReadingsView`…), typed by `Sections[kind][name]`. |
| `src/components/Zh.tsx` | `<T>`, which renders any text with interactive Chinese words; `<Ruby>`; the global word `<Tooltip>`. See [Rendering Chinese](#rendering-chinese). |
| `src/components/SelectionPopover.tsx` | The bar over selected text: Look up (classified by the server), then Word, Sentence, EN→ZH and Ask, which `navigate` with the kind forced to `word`, `zh_text`, `en_text` and `question`. Docked at the bottom on touch. |
| `src/components/floating.ts` | Positioning for the tooltip and popover (`useFloating`: above the anchor, flipped below, clamped to the viewport; or docked), and `pressedByTouch`, which remembers the last pointer type. |
| `src/components/Dialog.tsx` | `Dialog`: the modal `<dialog>` shell (title, close button, backdrop press to close, fade), opened with `ref.current.showModal()`. The page behind it is inert, so the word tooltip can't show inside: Chinese in a dialog is plain text. |
| `src/components/SettingsDialog.tsx` | The settings `Dialog`: language, pinyin, tooltips, selection bar, ShangHover status. `ExtensionLinks`. |
| `src/components/Zhuyin.tsx` | The Zhuyin explanations of the *readings* section: `ZhuyinButtons` (one button per symbol in the table), `ZhuyinTitle` and `ZhuyinDetail`, the contents of the `Dialog` that `ReadingsView` opens. Loads the bopomofo library on first use. See [features.md](features.md#the-readings-section). |
| `src/components/Scripts.tsx` | The simplified/traditional/Japanese line (`ScriptLine`) and the Japanese comparison card (`JapaneseCard`) with KANJIDIC2 readings. |
| `src/components/SpeakButton.tsx` | 🔊: plays `/api/tts`, one clip at a time across the page. |
| `src/components/CopyButton.tsx` | Copies text to the clipboard. |
| `src/components/ui.tsx` | Shared primitives: `cx`, `TONE` (tone color classes), `Card`, `Badge(s)`, `Pos`, `Pill` (a link to an entry), `WordChip`, `Example`, `Formula`, `Toggle`, `IconButton`, `Markdown` (the light Markdown the LLM writes), `Spinner`, `Dot`, `ErrorBox`, `Section`, `Sections`. They take ready-made strings; callers translate. |

## Routing and navigation

- The route is `?q=<query>&k=<kind>` and nothing else. No query shows Home. `useRoute()` subscribes to `popstate`, so back/forward re-render from the URL.
- `navigate(q, kind?)` pushes a history step, scrolls to the top and records the query in recent searches. It does nothing when the route wouldn't change.
- After an entry loads, `EntryView` calls `replaceRoute` with the resolved kind and query, so the URL always names exactly what is shown, without adding a step.
- Links that open entries are real `<a href={entryHref(q, kind)} onClick={linkClick(q, kind)}>`, so ctrl/middle click opens a new tab while a plain click navigates in place.
- Clicking a Chinese word calls `openWord`, which forces `hanzi` for one character and `word` otherwise, so it never goes through classification.

## State

| state | where | how components read it |
|---|---|---|
| route | the URL | `useRoute()` |
| settings | `settings.ts`, `localStorage` | `useSettings()`; `getSettings()` in event handlers |
| bookmarks | `bookmarks.ts`, server | `useBookmarks()` |
| extension state | `extension.ts`, `<html data-shanghover>` | `useExtension()`; `nativePopups()` in handlers |
| entries, sections, glosses, segments | `api.ts` promise caches | through `fetch*`/`peek*` in effects |
| language | i18next | `useTranslation()` |
| tooltip | module state in `Zh.tsx` | `<Tooltip>` subscribes |

Every store follows the same shape: a module-level value, a `Set` of listeners, and a hook built on `useSyncExternalStore`. Follow it for new global state rather than adding a context or a library.

Errors are kept in component state as the error object (`setState({ error })`) and shown with `<ErrorBox>` while rendering, so they follow a language change.

## Rendering Chinese

Every piece of Chinese on the page, including LLM output, goes through `<T>{text}</T>`:
1. The text is split into runs of Han characters; anything else stays plain text.
2. Each run is segmented into words with `Intl.Segmenter("zh")`. Some browsers (Chrome on Android) ship ICU without the CJK dictionary and split per character; a probe at load (`休息吧` must give `休息|吧`) detects it, and then the run renders per character at once and swaps in the server's jieba words from `/api/segment` when they arrive.
3. Pinyin for each word comes from `readWords` in `server/src/readings.ts` over the whole run, so polyphones are read in context.
4. Each word is a span: mouse hover shows the `<Tooltip>` (pinyin and `/api/gloss`), click opens the word, tap on touch pins the tooltip with a Look up button. With pinyin set to `always`, each character gets `<ruby>` pinyin instead.

The pop-up settings and ShangHover decide whether the tooltip shows at all (`nativePopups`).

## Entry views and sections

`renderEntry` in `App.tsx` picks the view for `entry.kind`. A view shows the base struct and the local data, then its sections:

```tsx
<Section<S["word"]["synonyms"]> {...sec} name="synonyms" label={t("sections.word.synonyms")} render={(d) => <V.SynonymsView data={d} />} />
```

`<Section>` (in `ui.tsx`) is collapsed until clicked, then calls `fetchSection`. Its ☆ pins it into `settings.autoSections[kind]`, and pinned sections open and load for every entry of that kind. Its ↻ regenerates it. The `name` must match a key of `SECTIONS[kind]` on the server.

## Styling

- Tailwind utility classes in the JSX; shared class strings are constants in `ui.tsx` (`tile`, `sep`…).
- Colors only through the theme tokens in `styles.css` (`bg-paper`, `text-accent`, `text-pos-n`, `text-tone-3`…), never raw colors, so dark mode keeps working.
- Chinese text uses `font-zh` (serif) or `font-zh-sans`; the Japanese comparison sets `lang="zh-Hans" | "zh-Hant" | "ja"` with `font-zh`, `font-hant`, `font-ja` so each region's glyphs show.
- Layout is mobile-first with `sm:` breakpoints. Touch gets docked pop-ups instead of floating ones.

## Checks

`npm run typecheck -w web` (`tsc --noEmit`) checks the types, the `t()` keys, the completeness of every locale and that every error code has a message. There are no web unit tests; `npm run build -w web` typechecks and builds.
