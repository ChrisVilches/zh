// The Readings section's computed syllables and tone changes (bopomofo library). Run with
// `npm test -w server`.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { z } from "zod";
import { loadCedict } from "./cedict.ts";
import { pronounce, pronunciation, shortGloss } from "./pronunciation.ts";
import { SECTIONS } from "./schemas.ts";

const loaded = loadCedict() > 0;

// [hanzi, citation reading, expected tone changes as "id@syllables"]
const CASES: [string, string, string[]][] = [
  ["一天", "yi1 tian1", ["yi-sandhi@一"]],
  ["衣服", "yi1 fu5", []],
  ["第一", "di4 yi1", ["yi-kept@一"]],
  ["不是", "bu4 shi4", ["bu-sandhi@不"]],
  ["你好", "ni3 hao3", ["third-third@你"]],
  ["谢谢", "xie4 xie5", []],
  ["好吃", "hao3 chi1", []], // the half third isn't a tone change
];

describe("pronounce", () => {
  for (const [hanzi, reading, expected] of CASES) {
    test(`${hanzi} ${reading}`, () => {
      const got = pronounce(hanzi, [reading]).tone_sandhi.map((c) => `${c.id}@${c.syllables.join(" ")}`);
      assert.deepEqual(got, expected);
    });
  }

  test("the reading is not rewritten", () => {
    const [yi] = pronounce("一天", ["yi1 tian1"]).syllables;
    assert.deepEqual(yi, { char: "一", pinyin: "yī", tone: 1, initial: "", final: "yi", zhuyin: "ㄧ", numbered: "yi1", reading: 0 });
  });

  test("letters in a CC-CEDICT reading aren't syllables", () => {
    const { syllables } = pronounce("AA制", ["A A zhi4"]);
    assert.deepEqual(syllables.map((s) => s.pinyin), ["zhì"]);
  });

  test("several readings give every syllable and merge the tone changes", () => {
    const p = pronounce("一", ["yi1", "yi1"]);
    assert.deepEqual(p.syllables.map((s) => s.pinyin), ["yī", "yī"]);
    assert.deepEqual(p.syllables.map((s) => s.reading), [0, 1]);
    assert.equal(p.tone_sandhi.length, 1);
  });
});

describe("citations", () => {
  test("one per reading, with tone marks and its gloss, letters kept", () => {
    assert.deepEqual(pronounce("看", ["kan1", "kan4"], ["to look after", null]).citations, [
      { pinyin: "kān", gloss: "to look after" },
      { pinyin: "kàn", gloss: null },
    ]);
    assert.equal(pronounce("AA制", ["A A zhi4"]).citations[0].pinyin, "A A zhì");
  });

  test("shortGloss", () => {
    assert.equal(shortGloss(["to look after; to take care of", "to guard; to watch over"]), "to look after; to take care of");
    assert.equal(shortGloss(["still", "still in progress", "still more"]), "still; still in progress");
    assert.equal(shortGloss(["surname Zhang", "chief", "head"]), "chief; head");
    assert.equal(shortGloss(["bank", "CL:家[jia1]"]), "bank");
    assert.equal(shortGloss(["surname Kan"]), null);
  });
});

describe("pronunciation", { skip: !loaded && "cedict.txt missing" }, () => {
  test("看 has a citation with a gloss for each reading", () => {
    const { citations, syllables } = pronunciation("看");
    assert.deepEqual(new Set(citations.map((c) => c.pinyin)), new Set(["kān", "kàn"]));
    assert.ok(citations.every((c) => c.gloss), JSON.stringify(citations));
    assert.deepEqual(syllables.map((s) => citations[s.reading].pinyin), syllables.map((s) => s.pinyin));
  });

  test("了 parses each CC-CEDICT reading", () => {
    const pinyins = pronunciation("了").syllables.map((s) => s.pinyin);
    assert.ok(pinyins.includes("le") && pinyins.includes("liǎo"), pinyins.join(" "));
  });

  test("the citation reading, not pinyin-pro's changed one", () => {
    const p = pronunciation("一个");
    assert.equal(p.syllables[0].pinyin, "yī");
    assert.deepEqual(p.tone_sandhi.map((c) => c.id), ["yi-sandhi"]);
  });
});

// The LLM's readings schema must not ask for a computed field: /api/section would throw its
// answer away (the computed value is merged last), so it would only be wasted work.
test("the LLM's readings schema has no computed field", () => {
  const computed = Object.keys(pronounce("你好", ["ni3 hao3"]));
  for (const kind of ["word", "hanzi"] as const) {
    const fields = Object.keys((SECTIONS[kind].readings.schema as z.ZodObject).shape);
    assert.deepEqual(fields.filter((f) => computed.includes(f)), [], kind);
  }
});
