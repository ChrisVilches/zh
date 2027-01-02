# zh — Chinese study prompt

Type anything (a word, a character, a sentence, English, a grammar pattern, or a free question) and get a study entry for it.

```sh
npm run setup        # fetch the bopomofo submodule, install deps, download CC-CEDICT and KANJIDIC2
export DEEPSEEK_API_KEY=...    # or ZH_API_KEY for another OpenAI-compatible provider
npm run dev          # server on :8787, web on http://localhost:5173
```

Optional: `SONIOX_API_KEY` enables pronunciation audio. Every setting is in [docs/server.md](docs/server.md#configuration).

## Documentation

Everything about the project is in [docs/](docs/README.md): what it does, how the web and the server are built and talk to each other, the development conventions and how to make common changes. Start with [docs/README.md](docs/README.md).

Dictionary data: [CC-CEDICT](https://cc-cedict.org/) (CC BY-SA 4.0), [KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project) (EDRDG, CC BY-SA 4.0), kyūjitai→shinjitai table from [kyujitai](https://github.com/hakatashi/kyujitai.js) (MIT). Zhuyin and tone changes from [bopomofo](https://github.com/ChrisVilches/bopomofo) (MIT).
