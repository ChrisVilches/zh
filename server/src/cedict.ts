import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface CedictEntry {
  traditional: string;
  simplified: string;
  pinyin: string; // tone marks, e.g. "yín háng"
  pinyinNumbered: string; // raw CEDICT form, e.g. "yin2 hang2"
  definitions: string[];
}

const here = path.dirname(fileURLToPath(import.meta.url));
const CEDICT_PATH = path.join(here, "..", "data", "cedict.txt");

const bySimplified = new Map<string, CedictEntry[]>();
const byTraditional = new Map<string, CedictEntry[]>();
let longestHeadword = 1; // in characters, bounds toSimplified's longest match

const LINE_RE = /^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/$/;

export function loadCedict(): number {
  if (!fs.existsSync(CEDICT_PATH)) {
    console.warn(`[cedict] ${CEDICT_PATH} missing; run \`npm run fetch-data\`. Continuing without dictionary.`);
    return 0;
  }
  let count = 0;
  for (const line of fs.readFileSync(CEDICT_PATH, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const m = LINE_RE.exec(line);
    if (!m) continue;
    const [, traditional, simplified, pinyinNumbered, defs] = m;
    const entry: CedictEntry = {
      traditional,
      simplified,
      pinyinNumbered,
      pinyin: numberedToMarks(pinyinNumbered),
      definitions: defs.split("/").filter(Boolean),
    };
    push(bySimplified, simplified, entry);
    if (traditional !== simplified) push(byTraditional, traditional, entry);
    longestHeadword = Math.max(longestHeadword, [...traditional].length, [...simplified].length);
    count++;
  }
  return count;
}

function push(map: Map<string, CedictEntry[]>, key: string, entry: CedictEntry) {
  const list = map.get(key);
  if (list) list.push(entry);
  else map.set(key, [entry]);
}

/** Exact lookup by simplified or traditional form; common senses first, surnames/variants last. */
export function lookup(word: string): CedictEntry[] {
  const list = bySimplified.get(word) ?? byTraditional.get(word) ?? [];
  return [...list].sort((a, b) => noise(a) - noise(b));
}

export function hasWord(word: string): boolean {
  return bySimplified.has(word) || byTraditional.has(word);
}

/**
 * Traditional characters -> simplified, by longest dictionary match so the word decides
 * ambiguous characters (乾淨 -> 干净, 乾隆 stays). A character valid in both scripts (著, 乾) is
 * converted only when the text has some traditional-only character (看著頭髮 -> 看着头发), so
 * simplified text comes back unchanged. Anything the dictionary doesn't know is kept as is.
 */
export function toSimplified(text: string): string {
  const chars = [...text];
  const traditional = chars.some((c) => byTraditional.has(c) && !bySimplified.has(c));
  let out = "";
  for (let i = 0; i < chars.length; ) {
    let n = Math.min(longestHeadword, chars.length - i);
    let word = chars.slice(i, i + n).join("");
    while (n > 1 && !hasWord(word)) word = chars.slice(i, i + --n).join("");
    const trad = traditional || !bySimplified.has(word) ? byTraditional.get(word) : undefined;
    out += trad ? [...trad].sort((a, b) => noise(a) - noise(b))[0].simplified : word;
    i += n;
  }
  return out;
}

/** Short English gloss for hover tooltips. Skips "variant of"/surname-only noise when possible. */
export function shortGloss(word: string): string | null {
  const entries = lookup(word);
  if (!entries.length) return null;
  return entries[0].definitions.slice(0, 3).join("; ");
}

function noise(e: CedictEntry): number {
  const d = e.definitions[0] ?? "";
  // Proper nouns (capitalized pinyin) and variant/surname entries are less useful as a default gloss.
  let score = 0;
  if (/^[A-Z]/.test(e.pinyinNumbered)) score += 2;
  if (/^(variant of|old variant|surname|see )/i.test(d)) score += 1;
  return score;
}

// --- numbered pinyin -> tone marks ---------------------------------------

const TONES: Record<string, string[]> = {
  a: ["ā", "á", "ǎ", "à", "a"],
  e: ["ē", "é", "ě", "è", "e"],
  i: ["ī", "í", "ǐ", "ì", "i"],
  o: ["ō", "ó", "ǒ", "ò", "o"],
  u: ["ū", "ú", "ǔ", "ù", "u"],
  ü: ["ǖ", "ǘ", "ǚ", "ǜ", "ü"],
};

export function numberedToMarks(s: string): string {
  return s
    .split(" ")
    .map((syl) => syllableToMarks(syl))
    .join(" ");
}

function syllableToMarks(raw: string): string {
  const m = /^([a-zA-ZüÜ:]+)([1-5])$/.exec(raw);
  if (!m) return raw.replace(/u:/g, "ü").replace(/U:/g, "Ü");
  let syl = m[1].replace(/u:/g, "ü").replace(/U:/g, "Ü");
  const tone = Number(m[2]) - 1;
  const lower = syl.toLowerCase();
  // Rules: a/e take the mark; in "ou" the o does; otherwise the last vowel.
  let idx = lower.search(/[ae]/);
  if (idx < 0) idx = lower.indexOf("ou");
  if (idx < 0) {
    for (let i = lower.length - 1; i >= 0; i--) {
      if ("iouü".includes(lower[i])) {
        idx = i;
        break;
      }
    }
  }
  if (idx < 0) return syl; // e.g. "r5", "m2"
  const ch = lower[idx];
  let marked = TONES[ch][tone];
  if (syl[idx] !== ch) marked = marked.toUpperCase();
  return syl.slice(0, idx) + marked + syl.slice(idx + 1);
}
