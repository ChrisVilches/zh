import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import type { KanjiInfo, ScriptRow } from "./schemas.ts";

// Japanese character forms and readings, all deterministic:
//   - kyūjitai → shinjitai table from the `kyujitai` package (MIT). Chinese traditional
//     characters mostly coincide with kyūjitai, so mapping them gives the modern Japanese form
//     (學→学, 氣→気, 驛→駅); characters not in the table are written the same in Japanese.
//   - KANJIDIC2 (EDRDG, CC BY-SA 4.0) for on/kun readings, meanings, grade and JLPT level.
//     A character missing from KANJIDIC2 is not used in Japanese.

const here = path.dirname(fileURLToPath(import.meta.url));
const KANJIDIC_PATH = path.join(here, "..", "data", "kanjidic2.xml");

const kyujitai: { kyuji: [string, string, ...unknown[]][] } = createRequire(import.meta.url)("kyujitai/data/kyujitai.json");
const OLD_TO_NEW = new Map<string, string>();
for (const [shin, kyu] of kyujitai.kyuji) {
  if ([...shin].length === 1 && [...kyu].length === 1 && !OLD_TO_NEW.has(kyu)) OLD_TO_NEW.set(kyu, shin);
}

const kanji = new Map<string, KanjiInfo>();

export function loadKanjidic(): number {
  if (!fs.existsSync(KANJIDIC_PATH)) {
    console.warn(`[kanjidic] ${KANJIDIC_PATH} missing; run \`npm run fetch-data\`. Continuing without Japanese readings.`);
    return 0;
  }
  const xml = fs.readFileSync(KANJIDIC_PATH, "utf8");
  const all = (block: string, re: RegExp) => [...block.matchAll(re)].map((m) => m[1]);
  for (const [block] of xml.matchAll(/<character>[\s\S]*?<\/character>/g)) {
    const char = /<literal>(.*?)<\/literal>/.exec(block)?.[1];
    if (!char) continue;
    const grade = /<grade>(\d+)<\/grade>/.exec(block)?.[1];
    const jlpt = /<jlpt>(\d+)<\/jlpt>/.exec(block)?.[1];
    kanji.set(char, {
      on: all(block, /<reading r_type="ja_on">(.*?)<\/reading>/g),
      kun: all(block, /<reading r_type="ja_kun">(.*?)<\/reading>/g),
      meanings: all(block, /<meaning>(.*?)<\/meaning>/g), // English only (others carry m_lang)
      grade: grade ? Number(grade) : null,
      jlpt: jlpt ? Number(jlpt) : null,
    });
  }
  return kanji.size;
}

/** Modern Japanese spelling of a traditional-character string. */
export function toJapanese(traditional: string): string {
  return [...traditional].map((c) => OLD_TO_NEW.get(c) ?? c).join("");
}

/** Simplified / traditional / Japanese forms side by side, aligned per character. */
export function scriptRow(simplified: string, traditional: string): ScriptRow {
  const s = [...simplified];
  const t = [...traditional];
  const aligned = s.length === t.length;
  const japanese = toJapanese(traditional);
  return {
    simplified,
    traditional,
    japanese,
    chars: aligned
      ? s.map((sc, i) => {
          const ja = OLD_TO_NEW.get(t[i]) ?? t[i];
          return { simplified: sc, traditional: t[i], japanese: ja, kanji: kanji.get(ja) ?? null };
        })
      : [],
  };
}
