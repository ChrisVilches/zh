import { openWord } from "../nav.ts";
import type { KanjiInfo, ScriptRow } from "../types.ts";
import { Badge, Card } from "./ui.tsx";
import { T } from "./Zh.tsx";

// Simplified / traditional / Japanese spellings side by side. Each row carries a `lang`
// attribute (and matching font) because unified Han code points are drawn differently in
// China, Taiwan and Japan; without it the comparison would show the same glyph three times.

const LANGS = {
  simplified: { lang: "zh-Hans", label: "简体", className: "lang-hans" },
  traditional: { lang: "zh-Hant", label: "繁體", className: "lang-hant" },
  japanese: { lang: "ja", label: "日本", className: "lang-ja" },
} as const;

type Script = keyof typeof LANGS;

function Glyphs({ text, script }: { text: string; script: Script }) {
  const { lang, className } = LANGS[script];
  return <span lang={lang} className={className}>{text}</span>;
}

/** Compact header line, e.g. "繁 學習 · 日 学習", or a note when all three agree. */
export function ScriptLine({ rows }: { rows: ScriptRow[] }) {
  const differs = rows.some((r) => r.traditional !== r.simplified || r.japanese !== r.simplified);
  if (!differs) return <div className="muted small">Same in simplified, traditional and Japanese</div>;
  return (
    <div className="script-line">
      {rows.map((r, i) => (
        <span key={i}>
          {i > 0 && <span className="muted"> / </span>}
          <span className="muted">繁 </span>
          <Glyphs text={r.traditional} script="traditional" />
          <span className="muted"> · 日 </span>
          <Glyphs text={r.japanese} script="japanese" />
        </span>
      ))}
    </div>
  );
}

function gradeLabel(k: KanjiInfo): string {
  if (k.grade == null) return "not jōyō (rare)";
  if (k.grade <= 6) return `jōyō · grade ${k.grade}`;
  if (k.grade === 8) return "jōyō";
  return "jinmeiyō (names)";
}

function CompareTable({ row }: { row: ScriptRow }) {
  if (!row.chars.length) {
    return (
      <div className="script-plain">
        {(Object.keys(LANGS) as Script[]).map((s) => (
          <div key={s}><span className="muted">{LANGS[s].label}</span> <Glyphs text={row[s]} script={s} /></div>
        ))}
      </div>
    );
  }
  return (
    <table className="script-table">
      <tbody>
        {(Object.keys(LANGS) as Script[]).map((s) => (
          <tr key={s}>
            <th>{LANGS[s].label}</th>
            {row.chars.map((c, i) => {
              const cls = [
                s === "traditional" && c.traditional !== c.simplified ? "diff-t" : "",
                s === "japanese" && c.japanese !== c.traditional ? "diff-j" : "",
                s === "japanese" && !c.kanji ? "not-used" : "",
              ].join(" ");
              const clickable = s !== "japanese";
              return (
                <td key={i} className={cls}>
                  <button
                    className="script-glyph"
                    disabled={!clickable}
                    title={s === "japanese" ? (c.kanji ? undefined : "Not used in Japanese") : `Look up ${c[s]}`}
                    onClick={() => clickable && openWord(c[s])}
                  >
                    <Glyphs text={c[s]} script={s} />
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function KanjiList({ rows }: { rows: ScriptRow[] }) {
  const seen = new Set<string>();
  const chars = rows.flatMap((r) => r.chars).filter((c) => !seen.has(c.japanese) && seen.add(c.japanese));
  return (
    <div className="kanji-list">
      {chars.map((c) => (
        <div key={c.japanese} className="kanji-row">
          <span className="kanji-glyph"><Glyphs text={c.japanese} script="japanese" /></span>
          {c.kanji ? (
            <div>
              <div lang="ja" className="kanji-readings">
                {c.kanji.on.length > 0 && <span><span className="muted small">音</span> {c.kanji.on.join("、")}</span>}
                {c.kanji.kun.length > 0 && <span><span className="muted small">訓</span> {c.kanji.kun.join("、")}</span>}
              </div>
              <div className="muted">{c.kanji.meanings.join(", ")}</div>
              <div className="badges">
                <Badge>{gradeLabel(c.kanji)}</Badge>
                {c.kanji.jlpt != null && <Badge>JLPT (old) {c.kanji.jlpt}</Badge>}
              </div>
            </div>
          ) : (
            <div className="muted">Not used in Japanese</div>
          )}
        </div>
      ))}
    </div>
  );
}

const RELATION_LABELS = {
  same: "same meaning",
  similar: "similar",
  different: "false friend",
  "not used": "not used in Japanese",
} as const;

export interface JapaneseWord {
  word: string | null;
  reading: string | null;
  relation: keyof typeof RELATION_LABELS;
  note: string;
}

/** Full comparison card: per-character forms, kanji readings, and the LLM's word-level notes. */
export function JapaneseCard({ rows, word, note }: { rows: ScriptRow[]; word?: JapaneseWord; note?: string }) {
  return (
    <Card title="Traditional & Japanese 繁體・日本">
      <div className="script-tables">
        {rows.map((r, i) => <CompareTable key={i} row={r} />)}
      </div>
      <div className="script-legend muted small">
        <span><i className="swatch diff-t" /> traditional differs from simplified</span>
        <span><i className="swatch diff-j" /> Japanese differs from traditional</span>
        <span><i className="swatch not-used" /> not used in Japanese</span>
      </div>
      {word && (
        <div className="ja-word">
          <span className={`relation relation-${word.relation.replace(" ", "-")}`}>{RELATION_LABELS[word.relation]}</span>
          {word.word && (
            <span className="ja-word-main">
              <Glyphs text={word.word} script="japanese" />
              {word.reading && <span lang="ja" className="muted"> ({word.reading})</span>}
            </span>
          )}
          <p><T>{word.note}</T></p>
        </div>
      )}
      {note && <p><T>{note}</T></p>}
      <KanjiList rows={rows} />
    </Card>
  );
}
