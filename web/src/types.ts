export type { Entry, Kind, Sections, SectionName, Token, DictEntry, CharLocal, KanjiInfo, ScriptRow, ReadingSyllable } from "../../server/src/schemas.ts";
export type { ErrorCode, ErrorParams, Problem } from "../../server/src/errors.ts";
import type { Entry, Kind } from "../../server/src/schemas.ts";

export type EntryOf<K extends Kind> = Extract<Entry, { kind: K }>;

// Every kind, in the type selector's order; a Record so a new kind can't be left out.
// (Taken from schemas.ts as a value, KINDS would pull zod into the bundle.) Their names
// are under "kind" in locales/*.json.
const KIND_ORDER: Record<Kind, true> = { word: true, hanzi: true, zh_text: true, en_text: true, grammar: true, question: true };
export const KINDS = Object.keys(KIND_ORDER) as Kind[];
