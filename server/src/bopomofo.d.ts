// Types for the parts of the bopomofo library (server/vendor/bopomofo, a git submodule) that
// zh uses. The library is plain JavaScript; its full API is in its docs/api.md.
declare module "bopomofo" {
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
  }

  export interface OtherToken {
    type: "other";
    text: string;
  }

  export type BopomofoToken = SyllableToken | OtherToken;

  export interface ToneNote {
    id: string;
    text: string;
    relevant: boolean;
    sandhi: boolean;
    at: number[]; // indices in tokens
  }

  export interface ParseResult {
    tokens: BopomofoToken[];
    tones: { tone: number; notes: ToneNote[] }[];
  }

  export interface ParseOptions {
    tones?: "optional" | "required";
    region?: "all" | "mainland" | "taiwan";
    context?: boolean;
    hanzi?: string | null;
  }

  const Bopomofo: {
    parse(input: string, options?: ParseOptions): ParseResult;
    VERSION: string;
  };
  export default Bopomofo;
}
