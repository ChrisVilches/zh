// Structured-output schemas. Each query is turned into one "kind" of entry; each kind has a
// base struct (filled on the first call) and optional sections the UI can request later
// ("pimping" the entry with more data). The web app imports these types with `import type`.
import { z } from "zod";

export const KINDS = ["word", "hanzi", "zh_text", "en_text", "grammar", "question"] as const;
export type Kind = (typeof KINDS)[number];

// ---------- shared pieces --------------------------------------------------

const Example = z.object({
  zh: z.string().describe("Natural Chinese sentence (simplified)"),
  en: z.string().describe("English translation"),
});

const WordRef = z.object({
  word: z.string(),
  pinyin: z.string().describe("Pinyin with tone marks"),
  gloss_en: z.string().describe("Short English gloss"),
});

const POS = z.enum([
  "noun", "verb", "adjective", "adverb", "measure word", "pronoun", "preposition", "conjunction",
  "particle", "numeral", "interjection", "onomatopoeia", "idiom", "set phrase", "proper noun", "other",
]);

// ---------- classification -------------------------------------------------

export const Classification = z.object({
  kind: z.enum(KINDS),
  query: z
    .string()
    .describe("The query, cleaned up (trimmed, obvious typos fixed). Keep the original language and script."),
});

// ---------- base structs ---------------------------------------------------

export const WordBase = z.object({
  headword: z.string().describe("Simplified form"),
  traditional: z.string(),
  pinyin: z.string().describe("Standard Mainland pinyin with tone marks, syllables of one word joined"),
  gloss_en: z.string().describe("A few-word English gloss"),
  senses: z.array(
    z.object({
      pos: POS,
      en: z.string().describe("English definition of this sense"),
      zh: z.string().describe("Monolingual definition in simple Chinese, in the style of 现代汉语词典"),
      example: Example,
    }),
  ),
  register: z.string().describe("e.g. neutral, colloquial, formal/written, literary, slang, regional"),
  frequency: z.enum(["very common", "common", "uncommon", "rare"]),
  hsk: z.string().nullable().describe("Approximate HSK level (e.g. 'HSK 3') or null"),
  notes: z.string().describe("Short usage notes in English; empty string if none"),
  japanese: z
    .object({
      word: z.string().nullable().describe("The closest Japanese word as normally written in Japanese (shinjitai kanji/kana), or null if none"),
      reading: z.string().nullable().describe("Its reading in hiragana, or null"),
      relation: z
        .enum(["same", "similar", "different", "not used"])
        .describe("same: same word & meaning in Japanese; similar: overlapping meaning or usage; different: false friend; not used: no such word in Japanese"),
      note: z.string().describe("For a learner who knows Japanese: how the Chinese and Japanese words compare (meaning, nuance, register, false-friend traps)"),
    })
    .describe("Comparison with Japanese for a learner who also knows Japanese"),
});

export const HanziBase = z.object({
  char: z.string(),
  traditional: z.string(),
  gloss_en: z.string(),
  readings: z.array(
    z.object({
      pinyin: z.string(),
      meaning_en: z.string(),
      meaning_zh: z.string().describe("Simple monolingual explanation"),
      words: z.array(WordRef).describe("2-4 common words using this reading"),
    }),
  ),
  radical: z.string(),
  radical_meaning: z.string(),
  components: z.array(z.object({ part: z.string(), meaning: z.string(), role: z.enum(["semantic", "phonetic", "form", "unknown"]) })),
  structure: z.string().describe("e.g. 左右结构, 上下结构, 独体字"),
  stroke_count: z.number(),
  etymology: z.string().describe("Brief, accurate origin of the character; say so if uncertain"),
  japanese_note: z
    .string()
    .describe("For a learner who knows Japanese: the Japanese form of this character and how its meanings/usage compare; say if it is not used in Japanese"),
});

export const ZhTextBase = z.object({
  text: z.string().describe("The Chinese text exactly as given"),
  translation: z.string().describe("Natural English translation"),
  literal: z.string().describe("Word-by-word literal translation"),
  natural: z.boolean().describe("Whether the input is natural, correct Chinese"),
  correction: z.string().nullable().describe("If not natural: the corrected sentence plus a short reason; otherwise null"),
  words: z.array(
    z.object({
      word: z.string(),
      pinyin: z.string(),
      pos: POS,
      gloss_en: z.string().describe("Meaning in this context"),
    }),
  ).describe("Every word of the text in order, segmented as a teacher would"),
  grammar_points: z.array(z.object({ pattern: z.string(), explanation: z.string() })).describe("Key structures, brief"),
  register: z.string(),
});

export const EnTextBase = z.object({
  interpretation: z.string().describe("What the English means / which sense is being translated"),
  translations: z.array(
    z.object({
      zh: z.string(),
      pinyin: z.string(),
      register: z.string().describe("neutral / casual / formal / written ..."),
      back_translation: z.string().describe("Literal English back-translation"),
      note: z.string().describe("When to use this one"),
    }),
  ).describe("Best translation first"),
  notes: z.string().describe("Pitfalls, cultural notes; empty string if none"),
});

export const GrammarBase = z.object({
  name: z.string().describe("English name of the grammar point"),
  name_zh: z.string().describe("Chinese name / the pattern itself"),
  structure: z.string().describe("Formula, e.g. 'Subj + 把 + Obj + Verb + Complement'"),
  level: z.string().describe("Approximate level, e.g. HSK 3 / intermediate"),
  summary: z.string().describe("One or two sentence summary in English"),
  explanation: z.string().describe("Clear explanation in English, may use short bullet lists with '- '"),
  examples: z.array(Example.extend({ note: z.string() })),
});

export const QuestionBase = z.object({
  answer: z
    .string()
    .describe("Answer in English with Chinese inline. Light markdown only: '## ' headings, '- ' bullets, **bold**, *italic*, `code`"),
  key_terms: z.array(WordRef),
  follow_ups: z.array(z.string()).describe("2-4 follow-up queries the learner might type next"),
});

export const BASES = {
  word: WordBase,
  hanzi: HanziBase,
  zh_text: ZhTextBase,
  en_text: EnTextBase,
  grammar: GrammarBase,
  question: QuestionBase,
} satisfies Record<Kind, z.ZodType>;

// ---------- sections -------------------------------------------------------

const Synonyms = z.object({
  synonyms: z.array(WordRef.extend({ difference: z.string().describe("How it differs in meaning/usage/register") })),
  antonyms: z.array(WordRef),
});

const Examples = z.object({
  examples: z.array(Example.extend({ level: z.enum(["beginner", "intermediate", "advanced"]), note: z.string() })),
});

const Collocations = z.object({
  measure_words: z.array(z.object({ mw: z.string(), pinyin: z.string(), example: z.string() })),
  collocations: z.array(z.object({ phrase: z.string(), en: z.string() })),
});

const Related = z.object({
  groups: z.array(z.object({ label: z.string().describe("e.g. 'Words with 学', 'Same topic', 'Compounds'"), words: z.array(WordRef) })),
});

const Hanzi = z.object({
  chars: z.array(
    z.object({
      char: z.string(),
      pinyin: z.string(),
      meaning_en: z.string(),
      meaning_zh: z.string(),
      radical: z.string(),
      components: z.array(z.object({ part: z.string(), meaning: z.string() })),
      structure: z.string(),
      mnemonic: z.string(),
      contribution: z.string().describe("What this character contributes to the word's meaning"),
    }),
  ),
});

const Usage = z.object({
  patterns: z.array(z.object({ pattern: z.string(), explanation: z.string(), example: Example })),
  common_mistakes: z.array(z.object({ wrong: z.string(), right: z.string(), why: z.string() })),
});

const ReadingSyllable = z.object({
  char: z.string(),
  pinyin: z.string(),
  tone: z.number().describe("1-4, 5 for neutral"),
  initial: z.string(),
  final: z.string(),
  zhuyin: z.string(),
  numbered: z.string().describe("The pinyin with a tone number (yi1)"),
  reading: z.number().describe("Which citation reading it comes from, so the web can parse it again with its neighbours"),
});

const Citation = z.object({
  pinyin: z.string().describe("A citation reading with tone marks (kān)"),
  gloss: z.string().nullable().describe("A short CC-CEDICT gloss of that reading, null when CC-CEDICT lacks the word"),
});

const ToneChange = z.object({
  id: z.string().describe("The bopomofo library's note id (yi-sandhi, third-third...)"),
  syllables: z.array(z.string()).describe("The syllables it's about, as hanzi (pinyin when they don't pair up)"),
  text: z.string(),
});

// What the LLM writes: the prose around the pronunciation, which pronunciation.ts computes.
const ReadingsProse = z.object({
  alternatives: z.array(z.object({ pinyin: z.string(), context: z.string() })).describe("Other readings and when they apply"),
  taiwan: z.string().nullable().describe("Taiwan standard reading if it differs, else null"),
  erhua: z.string().nullable(),
  tips: z.string().describe("Pronunciation tips for an English speaker"),
});

// The response: the computed syllables and tone changes, then the prose.
const Readings = z.object({
  syllables: z.array(ReadingSyllable),
  citations: z.array(Citation).describe("Each citation reading, in the order of the syllables' `reading`"),
  tone_sandhi: z.array(ToneChange).describe("Tone changes that apply when speaking (一, 不, third tones); empty if none"),
  ...ReadingsProse.shape,
});

const Lookalikes = z.object({
  chars: z.array(z.object({ char: z.string(), pinyin: z.string(), meaning_en: z.string(), how_to_tell: z.string() })),
});

const Homophones = z.object({
  chars: z.array(z.object({ char: z.string(), pinyin: z.string(), meaning_en: z.string() })),
});

const GrammarDetail = z.object({
  points: z.array(z.object({ pattern: z.string(), structure: z.string(), explanation: z.string(), examples: z.array(Example) })),
});

const Paraphrases = z.object({
  variants: z.array(Example.extend({ register: z.string(), note: z.string() })),
});

const Breakdown = z.object({
  sentence: z.string(),
  words: z.array(z.object({ word: z.string(), pinyin: z.string(), pos: POS, gloss_en: z.string() })),
  explanation: z.string(),
});

const Mistakes = z.object({
  common_mistakes: z.array(z.object({ wrong: z.string(), right: z.string(), why: z.string() })),
});

const Comparisons = z.object({
  comparisons: z.array(z.object({ pattern: z.string(), difference: z.string(), example: Example })),
});

interface SectionDef {
  schema: z.ZodType; // what the LLM fills
  response?: z.ZodType; // what the endpoint answers, when the server adds computed fields
  instruction: string;
}

export const SECTIONS = {
  word: {
    synonyms: { schema: Synonyms, instruction: "List near-synonyms (近义词) with precise differences, and antonyms." },
    examples: { schema: Examples, instruction: "Give 8 varied example sentences across levels, covering each sense." },
    collocations: { schema: Collocations, instruction: "Give measure words (if a noun) and frequent collocations (常用搭配)." },
    related: { schema: Related, instruction: "Group related words: words sharing its characters, same topic, compounds/derived words." },
    hanzi: { schema: Hanzi, instruction: "Break down each character of the word." },
    usage: { schema: Usage, instruction: "Explain grammatical usage patterns and common learner mistakes." },
    readings: { schema: ReadingsProse, response: Readings, instruction: "Explain the pronunciation: alternative readings, the Taiwan reading, erhua and tips." },
  },
  hanzi: {
    words: { schema: Related, instruction: "Group common words containing this character, by reading/meaning." },
    examples: { schema: Examples, instruction: "Give 6 example sentences using common words with this character." },
    lookalikes: { schema: Lookalikes, instruction: "List visually similar characters (形近字) and how to tell them apart." },
    homophones: { schema: Homophones, instruction: "List common characters with the same pinyin (ignore tone differences only if few)." },
    readings: { schema: ReadingsProse, response: Readings, instruction: "Explain the pronunciation of each reading of this character: when each applies, the Taiwan reading, erhua and tips." },
  },
  zh_text: {
    grammar: { schema: GrammarDetail, instruction: "Explain every grammar structure in the text in depth." },
    paraphrases: { schema: Paraphrases, instruction: "Give 5 other ways to say this, varying register (casual ↔ formal)." },
    examples: { schema: Examples, instruction: "Give 6 new sentences that reuse the key patterns/vocabulary of the text." },
  },
  en_text: {
    breakdown: { schema: Breakdown, instruction: "Break down the best translation word by word and explain its structure." },
    examples: { schema: Examples, instruction: "Give 6 example sentences using the best translation in context." },
    related: { schema: Related, instruction: "Group related Chinese vocabulary useful around this meaning." },
  },
  grammar: {
    mistakes: { schema: Mistakes, instruction: "List common learner mistakes with this pattern." },
    compare: { schema: Comparisons, instruction: "Compare with similar/confusable patterns." },
    examples: { schema: Examples, instruction: "Give 8 more example sentences across levels." },
  },
  question: {
    examples: { schema: Examples, instruction: "Give 6 example sentences illustrating the answer." },
  },
} satisfies Record<Kind, Record<string, SectionDef>>;

// ---------- API types ------------------------------------------------------

export type Bases = { [K in Kind]: z.infer<(typeof BASES)[K]> };
type SectionSchema<D> = D extends { response: infer Z extends z.ZodType } ? Z : D extends { schema: infer Z extends z.ZodType } ? Z : never;
export type Sections = { [K in Kind]: { [S in keyof (typeof SECTIONS)[K]]: z.infer<SectionSchema<(typeof SECTIONS)[K][S]>> } };
export type ReadingSyllable = z.infer<typeof ReadingSyllable>;
export type ToneChange = z.infer<typeof ToneChange>;
export type Citation = z.infer<typeof Citation>;
export type SectionName<K extends Kind> = keyof Sections[K] & string;

export interface DictEntry {
  traditional: string;
  simplified: string;
  pinyin: string;
  definitions: string[];
}

export interface CharLocal {
  char: string;
  readings: string[]; // all known readings (pinyin-pro)
  dict: DictEntry[];
}

export interface WordLocal {
  pinyin: string;
  dict: DictEntry[];
  chars: CharLocal[];
}

export interface Token {
  word: string;
  tag: string;
  pos: string;
  pinyin: string;
  gloss: string | null;
}

/** Deterministic data computed locally (dictionary, tokenizer), no LLM involved. */
/** KANJIDIC2 data for a character as used in Japanese. */
export interface KanjiInfo {
  on: string[]; // katakana
  kun: string[]; // hiragana, "." marks okurigana
  meanings: string[];
  grade: number | null; // 1-6 kyōiku, 8 other jōyō, 9-10 jinmeiyō
  jlpt: number | null; // old 4-level JLPT
}

/** One spelling of the headword in simplified, traditional and Japanese forms. */
export interface ScriptRow {
  simplified: string;
  traditional: string;
  japanese: string;
  /** Per-character alignment (empty if simplified and traditional differ in length). */
  chars: { simplified: string; traditional: string; japanese: string; kanji: KanjiInfo | null }[];
}

export interface Local {
  word?: WordLocal;
  tokens?: Token[];
  /** Several rows when one simplified form has multiple traditional forms (发 → 發 / 髮). */
  scripts?: ScriptRow[];
}

export type Entry = { [K in Kind]: { kind: K; query: string; local: Local; base: Bases[K] } }[Kind];
