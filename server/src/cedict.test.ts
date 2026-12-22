// Traditional -> simplified conversion used before text-to-speech. Needs server/data/cedict.txt
// (`npm run fetch-data -w server`). Run with `npm test -w server`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadCedict, toSimplified } from "./cedict.ts";

const loaded = loadCedict() > 0;

const CASES: [string, string][] = [
  ["腿酸了，誰來幫我按摩？", "腿酸了，谁来帮我按摩？"],
  ["我看著他的頭髮", "我看着他的头发"],
  ["衣服乾淨了", "衣服干净了"],
  ["乾隆皇帝喝茶時", "乾隆皇帝喝茶时"],
  // Already simplified, or valid in both scripts: unchanged.
  ["乾隆皇帝", "乾隆皇帝"],
  ["他的著作", "他的著作"],
  ["然后我们走了", "然后我们走了"],
  ["皇后", "皇后"],
  // Not in the dictionary.
  ["abc 123！", "abc 123！"],
];

for (const [input, expected] of CASES) {
  test(`toSimplified ${input}`, { skip: !loaded && "cedict.txt missing" }, () => {
    assert.equal(toSimplified(input), expected);
  });
}
