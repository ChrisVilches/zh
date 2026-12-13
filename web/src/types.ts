export type { Entry, Kind, Sections, SectionName, Token, DictEntry, CharLocal, KanjiInfo, ScriptRow } from "../../server/src/schemas.ts";
import type { Entry, Kind } from "../../server/src/schemas.ts";

export type EntryOf<K extends Kind> = Extract<Entry, { kind: K }>;

export const KIND_LABELS: Record<Kind, string> = {
  word: "Word",
  hanzi: "Character",
  zh_text: "Chinese sentence",
  en_text: "English → Chinese",
  grammar: "Grammar",
  question: "Question",
};
