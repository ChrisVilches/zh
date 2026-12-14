// Pinyin for running text, shared by the server's tokenizer and the web app's ruby text.
//
// pinyin-pro reads a sentence by splitting it into words with its own dictionary. That
// gets most polyphones right (银行 háng, 行长 zhǎng), with two kinds of mistakes we patch:
//   - It can match a word across real word boundaries: 学生还是 becomes 学|生还|是, reading
//     还 as huán. So words from our segmenter are also read on their own (see readWords).
//     A single-character word can still be pulled into such a match (醒目|的 read as 目的
//     mù dì), so the particles 的 and 了 standing alone are fixed by rule below.
//   - A character it reads alone, outside any dictionary word, gets its default reading,
//     which for the particles 得 and 地 is the wrong one most of the time (跑得快 dé,
//     慢慢地 dì). A few rules below fix those from the neighbouring characters.
// Phrases neither catches go in readingOverrides.ts.
import { customPinyin, OutputFormat, pinyin, segment } from "pinyin-pro";
import { READING_OVERRIDES } from "./readingOverrides.ts";

customPinyin(READING_OVERRIDES);

const HAN = /\p{Script=Han}/u;
// 得 is dé ("get") in these words, which pinyin-pro reads character by character because
// their readings are the default ones: 获得 取得 赢得 求得 博得 难得 心得 所得 夺得 习得
// 应得 不得 只得 彼得 值得, and 得到 得以 得名 得分 得奖 得主 得失 得益 得知 得逞 得手 得罪.
const DE2_BEFORE = new Set([..."获取赢求博难心所夺习应不只彼值"]);
const DE2_AFTER = new Set([..."到以名分奖主失益知逞手罪"]);
// A subject this short before 得 makes it the modal "must" (我得走 děi), not the particle.
const PRONOUNS = new Set([..."我你您他她它咱们"]);
// jieba keeps a measure word with these (这块|地), and the 地 after it is the noun.
const DEMONSTRATIVES = new Set([..."这那哪每一"]);

interface Span {
  start: number;
  end: number;
  override: boolean; // one of READING_OVERRIDES, which we trust over our segmenter
}

/** The pinyin-pro word each character of `text` was read in, as character offsets. */
function wordSpans(text: string): Span[] {
  const spans: Span[] = [];
  for (const word of segment(text, { format: OutputFormat.AllArray })) {
    const origin = word.map((c) => c.origin).join("");
    const span = { start: spans.length, end: spans.length + [...origin].length, override: origin in READING_OVERRIDES };
    for (const _ of origin) spans.push(span);
  }
  return spans;
}

/**
 * Pinyin for `text`, one syllable per character, grouped by `words` (a segmentation of
 * `text`). Non-Chinese characters come back as themselves.
 */
export function readWords(text: string, words: string[]): string[][] {
  const chars = [...text];
  const whole = pinyin(text, { type: "array" });
  const wholeSpans = wordSpans(text);
  const read: string[] = [];
  const lengths: number[] = []; // length of the pinyin-pro word each character was read in
  const wordLens: number[] = []; // length of each character's word in `words`
  let i = 0;
  for (const word of words) {
    const len = [...word].length;
    const end = i + len;
    wordLens.push(...Array<number>(len).fill(len));
    // A multi-character word is also read on its own, and each character takes that reading
    // when the sentence's pinyin-pro word crosses the word's edges (学|生还|是) or the word
    // alone matches a dictionary word (in a long sentence pinyin-pro sometimes misses one).
    // Otherwise it keeps the sentence's reading, which has the context single characters
    // need (了, and 一 and 不 change tone with the next syllable), as does a match from our
    // overrides, which we trust over our segmenter (很好|奇 is 好奇 hào qí).
    const alone = len > 1 ? pinyin(word, { type: "array" }) : [];
    const aloneSpans = len > 1 ? wordSpans(word) : [];
    for (let j = 0; j < len; j++) {
      const s = wholeSpans[i + j];
      const a = aloneSpans[j];
      const crosses = s.start < i || s.end > end;
      if (len > 1 && !s.override && (crosses || a.end - a.start > 1)) {
        read.push(alone[j]);
        lengths.push(a.end - a.start);
      } else {
        read.push(whole[i + j]);
        lengths.push(s.end - s.start);
      }
    }
    i = end;
  }

  for (let k = 0; k < chars.length; k++) {
    const prev = chars[k - 1] ?? "";
    const next = chars[k + 1] ?? "";
    if (!HAN.test(prev)) continue;
    // 受不了了: the second 了 is the particle, though pinyin-pro reads 了了 as one word
    if (chars[k] === "了" && prev === "了" && wordLens[k] === 1) read[k] = "le";
    // 醒目|的: 的 on its own is the particle, though pinyin-pro reads 目的 (mù dì) as one word
    if (chars[k] === "的" && wordLens[k] === 1) read[k] = "de";
    if (lengths[k] !== 1) continue; // read inside a dictionary word, trust it
    const nextIsHan = HAN.test(next);
    switch (chars[k]) {
      case "得": // 跑得快 de, 我得走 děi, 获得 / 我得了感冒 dé
        if (DE2_BEFORE.has(prev) || DE2_AFTER.has(next)) break;
        if (!PRONOUNS.has(prev)) read[k] = "de";
        else if (next !== "了") read[k] = "děi";
        break;
      case "地": // 慢慢地 and 高兴地 de (before the verb they describe); 这块地 and 醒目的地貌 stay dì
        if (!nextIsHan) break;
        if (prev === chars[k - 2]) read[k] = "de";
        else if (wordLens[k] === 1 && wordLens[k - 1] > 1 && !DEMONSTRATIVES.has(chars[k - wordLens[k - 1]])) read[k] = "de";
        break;
    }
  }

  const out: string[][] = [];
  i = 0;
  for (const word of words) {
    const len = [...word].length;
    out.push(read.slice(i, i + len));
    i += len;
  }
  return out;
}
