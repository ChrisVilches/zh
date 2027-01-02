// The deterministic part of the Readings section: each syllable's pinyin, tone, initial,
// final and Zhuyin, and the tone changes (一, 不, third tones), from the bopomofo library
// (server/vendor/bopomofo). The LLM writes only the prose around them. Readings are never
// rewritten: 一天 stays yī tiān, and its tone-change note says it's said yì.
import Bopomofo from "bopomofo";
import { pinyin } from "pinyin-pro";
import { lookup } from "./cedict.ts";
import type { Citation, ReadingSyllable, ToneChange } from "./schemas.ts";

export interface Pronunciation {
  syllables: ReadingSyllable[];
  citations: Citation[];
  tone_sandhi: ToneChange[];
}

/**
 * The citation readings of a word with tone numbers, as CC-CEDICT writes them (yi1 tian1),
 * one per distinct reading, each with a short gloss. pinyin-pro (without its 一/不 changes)
 * and no gloss when CC-CEDICT has none.
 */
export function citationReadings(word: string): { reading: string; gloss: string | null }[] {
  const seen = new Map<string, { reading: string; gloss: string | null }>();
  for (const e of lookup(word)) {
    const key = e.pinyinNumbered.toLowerCase();
    if (!seen.has(key)) seen.set(key, { reading: e.pinyinNumbered, gloss: shortGloss(e.definitions) });
  }
  if (seen.size) return [...seen.values()];
  return [{ reading: pinyin(word, { toneType: "num", toneSandhi: false }), gloss: null }];
}

/** The first sense, and the second when both are short, leaving out classifiers and surnames. */
export function shortGloss(definitions: string[]): string | null {
  const senses = definitions.filter((d) => !/^(CL:|surname )/.test(d));
  if (!senses.length) return null;
  return senses[1] && senses[0].length + senses[1].length <= 50 ? `${senses[0]}; ${senses[1]}` : senses[0];
}

/**
 * Parses each reading of `hanzi` and merges them: every syllable, each reading with its gloss
 * (`glosses[i]` for `readings[i]`), and each tone change once.
 */
export function pronounce(hanzi: string, readings: string[], glosses: (string | null)[] = []): Pronunciation {
  const syllables: ReadingSyllable[] = [];
  const citations: Citation[] = [];
  const changes = new Map<string, ToneChange>();
  for (const [index, reading] of readings.entries()) {
    const r = Bopomofo.parse(reading, { tones: "required", hanzi, region: "mainland" });
    citations.push({ pinyin: r.tokens.map((t) => (t.type === "syllable" ? t.pinyin : t.text)).join(" "), gloss: glosses[index] ?? null });
    for (const t of r.tokens) {
      if (t.type !== "syllable") continue;
      syllables.push({
        char: t.hanzi ?? "",
        pinyin: t.pinyin,
        tone: t.tone ?? 5,
        initial: t.pinyinInitial ?? "",
        final: t.pinyinFinal ?? "",
        zhuyin: t.zhuyin,
        numbered: t.numbered,
        reading: index,
      });
    }
    for (const note of r.tones.flatMap((t) => t.notes)) {
      if (!note.sandhi || !note.relevant) continue;
      const at = note.at.map((i) => r.tokens[i]).filter((t) => t.type === "syllable");
      const change = { id: note.id, syllables: at.map((t) => t.hanzi ?? t.pinyin), text: note.text };
      const key = `${change.id}|${change.syllables.join(" ")}|${change.text}`;
      if (!changes.has(key)) changes.set(key, change);
    }
  }
  return { syllables, citations, tone_sandhi: [...changes.values()] };
}

export function pronunciation(word: string): Pronunciation {
  const readings = citationReadings(word);
  return pronounce(word, readings.map((c) => c.reading), readings.map((c) => c.gloss));
}

/** The computed facts as context for the LLM, which writes the prose around them. */
export function pronunciationFacts(p: Pronunciation): string {
  const rows = p.syllables.map((s) => `${s.char} ${s.pinyin} (tone ${s.tone}, ${s.zhuyin})`).join("; ");
  const changes = p.tone_sandhi.length
    ? p.tone_sandhi.map((c) => `- ${c.syllables.join(" ")}: ${c.text}`).join("\n")
    : "none";
  return `Pronunciation, computed from the dictionary readings (authoritative; the learner sees it next to your text, so don't repeat it, and don't contradict it):
Syllables: ${rows}
Tone changes:
${changes}`;
}
