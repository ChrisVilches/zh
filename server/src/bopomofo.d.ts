// Types for the parts of the bopomofo library (server/vendor/bopomofo, a git submodule) that
// zh uses: the server's pronunciation.ts and the web's Zhuyin dialog. The library is plain
// JavaScript; its full API is in its docs/api.md.
declare module "bopomofo" {
  export type Region = "all" | "mainland" | "taiwan";

  export interface SyllablePart {
    sym: string;
    role: "initial" | "medial" | "final" | "erhua";
    standard: boolean; // false for ㄫ, which isn't one of the 37 sounds
    notes: string[]; // ids of the sound's notes that apply here
  }

  export interface SyllableToken {
    type: "syllable";
    text: string;
    hanzi: string | null;
    pinyin: string; // tone marks
    numbered: string; // tone number
    tone: 1 | 2 | 3 | 4 | 5 | null;
    zhuyin: string;
    pinyinInitial: string | null;
    pinyinFinal: string | null;
    erhua: boolean;
    parts: SyllablePart[];
    toneNotes: string[]; // ids of the tone's notes that apply here
  }

  export interface OtherToken {
    type: "other";
    text: string;
  }

  export type BopomofoToken = SyllableToken | OtherToken;

  export interface Note {
    id: string;
    text: string;
    kind: "contextual" | "general";
    region: Region;
    relevant: boolean;
    at: number[]; // indices in tokens
  }

  export interface ToneNote extends Note {
    sandhi: boolean;
  }

  export interface Origin {
    char?: string;
    reading?: string;
    modern?: string;
    meaning?: string;
    why?: string;
    derivedFrom?: string;
    standIn?: { char?: string; reading?: string; meaning?: string; why: string };
  }

  export interface Sound {
    sym: string;
    category: "initial" | "medial" | "final";
    spellings: string[];
    ipa: string;
    place: string;
    term: string | null; // null for vowels, as are manner and aspiration
    manner: string | null;
    aspiration: string | null;
    hint: string;
    mouth: string;
    english: string[]; // best first
    differs: string;
    confuse: { sym: string; why: string }[];
    notes: Note[];
    example: { word: string; pinyin: string };
    origin: Origin;
    at?: number[]; // in a parse result
  }

  export interface Tone {
    tone: 1 | 2 | 3 | 4 | 5;
    mark: string;
    written: string;
    name: string;
    pitch: string | null;
    contour: string;
    hint: string;
    english: string[];
    differs: string;
    notes: ToneNote[];
    at?: number[]; // in a parse result
  }

  export interface Term {
    id: string;
    name: string;
    plain?: string;
    description: string;
  }

  export interface ParseResult {
    tokens: BopomofoToken[];
    sounds: Sound[];
    tones: Tone[];
  }

  export interface ParseOptions {
    tones?: "optional" | "required";
    region?: Region;
    context?: boolean;
    hanzi?: string | null;
  }

  const Bopomofo: {
    parse(input: string, options?: ParseOptions): ParseResult;
    sound(sym: string, options?: { region?: Region }): Sound | null;
    tones(options?: { region?: Region }): Tone[];
    terms(): { manner: Term[]; aspiration: Term[]; region: Term[] };
    VERSION: string;
  };
  export default Bopomofo;
}
