// Checks each phrase in readings.cases.ts with both segmenters the app uses: jieba (server)
// and Intl.Segmenter (web). Run with `npm test -w server`.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Jieba } from "@node-rs/jieba";
import { dict } from "@node-rs/jieba/dict.js";
import { READING_CASES } from "./readings.cases.ts";
import { readWords } from "./readings.ts";

const jieba = Jieba.withDict(dict);
const segmenter = new Intl.Segmenter("zh", { granularity: "word" });
const SEGMENTERS: Record<string, (text: string) => string[]> = {
  jieba: (text) => jieba.cut(text),
  intl: (text) => [...segmenter.segment(text)].map((s) => s.segment),
};

/** "他[长][得]很高" -> the plain text and the positions of the bracketed characters. */
function parse(marked: string): { text: string; positions: number[] } {
  let text = "";
  const positions: number[] = [];
  let inside = false;
  for (const ch of marked) {
    if (ch === "[") inside = true;
    else if (ch === "]") inside = false;
    else {
      if (inside) positions.push([...text].length);
      text += ch;
    }
  }
  return { text, positions };
}

test("every case marks one expected syllable per bracketed character", () => {
  for (const { text, expected } of READING_CASES) {
    const { positions } = parse(text);
    assert.ok(positions.length > 0, `${text}: nothing in brackets`);
    assert.equal(expected.split(" ").length, positions.length, `${text}: ${positions.length} bracketed, expected "${expected}"`);
  }
});

for (const [name, cut] of Object.entries(SEGMENTERS)) {
  describe(`readings (${name})`, () => {
    for (const { text: marked, expected, known } of READING_CASES) {
      test(marked, (t) => {
        const { text, positions } = parse(marked);
        const syllables = readWords(text, cut(text)).flat();
        const got = positions.map((p) => syllables[p]).join(" ");
        if (!known) assert.equal(got, expected, `${marked}: full reading ${syllables.join(" ")}`);
        // A known misreading is reported as skipped; once it reads right, drop its note.
        else if (got === expected) assert.fail(`${marked} now reads right: remove its \`known\` note`);
        else t.skip(`known: reads ${got}`);
      });
    }
  });
}
