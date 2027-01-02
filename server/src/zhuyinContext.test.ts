// The web's Zhuyin dialog parses each row of the readings table again with its reading
// (zhuyinContext.ts). If that ever stops finding a row's syllable, the dialog quietly falls back
// to explaining the symbols without their context, so these tests catch it instead. Run with
// `npm test -w server`.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import Bopomofo from "bopomofo";
import { pronounce } from "./pronunciation.ts";
import { parseRow } from "./zhuyinContext.ts";

const TONE_MARKS = "ˉˊˇˋ˙";

// [hanzi, citation readings]
const WORDS: [string, string[]][] = [
  ["你好", ["ni3 hao3"]],
  ["一天", ["yi1 tian1"]],
  ["日本", ["ri4 ben3"]],
  ["哪儿", ["na3 r5"]],
  ["谢谢", ["xie4 xie5"]],
  ["女儿", ["nu:3 er2"]],
  ["看", ["kan1", "kan4"]],
  ["AA制", ["A A zhi4"]],
  ["展览馆", ["zhan3 lan3 guan3"]],
];

describe("parseRow finds every row with its context", () => {
  for (const [hanzi, readings] of WORDS) {
    test(hanzi, () => {
      const rows = pronounce(hanzi, readings).syllables;
      rows.forEach((row, i) => {
        const { r, at, token, group } = parseRow(Bopomofo, rows, i);
        assert.ok(token, `row ${i} has no token`);
        assert.equal(token.zhuyin, row.zhuyin);
        assert.equal(token.hanzi, row.char || null);
        assert.ok(group.every((j) => rows[j].reading === row.reading), "the group mixes readings");
        for (const sym of Array.from(row.zhuyin).filter((c) => !TONE_MARKS.includes(c))) {
          const sound = r.sounds.find((s) => s.sym === sym);
          assert.ok(sound, `${sym} not in the parse`);
          assert.ok(sound.at?.includes(at), `${sym} not at row ${i}`);
        }
        assert.ok(r.tones.find((x) => x.tone === token.tone)?.at?.includes(at), `tone not at row ${i}`);
      });
    });
  }
});

// [hanzi, reading, row, "tone" or a symbol, the note id that must apply at that row]
const NOTES: [string, string, number, string, string][] = [
  ["你好", "ni3 hao3", 0, "tone", "third-third"],
  ["一天", "yi1 tian1", 0, "tone", "yi-sandhi"],
  ["第一", "di4 yi1", 1, "tone", "yi-kept"],
  ["不是", "bu4 shi4", 0, "tone", "bu-sandhi"],
  ["知道", "zhi1 dao4", 0, "ㄓ", "bare"],
];

describe("parseRow gives the notes that apply in context", () => {
  for (const [hanzi, reading, row, what, id] of NOTES) {
    test(`${hanzi} ${what} ${id}`, () => {
      const rows = pronounce(hanzi, [reading]).syllables;
      const { r, at, token } = parseRow(Bopomofo, rows, row);
      const notes = what === "tone" ? r.tones.find((x) => x.tone === token?.tone)?.notes : r.sounds.find((s) => s.sym === what)?.notes;
      assert.ok(notes?.find((n) => n.id === id)?.at.includes(at), `${id} doesn't apply at row ${row}`);
    });
  }
});
