import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { openWord } from "../nav.ts";
import type { KanjiInfo, ScriptRow } from "../types.ts";
import { Badge, Badges, Card, cx } from "./ui.tsx";
import { T } from "./Zh.tsx";

// Simplified / traditional / Japanese spellings side by side. Each row carries a `lang`
// attribute (and matching font) because unified Han code points are drawn differently in
// China, Taiwan and Japan; without it the comparison would show the same glyph three times.

const LANGS = {
  simplified: { lang: "zh-Hans", label: "简体", className: "font-zh" },
  traditional: { lang: "zh-Hant", label: "繁體", className: "font-hant" },
  japanese: { lang: "ja", label: "日本", className: "font-ja" },
} as const;

type Script = keyof typeof LANGS;

// Marks on a glyph cell (and the matching legend swatch).
const DIFF_T = "border-pos-n shadow-[inset_0_-3px_0_var(--color-pos-n)]";
const DIFF_J = "border-pos-d shadow-[inset_0_-3px_0_var(--color-pos-d)]";
const NOT_USED = "border-dashed border-pos-v bg-pos-v/10 text-muted";

function Glyphs({ text, script }: { text: string; script: Script }) {
  const { lang, className } = LANGS[script];
  return <span lang={lang} className={className}>{text}</span>;
}

/** Compact header line, e.g. "繁 學習 · 日 学習", or a note when all three agree. */
export function ScriptLine({ rows }: { rows: ScriptRow[] }) {
  const { t } = useTranslation();
  const differs = rows.some((r) => r.traditional !== r.simplified || r.japanese !== r.simplified);
  if (!differs) return <div className="text-xs text-muted">{t("scripts.same")}</div>;
  return (
    <div className="text-lg">
      {rows.map((r, i) => (
        <span key={i}>
          {i > 0 && <span className="text-muted"> / </span>}
          <span className="text-muted">繁 </span>
          <Glyphs text={r.traditional} script="traditional" />
          <span className="text-muted"> · 日 </span>
          <Glyphs text={r.japanese} script="japanese" />
        </span>
      ))}
    </div>
  );
}

function gradeLabel(k: KanjiInfo, t: TFunction): string {
  if (k.grade == null) return t("scripts.grade.rare");
  if (k.grade <= 6) return t("scripts.grade.school", { grade: k.grade });
  if (k.grade === 8) return t("scripts.grade.joyo");
  return t("scripts.grade.names");
}

function CompareTable({ row }: { row: ScriptRow }) {
  const { t } = useTranslation();
  if (!row.chars.length) {
    return (
      <div className="flex flex-col gap-0.5 text-[22px]">
        {(Object.keys(LANGS) as Script[]).map((s) => (
          <div key={s}><span className="text-sm text-muted">{LANGS[s].label}</span> <Glyphs text={row[s]} script={s} /></div>
        ))}
      </div>
    );
  }
  // Long words outgrow the card, so the table scrolls sideways instead of stretching the page.
  return (
    <div className="max-w-full overflow-x-auto">
      <table className="border-separate border-spacing-1">
        <tbody>
          {(Object.keys(LANGS) as Script[]).map((s) => (
            <tr key={s}>
              <th className="pr-1.5 text-right font-zh-sans text-xs font-medium text-muted">{LANGS[s].label}</th>
              {row.chars.map((c, i) => {
                const clickable = s !== "japanese";
                return (
                  <td
                    key={i}
                    className={cx(
                      "rounded-md border border-line bg-canvas p-0",
                      s === "traditional" && c.traditional !== c.simplified && DIFF_T,
                      s === "japanese" && c.japanese !== c.traditional && DIFF_J,
                      s === "japanese" && !c.kanji && NOT_USED,
                    )}
                  >
                    <button
                      className="block px-2.5 py-1.5 text-[34px] leading-none transition-colors enabled:hover:text-accent"
                      disabled={!clickable}
                      title={s === "japanese" ? (c.kanji ? undefined : t("scripts.notUsed")) : t("scripts.lookUpChar", { char: c[s] })}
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
    </div>
  );
}

function KanjiList({ rows }: { rows: ScriptRow[] }) {
  const { t } = useTranslation();
  const seen = new Set<string>();
  const chars = rows.flatMap((r) => r.chars).filter((c) => !seen.has(c.japanese) && seen.add(c.japanese));
  return (
    <div className="mt-3 flex flex-col gap-2.5 border-t border-dashed border-line pt-3">
      {chars.map((c) => (
        <div key={c.japanese} className="flex items-start gap-3.5">
          <span className="w-12 flex-none text-center text-4xl/[1.1]"><Glyphs text={c.japanese} script="japanese" /></span>
          {c.kanji ? (
            <div>
              <div lang="ja" className="flex flex-wrap gap-x-4 gap-y-1 font-ja-sans text-base">
                {c.kanji.on.length > 0 && <span><span className="text-xs text-muted">音</span> {c.kanji.on.join("、")}</span>}
                {c.kanji.kun.length > 0 && <span><span className="text-xs text-muted">訓</span> {c.kanji.kun.join("、")}</span>}
              </div>
              <div className="text-muted">{c.kanji.meanings.join(", ")}</div>
              <Badges>
                <Badge>{gradeLabel(c.kanji, t)}</Badge>
                {c.kanji.jlpt != null && <Badge>{t("scripts.jlpt", { level: c.kanji.jlpt })}</Badge>}
              </Badges>
            </div>
          ) : (
            <div className="text-muted">{t("scripts.notUsed")}</div>
          )}
        </div>
      ))}
    </div>
  );
}

// Labels under "scripts.relation" in locales/*.json.
const RELATIONS = {
  same: { label: "same", className: "bg-pos-a" },
  similar: { label: "similar", className: "bg-pos-n" },
  different: { label: "different", className: "bg-pos-v" },
  "not used": { label: "notUsed", className: "bg-pos-u" },
} as const;

export interface JapaneseWord {
  word: string | null;
  reading: string | null;
  relation: keyof typeof RELATIONS;
  note: string;
}

function Swatch({ className }: { className: string }) {
  return <i className={cx("mr-1 inline-block size-3 rounded-[3px] border border-line align-[-1px]", className)} />;
}

/** Full comparison card: per-character forms, kanji readings, and the LLM's word-level notes. */
export function JapaneseCard({ rows, word, note }: { rows: ScriptRow[]; word?: JapaneseWord; note?: string }) {
  const { t } = useTranslation();
  // The table only earns its space when some form differs (or a character isn't used in Japanese).
  const differs = rows.some(
    (r) => r.traditional !== r.simplified || r.japanese !== r.simplified || r.chars.some((c) => !c.kanji),
  );
  return (
    <Card title={t("scripts.title")}>
      {differs ? (
        <>
          <div className="flex flex-wrap gap-5">
            {rows.map((r, i) => <CompareTable key={i} row={r} />)}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span><Swatch className={DIFF_T} /> {t("scripts.legendTraditional")}</span>
            <span><Swatch className={DIFF_J} /> {t("scripts.legendJapanese")}</span>
            <span><Swatch className={NOT_USED} /> {t("scripts.legendNotUsed")}</span>
          </div>
        </>
      ) : (
        <div className="text-xs text-muted">{t("scripts.same")}</div>
      )}
      {word && (
        <div className="mt-3 border-t border-dashed border-line pt-2.5">
          <span className={cx("rounded-full px-2 py-px align-middle text-xs font-semibold text-on-tag", RELATIONS[word.relation].className)}>
            {t(`scripts.relation.${RELATIONS[word.relation].label}`)}
          </span>
          {word.word && (
            <span className="ml-2.5 text-[22px]">
              <Glyphs text={word.word} script="japanese" />
              {word.reading && <span lang="ja" className="text-muted"> ({word.reading})</span>}
            </span>
          )}
          <p className="mt-1.5"><T>{word.note}</T></p>
        </div>
      )}
      {note && <p className="my-3"><T>{note}</T></p>}
      <KanjiList rows={rows} />
    </Card>
  );
}
