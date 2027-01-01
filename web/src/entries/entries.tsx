import { useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { navigate, openWord } from "../nav.ts";
import type { CharLocal, DictEntry, EntryOf, Sections as S, Token } from "../types.ts";
import {
  Badge, Badges, Block, Card, Chips, cx, Example, Formula, IconButton, isLongQuery, Markdown, Pill, Pos, Section, Sections, tile, tileGl,
  tilePy, Toggle, WordChip,
} from "../components/ui.tsx";
import { JapaneseCard, ScriptLine } from "../components/Scripts.tsx";
import { CopyButton } from "../components/CopyButton.tsx";
import { SpeakButton } from "../components/SpeakButton.tsx";
import { Ruby, T } from "../components/Zh.tsx";
import * as V from "./sectionViews.tsx";

// ---------------------------------------------------------------- shared

/** Entry header: big form on the left and details on the right, or a single column. */
function Head({ column, children }: { column?: boolean; children: ReactNode }) {
  return (
    <header
      className={cx(
        "mb-6 flex flex-col items-start",
        column ? "gap-1.5" : "gap-2.5 sm:flex-row sm:items-center sm:gap-7",
      )}
    >
      {children}
    </header>
  );
}

const Gloss = ({ children }: { children: ReactNode }) => <div className="text-[19px]/snug">{children}</div>;

const HeadPinyin = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-2 text-[22px] font-medium text-accent">{children}</div>
);

function Traditional({ text }: { text: string }) {
  const { t } = useTranslation();
  return <div className="text-muted">{t("entry.traditional")} <T>{text}</T></div>;
}

const SenseZh = ({ children }: { children: string }) => <div className="my-0.5 font-zh-sans text-muted"><T>{children}</T></div>;

// ---------------------------------------------------------------- word

export function WordEntry({ entry }: { entry: EntryOf<"word"> }) {
  const { t } = useTranslation();
  const { base: b, local, query } = entry;
  const sec = { kind: "word", query } as const;
  return (
    <>
      <Head>
        <Ruby className="font-zh text-[64px]/[1.1] font-semibold" text={b.headword} reading={b.pinyin} />
        <div>
          <HeadPinyin>{b.pinyin} <CopyButton text={query} /> <SpeakButton text={b.headword} /></HeadPinyin>
          {local.scripts ? <ScriptLine rows={local.scripts} /> : b.traditional !== b.headword && <Traditional text={b.traditional} />}
          <Gloss>{b.gloss_en}</Gloss>
          <Badges>
            {[...new Set(b.senses.map((s) => s.pos))].map((p) => <Pos key={p} pos={p} />)}
            <Badge>{b.frequency}</Badge>
            {b.hsk && <Badge>{b.hsk}</Badge>}
            <Badge>{b.register}</Badge>
          </Badges>
        </div>
      </Head>

      <Card title={t("word.meanings")}>
        <ol className="list-decimal pl-5.5 marker:text-muted">
          {b.senses.map((s, i) => (
            <li key={i} className="mb-3.5 last:mb-0">
              <div className="font-medium"><Pos pos={s.pos} /> {s.en}</div>
              <SenseZh>{s.zh}</SenseZh>
              <Example zh={s.example.zh} en={s.example.en} />
            </li>
          ))}
        </ol>
        {b.notes && <p className="mt-3 border-t border-dashed border-line pt-2.5"><T>{b.notes}</T></p>}
      </Card>

      {local.scripts && <JapaneseCard rows={local.scripts} word={b.japanese} />}

      {local.word && <LocalWordCard dict={local.word.dict} chars={local.word.chars} />}

      <Sections>
        <Section<S["word"]["synonyms"]> {...sec} name="synonyms" label={t("sections.word.synonyms")} render={(d) => <V.SynonymsView data={d} />} />
        <Section<S["word"]["examples"]> {...sec} name="examples" label={t("sections.word.examples")} render={(d) => <V.ExamplesView data={d} />} />
        <Section<S["word"]["collocations"]> {...sec} name="collocations" label={t("sections.word.collocations")} render={(d) => <V.CollocationsView data={d} />} />
        <Section<S["word"]["usage"]> {...sec} name="usage" label={t("sections.word.usage")} render={(d) => <V.UsageView data={d} />} />
        <Section<S["word"]["hanzi"]> {...sec} name="hanzi" label={t("sections.word.hanzi")} render={(d) => <V.HanziView data={d} />} />
        <Section<S["word"]["readings"]> {...sec} name="readings" label={t("sections.word.readings")} render={(d) => <V.ReadingsView data={d} />} />
        <Section<S["word"]["related"]> {...sec} name="related" label={t("sections.word.related")} render={(d) => <V.RelatedView data={d} />} />
      </Sections>
    </>
  );
}

/** Dictionary (CC-CEDICT) + per-character readings: deterministic, no LLM. */
function LocalWordCard({ dict, chars }: { dict: DictEntry[]; chars: CharLocal[] }) {
  const { t } = useTranslation();
  return (
    <Card title={t("entry.dictionary")}>
      {dict.length === 0 && <p className="text-muted">{t("entry.notInDictionary")}</p>}
      {dict.map((d, i) => (
        <div key={i} className="py-0.5">
          <span className="font-medium text-accent">{d.pinyin}</span>
          {d.traditional !== d.simplified && <span className="text-muted"> [<T>{d.traditional}</T>]</span>}
          <span> {d.definitions.join(" · ")}</span>
        </div>
      ))}
      {chars.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {chars.map((c, i) => (
            <button key={i} className={tile} onClick={() => openWord(c.char)}>
              <span className="font-zh text-[30px]/[1.3]">{c.char}</span>
              <span className={tilePy}>{c.readings.join(" / ")}</span>
              <span className={cx(tileGl, "max-w-56")}>{c.dict[0]?.definitions.slice(0, 2).join("; ")}</span>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- hanzi

export function HanziEntry({ entry }: { entry: EntryOf<"hanzi"> }) {
  const { t } = useTranslation();
  const { base: b, local, query } = entry;
  const sec = { kind: "hanzi", query } as const;
  return (
    <>
      <Head>
        <div className="grid size-[170px] flex-none place-items-center rounded-xl border border-line bg-paper tian-grid font-zh text-[120px] leading-none shadow-xs">
          {b.char}
        </div>
        <div>
          <HeadPinyin>{b.readings.map((r) => r.pinyin).join(" · ")} <CopyButton text={query} /> <SpeakButton text={b.char} /></HeadPinyin>
          {local.scripts ? <ScriptLine rows={local.scripts} /> : b.traditional !== b.char && <Traditional text={b.traditional} />}
          <Gloss>{b.gloss_en}</Gloss>
          <Badges>
            <Badge>
              <Trans i18nKey="hanzi.radical" values={{ meaning: b.radical_meaning }} components={{ r: <T>{b.radical}</T> }} />
            </Badge>
            <Badge>{t("hanzi.strokes", { count: b.stroke_count })}</Badge>
            <Badge><T>{b.structure}</T></Badge>
          </Badges>
        </div>
      </Head>

      <Card title={t("hanzi.readings")}>
        {b.readings.map((r, i) => (
          <Block key={i}>
            <div><b className="mr-1.5 text-lg font-semibold text-accent">{r.pinyin}</b> {r.meaning_en}</div>
            <SenseZh>{r.meaning_zh}</SenseZh>
            <Chips>{r.words.map((w, j) => <WordChip key={j} w={w} />)}</Chips>
          </Block>
        ))}
      </Card>

      <Card title={t("hanzi.composition")}>
        <Chips>
          {b.components.map((c, i) => (
            <V.CharPart key={i} part={c.part} meaning={c.meaning}><Badge>{c.role}</Badge></V.CharPart>
          ))}
        </Chips>
        <p className="mt-2"><T>{b.etymology}</T></p>
      </Card>

      {local.scripts && <JapaneseCard rows={local.scripts} note={b.japanese_note} />}

      {local.word && <LocalWordCard dict={local.word.dict} chars={[]} />}

      <Sections>
        <Section<S["hanzi"]["words"]> {...sec} name="words" label={t("sections.hanzi.words")} render={(d) => <V.RelatedView data={d} />} />
        <Section<S["hanzi"]["examples"]> {...sec} name="examples" label={t("sections.hanzi.examples")} render={(d) => <V.ExamplesView data={d} />} />
        <Section<S["hanzi"]["lookalikes"]> {...sec} name="lookalikes" label={t("sections.hanzi.lookalikes")} render={(d) => <V.LookalikesView data={d} />} />
        <Section<S["hanzi"]["homophones"]> {...sec} name="homophones" label={t("sections.hanzi.homophones")} render={(d) => <V.HomophonesView data={d} />} />
        <Section<S["hanzi"]["readings"]> {...sec} name="readings" label={t("sections.hanzi.readings")} render={(d) => <V.ReadingsView data={d} />} />
      </Sections>
    </>
  );
}

// ---------------------------------------------------------------- zh_text

export function ZhTextEntry({ entry }: { entry: EntryOf<"zh_text"> }) {
  const { t } = useTranslation();
  const { base: b, local, query } = entry;
  const sec = { kind: "zh_text", query } as const;
  const [seg, setSeg] = useState<"teacher" | "jieba">("teacher");
  return (
    <>
      <Head column>
        <div className={cx("font-zh font-medium", isLongQuery(b.text) ? "text-[24px]/[1.55]" : "text-[32px]/[1.5]")}><T>{b.text}</T> <CopyButton text={query} /> <SpeakButton text={b.text} /></div>
        <Gloss>{b.translation}</Gloss>
        <div className="text-muted">{t("zhText.literally", { text: b.literal })}</div>
        <Badges><Badge>{b.register}</Badge></Badges>
      </Head>

      {!b.natural && b.correction && (
        <div className="mb-3.5 rounded-xl border border-accent bg-accent-soft px-4 py-2.5">
          <b className="font-semibold text-accent">{t("zhText.correction")}</b> <T>{b.correction}</T>
        </div>
      )}

      <Card
        title={t("zhText.words")}
        aside={
          <Toggle
            options={[["teacher", t("zhText.teacher")], ["jieba", t("zhText.tokenizer")]]}
            value={seg}
            onChange={setSeg}
          />
        }
      >
        {seg === "teacher" ? <V.WordCards words={b.words.filter((w) => /\p{Script=Han}/u.test(w.word))} /> : <TokenTable tokens={local.tokens ?? []} />}
      </Card>

      {b.grammar_points.length > 0 && (
        <Card title={t("zhText.grammar")}>
          {b.grammar_points.map((g, i) => (
            <Block key={i}>
              <Formula>
                <T>{g.pattern}</T>
                <IconButton title={t("common.openGrammarPoint")} onClick={() => navigate(g.pattern, "grammar")}>↗</IconButton>
              </Formula>
              <div><T>{g.explanation}</T></div>
            </Block>
          ))}
        </Card>
      )}

      <Sections>
        <Section<S["zh_text"]["grammar"]> {...sec} name="grammar" label={t("sections.zh_text.grammar")} render={(d) => <V.GrammarDetailView data={d} />} />
        <Section<S["zh_text"]["paraphrases"]> {...sec} name="paraphrases" label={t("sections.zh_text.paraphrases")} render={(d) => <V.ParaphrasesView data={d} />} />
        <Section<S["zh_text"]["examples"]> {...sec} name="examples" label={t("sections.zh_text.examples")} render={(d) => <V.ExamplesView data={d} />} />
      </Sections>
    </>
  );
}

function TokenTable({ tokens }: { tokens: Token[] }) {
  const { t } = useTranslation();
  const words = tokens.filter((tok) => tok.pinyin);
  return (
    <>
      <p className="mb-2 text-xs text-muted">{t("zhText.tokenizerNote")}</p>
      <V.WordCards words={words.map((tok) => ({ word: tok.word, pinyin: tok.pinyin, pos: tok.pos, gloss_en: tok.gloss }))} />
    </>
  );
}

// ---------------------------------------------------------------- en_text

export function EnTextEntry({ entry }: { entry: EntryOf<"en_text"> }) {
  const { t } = useTranslation();
  const { base: b, query } = entry;
  const sec = { kind: "en_text", query } as const;
  return (
    <>
      <Head column>
        <div className={cx("font-semibold", isLongQuery(query) ? "text-[22px]/[1.35]" : "text-[28px]/[1.3]")}>“{query}”</div>
        <div className="text-muted">{b.interpretation}</div>
      </Head>
      <div className="mb-3.5 grid gap-3">
        {b.translations.map((tr, i) => (
          <div
            key={i}
            className={cx(
              "rounded-xl border bg-paper px-4.5 py-3.5 shadow-xs",
              i === 0 ? "border-accent ring-2 ring-accent-soft" : "border-line",
            )}
          >
            <div className="flex items-center gap-1.5">
              <Ruby className="font-zh text-[28px]/[1.6] font-medium" text={tr.zh} reading={tr.pinyin} />
              <SpeakButton text={tr.zh} />
              <IconButton title={t("common.analyseSentence")} onClick={() => navigate(tr.zh, "zh_text")}>↗</IconButton>
            </div>
            <Badges>{i === 0 && <Badge>{t("enText.best")}</Badge>}<Badge>{tr.register}</Badge></Badges>
            <div className="mt-1 text-muted">{t("enText.literally", { text: tr.back_translation })}</div>
            <div><T>{tr.note}</T></div>
          </div>
        ))}
      </div>
      {b.notes && <Card title={t("enText.notes")}><p><T>{b.notes}</T></p></Card>}
      <Sections>
        <Section<S["en_text"]["breakdown"]> {...sec} name="breakdown" label={t("sections.en_text.breakdown")} render={(d) => <V.BreakdownView data={d} />} />
        <Section<S["en_text"]["examples"]> {...sec} name="examples" label={t("sections.en_text.examples")} render={(d) => <V.ExamplesView data={d} />} />
        <Section<S["en_text"]["related"]> {...sec} name="related" label={t("sections.en_text.related")} render={(d) => <V.RelatedView data={d} />} />
      </Sections>
    </>
  );
}

// ---------------------------------------------------------------- grammar

export function GrammarEntry({ entry }: { entry: EntryOf<"grammar"> }) {
  const { t } = useTranslation();
  const { base: b, query } = entry;
  const sec = { kind: "grammar", query } as const;
  return (
    <>
      <Head column>
        <div className="font-zh text-[30px] font-semibold"><T>{b.name_zh}</T> <span className="font-sans text-2xl font-normal text-muted">· {b.name}</span></div>
        <Formula big><T>{b.structure}</T></Formula>
        <Gloss>{b.summary}</Gloss>
        <Badges><Badge>{b.level}</Badge></Badges>
      </Head>
      <Card title={t("grammar.explanation")}><Markdown text={b.explanation} /></Card>
      <Card title={t("grammar.examples")}>
        {b.examples.map((e, i) => <Example key={i} zh={e.zh} en={e.en} note={e.note} />)}
      </Card>
      <Sections>
        <Section<S["grammar"]["mistakes"]> {...sec} name="mistakes" label={t("sections.grammar.mistakes")} render={(d) => <V.MistakesView data={d} />} />
        <Section<S["grammar"]["compare"]> {...sec} name="compare" label={t("sections.grammar.compare")} render={(d) => <V.CompareView data={d} />} />
        <Section<S["grammar"]["examples"]> {...sec} name="examples" label={t("sections.grammar.examples")} render={(d) => <V.ExamplesView data={d} />} />
      </Sections>
    </>
  );
}

// ---------------------------------------------------------------- question

export function QuestionEntry({ entry }: { entry: EntryOf<"question"> }) {
  const { t } = useTranslation();
  const { base: b, query } = entry;
  return (
    <>
      <Head column>
        <div className={cx("font-semibold", isLongQuery(query) ? "text-[22px]/[1.35]" : "text-[28px]/[1.3]")}><T>{query}</T></div>
      </Head>
      <Card><Markdown text={b.answer} /></Card>
      {b.key_terms.length > 0 && (
        <Card title={t("question.keyTerms")}>
          <Chips>{b.key_terms.map((w, i) => <WordChip key={i} w={w} />)}</Chips>
        </Card>
      )}
      {b.follow_ups.length > 0 && (
        <div className="my-4 flex flex-wrap gap-2">
          {b.follow_ups.map((f, i) => (
            <Pill key={i} q={f}>{f}</Pill>
          ))}
        </div>
      )}
      <Sections>
        <Section<S["question"]["examples"]> kind="question" query={query} name="examples" label={t("sections.question.examples")} render={(d) => <V.ExamplesView data={d} />} />
      </Sections>
    </>
  );
}
