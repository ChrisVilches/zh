# Development

## Setup

```sh
npm run setup                  # fetch the bopomofo submodule, install deps, download CC-CEDICT and KANJIDIC2 into server/data/
export DEEPSEEK_API_KEY=...    # or ZH_API_KEY for another OpenAI-compatible provider
npm run dev                    # server on :8787, web on http://localhost:5173
```

The server uses `node:sqlite`, so it needs a Node version that has it without a flag (22.13 or newer). The server's environment variables are listed in [server.md](server.md#configuration).

### The bopomofo submodule

The [bopomofo](https://github.com/ChrisVilches/bopomofo) library is a git submodule at `server/vendor/bopomofo`, pinned to one commit, and `server/package.json` installs it as the `bopomofo` package (`file:vendor/bopomofo`, a symlink in `node_modules`). Clone with `git clone --recurse-submodules`, or run `git submodule update --init` (part of `npm run setup`) in an existing clone; after a `git pull` that moves the pin, run `git submodule update` again.

To update it: `git -C server/vendor/bopomofo fetch && git -C server/vendor/bopomofo checkout <commit>`, run `npm test`, and commit the new pointer (`git add server/vendor/bopomofo`). A fix to a note or a rule belongs in the library itself; push it there first.

## Scripts

| command | what it does |
|---|---|
| `npm run setup` | `git submodule update --init`, `npm install` and `npm run fetch-data -w server` |
| `npm run dev` | server (`tsx watch`) and web (Vite) together |
| `npm test` | the server's tests (`tsx --test src/*.test.ts`) |
| `npm run typecheck -w web` | the web's types, translation keys and locale completeness |
| `npm run typecheck -w server` | the server's types |
| `npm run build -w web` | typecheck and build into `web/dist/` |
| `npm start -w server` | the server without watching |
| `npm run clear-cache` | delete every cached LLM result |
| `npm run clear-cache -- 学习` | delete one query's cached results (classification, every kind's base, sections) |

`clear-cache` is safe while the server runs. Reload the page afterwards, since the browser keeps its own in-memory copy. It doesn't touch bookmarks or TTS audio.

## Before committing

1. `npm test` and `npm run typecheck -w web` pass (and `npm run typecheck -w server` if you changed the server).
2. The rules in [conventions.md](conventions.md) are followed: no hard-coded interface text, errors as codes, every locale updated.
3. The documents in `docs/` describe the code as it now is (see [AGENTS.md](../AGENTS.md)).
4. After changing a prompt, `CACHE_VERSION` in `server/src/index.ts` is bumped. Schema changes need no bump.

## Recipes

### Adding a section
1. Add a schema and an instruction to `SECTIONS[kind]` in `server/src/schemas.ts`. Fields the server can compute don't belong in the LLM's schema: give the def a `response` schema with them and merge them in `/api/section`, as *readings* does.
2. Add a renderer in `web/src/entries/sectionViews.tsx` and a `<Section>` line in that kind's view in `web/src/entries/entries.tsx`, with `name` equal to the key in `SECTIONS`.
3. Add its label under `sections.<kind>` in every `web/src/locales/*.json`.
4. Add it to the table in [features.md](features.md#entries-and-sections).

### Changing what the LLM writes
- Field meanings are the `.describe()` texts in `server/src/schemas.ts`; instructions are in `server/src/prompts.ts` (`BASE_INSTRUCTIONS`, `KIND_DESCRIPTIONS`), the section instructions in `SECTIONS`, and the learner's profile and general rules in `SYSTEM` in `server/src/llm.ts`.
- A schema change regenerates that schema's cached results on its own. A prompt change needs `CACHE_VERSION` bumped.
- A schema change changes the web's types: fix the views `npm run typecheck -w web` points to.

### Adding an entry kind
1. `server/src/schemas.ts`: add it to `KINDS`, add its base schema to `BASES` and its sections to `SECTIONS` (`{}` if none).
2. `server/src/prompts.ts`: add it to `KIND_DESCRIPTIONS` (what the classifier reads) and `BASE_INSTRUCTIONS`.
3. `server/src/index.ts`: give it local data in `computeLocal` if the default doesn't fit.
4. `web/src/types.ts`: add it to `KIND_ORDER` (the selector's order).
5. `web/src/entries/entries.tsx`: add its view; `web/src/App.tsx`: add it to `renderEntry`.
6. Locales: `kind.<kind>` and any `sections.<kind>.*` labels in every file.
7. Docs: the kinds tables in [server.md](server.md#entry-kinds) and [features.md](features.md#entries-and-sections).

### Adding an endpoint
See [Changing the contract](web-server.md#changing-the-contract).

### Adding an error
See [Adding an error](conventions.md#adding-an-error).

### Adding interface text or a language
See [Adding or changing text](conventions.md#adding-or-changing-text) and [Adding a language](conventions.md#adding-a-language).

### Adding a setting
1. Add the field and its default to `Settings` and `DEFAULTS` in `web/src/settings.ts`. If it replaces an old field, migrate it in `load()`.
2. Add its control to `web/src/components/SettingsDialog.tsx`, with its texts under `settings.*` in every locale.
3. Read it with `useSettings()` in components, or `getSettings()` in event handlers.
4. Add it to the settings list in [web.md](web.md#modules).

### Fixing a pinyin misreading
Add the phrase with its pinyin to `server/src/readingOverrides.ts` (or a rule in `readings.ts`), and its sentence to `server/src/readings.cases.ts`. Run `npm test`. See [features.md](features.md#reading-help).

### Regenerating the icons
The PNGs need a Noto Serif CJK SC font installed. After changing the SVGs, from `web/`:

```sh
rsvg-convert -w 192 -h 192 public/favicon.svg -o public/icon-192.png
rsvg-convert -w 512 -h 512 public/favicon.svg -o public/icon-512.png
rsvg-convert -w 512 -h 512 icons/maskable.svg -o public/icon-maskable-512.png
rsvg-convert -w 180 -h 180 icons/maskable.svg -o public/apple-touch-icon.png
```
