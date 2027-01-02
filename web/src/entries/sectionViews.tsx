// Renderers for section payloads. Several kinds share the same section shapes.
import { Fragment, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { navigate, openWord } from "../nav.ts";
import type { Sections } from "../types.ts";
import { Dialog } from "../components/Dialog.tsx";
import { Block, Chips, cx, Example, Formula, IconButton, Pos, sep, SubHead, tile, tileBase, tileGl, tilePy, TONE, WordChip } from "../components/ui.tsx";
import { T } from "../components/Zh.tsx";
import { ZhuyinButtons, ZhuyinDetail, ZhuyinTitle, type ZhuyinPick } from "../components/Zhuyin.tsx";

type W = Sections["word"];
type H = Sections["hanzi"];
type Z = Sections["zh_text"];
type E = Sections["en_text"];
type G = Sections["grammar"];

/** A word (or phrase) on the left, an explanation on the right; stacked on phones. */
function Rows({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2.5">{children}</div>;
}

function Row({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1 sm:flex-row sm:gap-3.5">
      <div className="flex-none sm:min-w-32 [&>button]:w-full">{head}</div>
      <div className="flex-1">{children}</div>
    </div>
  );
}

const Para = ({ children }: { children: ReactNode }) => <p className="my-2.5">{children}</p>;

export function SynonymsView({ data }: { data: W["synonyms"] }) {
  const { t } = useTranslation();
  return (
    <>
      <SubHead>{t("views.synonyms")}</SubHead>
      <Rows>
        {data.synonyms.map((s, i) => (
          <Row key={i} head={<WordChip w={s} />}>{s.difference}</Row>
        ))}
      </Rows>
      {data.antonyms.length > 0 && (
        <>
          <SubHead>{t("views.antonyms")}</SubHead>
          <Chips>{data.antonyms.map((a, i) => <WordChip key={i} w={a} />)}</Chips>
        </>
      )}
    </>
  );
}

export function ExamplesView({ data }: { data: W["examples"] }) {
  return (
    <div>
      {data.examples.map((e, i) => (
        <Example key={i} zh={e.zh} en={e.en} note={e.note} tag={e.level} />
      ))}
    </div>
  );
}

export function CollocationsView({ data }: { data: W["collocations"] }) {
  const { t } = useTranslation();
  return (
    <>
      {data.measure_words.length > 0 && (
        <>
          <SubHead>{t("views.measureWords")}</SubHead>
          <Rows>
            {data.measure_words.map((m, i) => (
              <Row
                key={i}
                head={
                  <button className={tile} onClick={() => openWord(m.mw)}>
                    <span className="font-zh text-xl">{m.mw}</span>
                    <span className={tilePy}>{m.pinyin}</span>
                  </button>
                }
              >
                <T>{m.example}</T>
              </Row>
            ))}
          </Rows>
        </>
      )}
      <SubHead>{t("views.collocations")}</SubHead>
      <Rows>
        {data.collocations.map((c, i) => (
          <Row key={i} head={<div className="font-zh text-lg sm:min-w-40"><T>{c.phrase}</T></div>}>{c.en}</Row>
        ))}
      </Rows>
    </>
  );
}

export function RelatedView({ data }: { data: W["related"] }) {
  return (
    <>
      {data.groups.map((g, i) => (
        <div key={i}>
          <SubHead><T>{g.label}</T></SubHead>
          <Chips>{g.words.map((w, j) => <WordChip key={j} w={w} />)}</Chips>
        </div>
      ))}
    </>
  );
}

export function CharPart({ part, meaning, children }: { part: string; meaning: string; children?: ReactNode }) {
  return (
    <span className="mr-3 inline-flex items-center gap-1.5 font-zh-sans">
      <T>{part}</T> <span className="text-muted">{meaning}</span> {children}
    </span>
  );
}

export function HanziView({ data }: { data: W["hanzi"] }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-3 pt-3">
      {data.chars.map((c, i) => (
        <div key={i} className="flex gap-4">
          <button
            className="grid size-21 flex-none place-items-center rounded-lg border border-line bg-canvas tian-grid font-zh text-[56px] leading-none transition-colors hover:border-accent hover:text-accent"
            onClick={() => openWord(c.char)}
          >
            {c.char}
          </button>
          <div className="flex flex-col gap-0.5">
            <div><b className="font-semibold">{c.pinyin}</b> — {c.meaning_en}</div>
            <div className="text-muted"><T>{c.meaning_zh}</T></div>
            <div>{t("views.radical")} <T>{c.radical}</T> · <T>{c.structure}</T></div>
            <div>
              {c.components.map((p, j) => <CharPart key={j} part={p.part} meaning={p.meaning} />)}
            </div>
            <div><i>{t("views.inThisWord")}</i> <T>{c.contribution}</T></div>
            <div className="mt-1 rounded-md bg-canvas px-2.5 py-1">💡 <T>{c.mnemonic}</T></div>
          </div>
        </div>
      ))}
    </div>
  );
}

function MistakesList({ items }: { items: { wrong: string; right: string; why: string }[] }) {
  return (
    <div>
      {items.map((m, i) => (
        <div key={i} className={cx("py-2", sep)}>
          <div className="font-zh-sans text-pos-v line-through decoration-1">✗ <T>{m.wrong}</T></div>
          <div className="font-zh-sans text-pos-a">✓ <T>{m.right}</T></div>
          <div><T>{m.why}</T></div>
        </div>
      ))}
    </div>
  );
}

export function UsageView({ data }: { data: W["usage"] }) {
  const { t } = useTranslation();
  return (
    <>
      <SubHead>{t("views.patterns")}</SubHead>
      {data.patterns.map((p, i) => (
        <Block key={i}>
          <Formula><T>{p.pattern}</T></Formula>
          <div><T>{p.explanation}</T></div>
          <Example zh={p.example.zh} en={p.example.en} />
        </Block>
      ))}
      {data.common_mistakes.length > 0 && (
        <>
          <SubHead>{t("views.commonMistakes")}</SubHead>
          <MistakesList items={data.common_mistakes} />
        </>
      )}
    </>
  );
}

const th = "border-b border-line px-2.5 py-1 text-left text-xs font-semibold text-muted";
const td = "border-b border-line px-2.5 py-1";
const origin = "text-xs text-muted italic";

// The table and the tone changes are computed on the server (pronunciation.ts); the rest is the
// LLM's. Each part is labelled so the reader knows which to trust.
export function ReadingsView({ data }: { data: W["readings"] }) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  // The symbols opened in the dialog, the one shown last; Back pops it.
  const [picks, setPicks] = useState<ZhuyinPick[]>([]);
  const pick = picks.at(-1);
  const show = (next: ZhuyinPick[]) => {
    setPicks(next);
    dialog.current?.querySelector("[data-dialog-body]")?.scrollTo(0, 0);
  };
  const open = (p: ZhuyinPick) => {
    show([p]);
    dialog.current?.showModal();
  };
  return (
    <>
      <p className={cx(origin, "mt-3")}>{t("readings.computed")}</p>
      <div className="overflow-x-auto">
        <table className="mt-1.5 mb-2.5 w-full">
          <thead>
            <tr>{(["char", "pinyin", "tone", "initial", "final", "zhuyin"] as const).map((h) => <th key={h} className={th}>{t(`readings.${h}`)}</th>)}</tr>
          </thead>
          <tbody>
            {data.syllables.map((s, i) => {
              // A word with several readings (看 kān, kàn) gets a heading above each one's rows.
              // citations is missing from a server older than this view: no headings then.
              const citation = data.citations?.length > 1 && s.reading !== data.syllables[i - 1]?.reading && data.citations[s.reading];
              return (
                <Fragment key={i}>
                  {citation && (
                    <tr>
                      <td colSpan={6} className={cx(td, "pt-3 text-sm")}>
                        <b>{citation.pinyin}</b>
                        {citation.gloss && <span className="text-muted"> · {citation.gloss}</span>}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className={cx(td, "font-zh text-[22px]")}><T>{s.char}</T></td>
                    <td className={cx(td, "font-semibold", TONE[s.tone])}>{s.pinyin}</td>
                    <td className={td}>{s.tone === 5 ? t("readings.neutral") : s.tone}</td>
                    <td className={td}>{s.initial || "∅"}</td>
                    <td className={td}>{s.final}</td>
                    <td className={cx(td, "font-zh whitespace-nowrap")}><ZhuyinButtons zhuyin={s.zhuyin} onPick={(sym) => open({ row: i, sym })} /></td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {data.tone_sandhi.length > 0 && (
        <>
          <SubHead>{t("views.toneSandhi")}</SubHead>
          <ul className="list-disc pl-5.5 marker:text-accent">
            {data.tone_sandhi.map((c, i) => <li key={i}><b><T>{c.syllables.join(" ")}</T></b>: <T>{c.text}</T></li>)}
          </ul>
        </>
      )}
      <p className={cx(origin, "mt-4 border-t border-line pt-3")}>{t("readings.generated")}</p>
      {data.alternatives.length > 0 && (
        <>
          <SubHead>{t("views.otherReadings")}</SubHead>
          <ul className="list-disc pl-5.5 marker:text-accent">
            {data.alternatives.map((a, i) => <li key={i}><b>{a.pinyin}</b> — <T>{a.context}</T></li>)}
          </ul>
        </>
      )}
      {data.taiwan && <Para><b>{t("views.taiwan")}</b> <T>{data.taiwan}</T></Para>}
      {data.erhua && <Para><b>{t("views.erhua")}</b> <T>{data.erhua}</T></Para>}
      <Para><b>{t("views.tips")}</b> <T>{data.tips}</T></Para>
      <Dialog ref={dialog} title={pick && <ZhuyinTitle pick={pick} rows={data.syllables} />}>
        {picks.length > 1 && (
          <button className="mt-2 text-sm text-accent hover:underline" onClick={() => show(picks.slice(0, -1))}>
            ← {t("common.back")}
          </button>
        )}
        {pick && <ZhuyinDetail rows={data.syllables} pick={pick} onPick={(p) => show([...picks, p])} />}
      </Dialog>
    </>
  );
}

export function LookalikesView({ data }: { data: H["lookalikes"] }) {
  return (
    <div className="pt-3">
      <Rows>
        {data.chars.map((c, i) => (
          <Row
            key={i}
            head={
              <button className={tile} onClick={() => openWord(c.char)}>
                <span className="font-zh text-xl">{c.char}</span>
                <span className={tilePy}>{c.pinyin}</span>
                <span className={cx(tileGl, "max-w-56")}>{c.meaning_en}</span>
              </button>
            }
          >
            <T>{c.how_to_tell}</T>
          </Row>
        ))}
      </Rows>
    </div>
  );
}

export function HomophonesView({ data }: { data: H["homophones"] }) {
  return (
    <div className="pt-2">
      <Chips>
        {data.chars.map((c, i) => <WordChip key={i} w={{ word: c.char, pinyin: c.pinyin, gloss_en: c.meaning_en }} />)}
      </Chips>
    </div>
  );
}

export function GrammarDetailView({ data }: { data: Z["grammar"] }) {
  return (
    <>
      {data.points.map((p, i) => (
        <Block key={i}>
          <SubHead><T>{p.pattern}</T></SubHead>
          <Formula><T>{p.structure}</T></Formula>
          <div><T>{p.explanation}</T></div>
          {p.examples.map((e, j) => <Example key={j} zh={e.zh} en={e.en} />)}
        </Block>
      ))}
    </>
  );
}

export function ParaphrasesView({ data }: { data: Z["paraphrases"] }) {
  return (
    <div>
      {data.variants.map((v, i) => <Example key={i} zh={v.zh} en={v.en} note={v.note} tag={v.register} />)}
    </div>
  );
}

export function BreakdownView({ data }: { data: E["breakdown"] }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="my-2 font-zh text-[32px]/[1.5] font-medium">
        <T>{data.sentence}</T>
        <IconButton title={t("common.analyseSentence")} onClick={() => navigate(data.sentence, "zh_text")}>↗</IconButton>
      </div>
      <WordCards words={data.words} />
      <Para><T>{data.explanation}</T></Para>
    </>
  );
}

export function MistakesView({ data }: { data: G["mistakes"] }) {
  return <MistakesList items={data.common_mistakes} />;
}

export function CompareView({ data }: { data: G["compare"] }) {
  const { t } = useTranslation();
  return (
    <>
      {data.comparisons.map((c, i) => (
        <Block key={i}>
          <Formula>
            <T>{c.pattern}</T>
            <IconButton title={t("common.openGrammarPoint")} onClick={() => navigate(c.pattern, "grammar")}>↗</IconButton>
          </Formula>
          <div><T>{c.difference}</T></div>
          <Example zh={c.example.zh} en={c.example.en} />
        </Block>
      ))}
    </>
  );
}

/** Sentence as a row of word cards, color-coded by part of speech. */
export function WordCards({ words }: { words: { word: string; pinyin: string; pos: string; gloss_en?: string | null }[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {words.map((w, i) => (
        <button key={i} className={cx(tileBase, "min-w-16 items-center gap-0.5 text-center")} onClick={() => openWord(w.word)} title={w.pos}>
          <span className={tilePy}>{w.pinyin}</span>
          <span className="font-zh text-[26px]/[1.3]">{w.word}</span>
          <Pos pos={w.pos} />
          {w.gloss_en && <span className={cx(tileGl, "max-w-36")}>{w.gloss_en}</span>}
        </button>
      ))}
    </div>
  );
}
