import type { Kind, Local } from "./schemas.ts";

export const KIND_DESCRIPTIONS: Record<Kind, string> = {
  word: "a single Chinese word, compound, chengyu or set phrase (more than one character, or a Han string that is clearly a lexical item)",
  hanzi: "a single Chinese character",
  zh_text: "a Chinese phrase or sentence (or longer text) to be translated and analysed",
  en_text: "English (word, phrase or sentence) the learner wants to say in Chinese",
  grammar: "a grammar point or pattern, e.g. '把字句', '是...的', 'the 了 particle', 'how to use 得'",
  question: "a free-form question or request about Chinese (differences between words, culture, how to say something in a situation, mixed English/Chinese, etc.)",
};

export function classifyPrompt(q: string): string {
  return `Classify the learner's query into exactly one kind.

Kinds:
${Object.entries(KIND_DESCRIPTIONS)
  .map(([k, d]) => `- ${k}: ${d}`)
  .join("\n")}

Prefer "word"/"hanzi"/"zh_text"/"en_text" when the query is just text to look up. Use "grammar" when it names a
grammar pattern. Use "question" when the learner is asking something rather than looking something up.

Query: ${JSON.stringify(q)}`;
}

const BASE_INSTRUCTIONS: Record<Kind, string> = {
  word: "Write the dictionary entry for this Chinese word. Cover every common sense (most common first).",
  hanzi: "Write the character entry for this Chinese character. Include every common reading.",
  zh_text: "Translate and analyse this Chinese text for the learner.",
  en_text: "Show the learner how to say this in Chinese. Give 2-4 translations, best first, with different registers if relevant.",
  grammar: "Explain this Chinese grammar point for the learner, with 4-6 examples.",
  question: "Answer the learner's question about Chinese. Be concise but complete, with examples.",
};

function localContext(local: Local): string {
  const parts: string[] = [];
  if (local.word?.dict.length) {
    parts.push(
      "CC-CEDICT entries:\n" +
        local.word.dict.map((e) => `- ${e.simplified} [${e.traditional}] ${e.pinyin}: ${e.definitions.join("; ")}`).join("\n"),
    );
  }
  if (local.tokens?.length) {
    parts.push("Tokenizer output (jieba, may be imperfect): " + local.tokens.map((t) => t.word).join(" | "));
  }
  return parts.length ? `\n\nContext:\n${parts.join("\n\n")}` : "";
}

export function basePrompt(kind: Kind, query: string, local: Local): string {
  return `${BASE_INSTRUCTIONS[kind]}\n\nQuery: ${JSON.stringify(query)}${localContext(local)}`;
}

export function sectionPrompt(kind: Kind, query: string, instruction: string, base: unknown, facts?: string | null): string {
  return `The learner is studying this ${kind.replace("_", " ")} entry and wants more detail.
${instruction}

Query: ${JSON.stringify(query)}

Existing entry (for consistency; don't repeat it verbatim):
${JSON.stringify(base)}${facts ? `\n\n${facts}` : ""}`;
}
