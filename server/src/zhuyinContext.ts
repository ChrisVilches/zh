// Parses a row of the readings table again with the rest of its reading, as the web's Zhuyin
// dialog does, so the bopomofo library marks the notes that apply in context (你 before 好,
// 一 before 天). Shared with the web, so browser-safe only; the library is a parameter because
// the web loads it lazily.
import type Bopomofo from "bopomofo";
import type { SyllableToken } from "bopomofo";
import type { ReadingSyllable } from "./schemas.ts";

/** The parse of the reading that row `row` belongs to, its syllable's token and index, and the reading's rows. */
export function parseRow(lib: typeof Bopomofo, rows: ReadingSyllable[], row: number) {
  const group = rows.flatMap((s, i) => (s.reading === rows[row].reading ? [i] : []));
  const chars = group.map((i) => rows[i].char);
  const r = lib.parse(group.map((i) => rows[i].numbered).join(" "), {
    tones: "required",
    hanzi: chars.every(Boolean) ? chars.join("") : null,
    region: "all",
  });
  const syllables = r.tokens.flatMap((t, i) => (t.type === "syllable" ? [i] : []));
  const at = syllables[group.indexOf(row)];
  return { r, at, token: r.tokens[at] as SyllableToken | undefined, group };
}
