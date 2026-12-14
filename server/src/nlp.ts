import { Jieba } from "@node-rs/jieba";
import { dict } from "@node-rs/jieba/dict.js";
import { pinyin, polyphonic } from "pinyin-pro";
import { lookup, shortGloss } from "./cedict.ts";
import type { CharLocal, Token, WordLocal } from "./schemas.ts";

const jieba = Jieba.withDict(dict);

const HAN_RE = /\p{Script=Han}/u;
export const isHan = (s: string) => HAN_RE.test(s);
export const isAllHan = (s: string) => s.length > 0 && [...s].every((c) => HAN_RE.test(c));

// jieba (ICTCLAS-style) tags -> readable part of speech
const TAG_LABELS: Record<string, string> = {
  n: "noun", nr: "person name", ns: "place name", nt: "organization", nz: "proper noun", ng: "noun",
  t: "time word", s: "place word", f: "direction word",
  v: "verb", vd: "verb", vn: "verbal noun", vg: "verb", vi: "verb", vq: "verb",
  a: "adjective", ad: "adjective (adverbial)", an: "adjective (nominal)", ag: "adjective", b: "attributive",
  z: "descriptive", d: "adverb", dg: "adverb", r: "pronoun", rr: "pronoun", rz: "pronoun", m: "numeral",
  q: "measure word", mq: "numeral+measure", p: "preposition", c: "conjunction",
  u: "particle", uj: "particle 的", ul: "particle 了", uz: "particle 着", ug: "particle 过", uv: "particle 地", ud: "particle 得",
  y: "modal particle", e: "interjection", o: "onomatopoeia", i: "idiom", l: "set phrase", j: "abbreviation",
  x: "punctuation/other", w: "punctuation", eng: "foreign", k: "suffix", h: "prefix", g: "morpheme",
};

/** Word boundaries only, for clients whose Intl.Segmenter can't split Chinese (see web Zh.tsx). */
export function segment(text: string): string[] {
  return jieba.cut(text);
}

export function tokenize(text: string): Token[] {
  // Pinyin over the whole text so polyphones get context-aware readings (了 le vs liǎo).
  // Multi-character words get their own reading instead: pinyin-pro segments with its own
  // dictionary and can match a word across jieba's boundaries (学|生还|是 for 学生|还是).
  const chars = pinyin(text, { type: "all" });
  let i = 0;
  return jieba.tag(text).map(({ word, tag }) => {
    const len = [...word].length;
    const wordChars = len > 1 ? pinyin(word, { type: "all" }) : chars.slice(i, i + len);
    const py = wordChars.map((c) => c.pinyin).filter(Boolean).join(" ");
    i += len;
    const han = isHan(word);
    return {
      word,
      tag,
      pos: TAG_LABELS[tag] ?? TAG_LABELS[tag[0]] ?? tag,
      pinyin: han ? py : "",
      gloss: han ? shortGloss(word) : null,
    };
  });
}

export function charLocal(char: string): CharLocal {
  return {
    char,
    readings: polyphonic(char, { type: "array" })[0] ?? [],
    dict: lookup(char).map(({ traditional, simplified, pinyin, definitions }) => ({ traditional, simplified, pinyin, definitions })),
  };
}

export function wordLocal(word: string): WordLocal {
  return {
    pinyin: pinyin(word),
    dict: lookup(word).map(({ traditional, simplified, pinyin, definitions }) => ({ traditional, simplified, pinyin, definitions })),
    chars: [...word].filter(isHan).map(charLocal),
  };
}
