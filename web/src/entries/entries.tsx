import { useState } from "react";
import { navigate, openWord } from "../nav.ts";
import type { CharLocal, DictEntry, EntryOf, Sections, Token } from "../types.ts";
import { Badge, Card, Example, Markdown, Pos, Section, WordChip } from "../components/ui.tsx";
import { JapaneseCard, ScriptLine } from "../components/Scripts.tsx";
import { SpeakButton } from "../components/SpeakButton.tsx";
import { Ruby, T } from "../components/Zh.tsx";
import * as V from "./sectionViews.tsx";

type S = Sections;

// ---------------------------------------------------------------- word

export function WordEntry({ entry }: { entry: EntryOf<"word"> }) {
  const { base: b, local, query } = entry;
  const sec = { kind: "word", query } as const;
  return (
    <>
      <header className="entry-head">
        <Ruby className="headword" text={b.headword} reading={b.pinyin} />
        <div className="head-meta">
          <div className="head-pinyin">{b.pinyin} <SpeakButton text={b.headword} /></div>
          {local.scripts ? <ScriptLine rows={local.scripts} /> : b.traditional !== b.headword && <div className="muted">Traditional <T>{b.traditional}</T></div>}
          <div className="head-gloss">{b.gloss_en}</div>
          <div className="badges">
            {[...new Set(b.senses.map((s) => s.pos))].map((p) => <Pos key={p} pos={p} />)}
            <Badge>{b.frequency}</Badge>
            {b.hsk && <Badge>{b.hsk}</Badge>}
            <Badge>{b.register}</Badge>
          </div>
        </div>
      </header>

      <Card title="Meanings 释义">
        <ol className="senses">
          {b.senses.map((s, i) => (
            <li key={i}>
              <div className="sense-head"><Pos pos={s.pos} /> {s.en}</div>
              <div className="sense-zh"><T>{s.zh}</T></div>
              <Example zh={s.example.zh} en={s.example.en} />
            </li>
          ))}
        </ol>
        {b.notes && <p className="notes"><T>{b.notes}</T></p>}
      </Card>

      {local.scripts && <JapaneseCard rows={local.scripts} word={b.japanese} />}

      {local.word && <LocalWordCard dict={local.word.dict} chars={local.word.chars} />}

      <div className="sections">
        <Section<S["word"]["synonyms"]> {...sec} name="synonyms" label="Synonyms & antonyms" render={(d) => <V.SynonymsView data={d} />} />
        <Section<S["word"]["examples"]> {...sec} name="examples" label="More example sentences" render={(d) => <V.ExamplesView data={d} />} />
        <Section<S["word"]["collocations"]> {...sec} name="collocations" label="Collocations & measure words" render={(d) => <V.CollocationsView data={d} />} />
        <Section<S["word"]["usage"]> {...sec} name="usage" label="Usage & grammar" render={(d) => <V.UsageView data={d} />} />
        <Section<S["word"]["hanzi"]> {...sec} name="hanzi" label="Character breakdown" render={(d) => <V.HanziView data={d} />} />
        <Section<S["word"]["readings"]> {...sec} name="readings" label="Pronunciation in detail" render={(d) => <V.ReadingsView data={d} />} />
        <Section<S["word"]["related"]> {...sec} name="related" label="Related words" render={(d) => <V.RelatedView data={d} />} />
      </div>
    </>
  );
}

/** Dictionary (CC-CEDICT) + per-character readings: deterministic, no LLM. */
function LocalWordCard({ dict, chars }: { dict: DictEntry[]; chars: CharLocal[] }) {
  return (
    <Card title="Dictionary · CC-CEDICT">
      {dict.length === 0 && <p className="muted">Not in CC-CEDICT.</p>}
      {dict.map((d, i) => (
        <div key={i} className="dict-row">
          <span className="dict-py">{d.pinyin}</span>
          {d.traditional !== d.simplified && <span className="muted"> [<T>{d.traditional}</T>]</span>}
          <span className="dict-defs"> {d.definitions.join(" · ")}</span>
        </div>
      ))}
      {chars.length > 1 && (
        <div className="char-strip">
          {chars.map((c, i) => (
            <button key={i} className="char-tile" onClick={() => openWord(c.char)}>
              <span className="zh">{c.char}</span>
              <span className="py">{c.readings.join(" / ")}</span>
              <span className="gl">{c.dict[0]?.definitions.slice(0, 2).join("; ")}</span>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- hanzi

export function HanziEntry({ entry }: { entry: EntryOf<"hanzi"> }) {
  const { base: b, local, query } = entry;
  const sec = { kind: "hanzi", query } as const;
  return (
    <>
      <header className="entry-head">
        <div className="hanzi-hero">{b.char}</div>
        <div className="head-meta">
          <div className="head-pinyin">{b.readings.map((r) => r.pinyin).join(" · ")} <SpeakButton text={b.char} /></div>
          {local.scripts ? <ScriptLine rows={local.scripts} /> : b.traditional !== b.char && <div className="muted">Traditional <T>{b.traditional}</T></div>}
          <div className="head-gloss">{b.gloss_en}</div>
          <div className="badges">
            <Badge>radical <T>{b.radical}</T> {b.radical_meaning}</Badge>
            <Badge>{b.stroke_count} strokes</Badge>
            <Badge><T>{b.structure}</T></Badge>
          </div>
        </div>
      </header>

      <Card title="Readings 读音">
        {b.readings.map((r, i) => (
          <div key={i} className="reading">
            <div className="reading-head"><b className="reading-py">{r.pinyin}</b> {r.meaning_en}</div>
            <div className="sense-zh"><T>{r.meaning_zh}</T></div>
            <div className="chips">{r.words.map((w, j) => <WordChip key={j} w={w} />)}</div>
          </div>
        ))}
      </Card>

      <Card title="Composition & origin">
        <div className="chips">
          {b.components.map((c, i) => (
            <span key={i} className="component">
              <T>{c.part}</T> <span className="muted">{c.meaning}</span> <Badge>{c.role}</Badge>
            </span>
          ))}
        </div>
        <p><T>{b.etymology}</T></p>
      </Card>

      {local.scripts && <JapaneseCard rows={local.scripts} note={b.japanese_note} />}

      {local.word && <LocalWordCard dict={local.word.dict} chars={[]} />}

      <div className="sections">
        <Section<S["hanzi"]["words"]> {...sec} name="words" label="Words with this character" render={(d) => <V.RelatedView data={d} />} />
        <Section<S["hanzi"]["examples"]> {...sec} name="examples" label="Example sentences" render={(d) => <V.ExamplesView data={d} />} />
        <Section<S["hanzi"]["lookalikes"]> {...sec} name="lookalikes" label="Look-alike characters" render={(d) => <V.LookalikesView data={d} />} />
        <Section<S["hanzi"]["homophones"]> {...sec} name="homophones" label="Homophones" render={(d) => <V.HomophonesView data={d} />} />
        <Section<S["hanzi"]["readings"]> {...sec} name="readings" label="Pronunciation in detail" render={(d) => <V.ReadingsView data={d} />} />
      </div>
    </>
  );
}

// ---------------------------------------------------------------- zh_text

export function ZhTextEntry({ entry }: { entry: EntryOf<"zh_text"> }) {
  const { base: b, local, query } = entry;
  const sec = { kind: "zh_text", query } as const;
  const [seg, setSeg] = useState<"teacher" | "jieba">("teacher");
  return (
    <>
      <header className="entry-head column">
        <div className="sentence-big"><T>{b.text}</T> <SpeakButton text={b.text} /></div>
        <div className="head-gloss">{b.translation}</div>
        <div className="muted">Literally: {b.literal}</div>
        <div className="badges"><Badge>{b.register}</Badge></div>
      </header>

      {!b.natural && b.correction && (
        <div className="correction">
          <b>Correction:</b> <T>{b.correction}</T>
        </div>
      )}

      <Card
        title="Words"
        aside={
          <div className="seg-toggle">
            <button className={seg === "teacher" ? "active" : ""} onClick={() => setSeg("teacher")}>Teacher</button>
            <button className={seg === "jieba" ? "active" : ""} onClick={() => setSeg("jieba")}>Tokenizer</button>
          </div>
        }
      >
        {seg === "teacher" ? <V.WordCards words={b.words.filter((w) => /\p{Script=Han}/u.test(w.word))} /> : <TokenTable tokens={local.tokens ?? []} />}
      </Card>

      {b.grammar_points.length > 0 && (
        <Card title="Grammar">
          {b.grammar_points.map((g, i) => (
            <div key={i} className="pattern">
              <div className="formula">
                <T>{g.pattern}</T>
                <button className="icon-btn" title="Open this grammar point" onClick={() => navigate(g.pattern, "grammar")}>↗</button>
              </div>
              <div><T>{g.explanation}</T></div>
            </div>
          ))}
        </Card>
      )}

      <div className="sections">
        <Section<S["zh_text"]["grammar"]> {...sec} name="grammar" label="Grammar in depth" render={(d) => <V.GrammarDetailView data={d} />} />
        <Section<S["zh_text"]["paraphrases"]> {...sec} name="paraphrases" label="Other ways to say it" render={(d) => <V.ParaphrasesView data={d} />} />
        <Section<S["zh_text"]["examples"]> {...sec} name="examples" label="Similar sentences" render={(d) => <V.ExamplesView data={d} />} />
      </div>
    </>
  );
}

function TokenTable({ tokens }: { tokens: Token[] }) {
  const words = tokens.filter((t) => t.pinyin);
  return (
    <>
      <p className="muted small">jieba segmentation + POS tags + CC-CEDICT glosses (deterministic, may differ from the teacher view).</p>
      <V.WordCards words={words.map((t) => ({ word: t.word, pinyin: t.pinyin, pos: t.pos, gloss_en: t.gloss }))} />
    </>
  );
}

// ---------------------------------------------------------------- en_text

export function EnTextEntry({ entry }: { entry: EntryOf<"en_text"> }) {
  const { base: b, query } = entry;
  const sec = { kind: "en_text", query } as const;
  return (
    <>
      <header className="entry-head column">
        <div className="en-query">“{query}”</div>
        <div className="muted">{b.interpretation}</div>
      </header>
      <div className="translations">
        {b.translations.map((t, i) => (
          <div key={i} className={`translation ${i === 0 ? "best" : ""}`}>
            <div className="translation-head">
              <Ruby className="translation-zh" text={t.zh} reading={t.pinyin} />
              <button className="icon-btn" title="Analyse this sentence" onClick={() => navigate(t.zh, "zh_text")}>↗</button>
            </div>
            <div className="badges">{i === 0 && <Badge>best</Badge>}<Badge>{t.register}</Badge></div>
            <div className="muted">Lit. “{t.back_translation}”</div>
            <div><T>{t.note}</T></div>
          </div>
        ))}
      </div>
      {b.notes && <Card title="Notes"><p><T>{b.notes}</T></p></Card>}
      <div className="sections">
        <Section<S["en_text"]["breakdown"]> {...sec} name="breakdown" label="Break down the translation" render={(d) => <V.BreakdownView data={d} />} />
        <Section<S["en_text"]["examples"]> {...sec} name="examples" label="Examples in context" render={(d) => <V.ExamplesView data={d} />} />
        <Section<S["en_text"]["related"]> {...sec} name="related" label="Related vocabulary" render={(d) => <V.RelatedView data={d} />} />
      </div>
    </>
  );
}

// ---------------------------------------------------------------- grammar

export function GrammarEntry({ entry }: { entry: EntryOf<"grammar"> }) {
  const { base: b, query } = entry;
  const sec = { kind: "grammar", query } as const;
  return (
    <>
      <header className="entry-head column">
        <div className="grammar-name"><T>{b.name_zh}</T> <span className="muted">· {b.name}</span></div>
        <div className="formula big"><T>{b.structure}</T></div>
        <div className="head-gloss">{b.summary}</div>
        <div className="badges"><Badge>{b.level}</Badge></div>
      </header>
      <Card title="Explanation"><Markdown text={b.explanation} /></Card>
      <Card title="Examples">
        {b.examples.map((e, i) => <Example key={i} zh={e.zh} en={e.en} note={e.note} />)}
      </Card>
      <div className="sections">
        <Section<S["grammar"]["mistakes"]> {...sec} name="mistakes" label="Common mistakes" render={(d) => <V.MistakesView data={d} />} />
        <Section<S["grammar"]["compare"]> {...sec} name="compare" label="Compare with similar patterns" render={(d) => <V.CompareView data={d} />} />
        <Section<S["grammar"]["examples"]> {...sec} name="examples" label="More examples" render={(d) => <V.ExamplesView data={d} />} />
      </div>
    </>
  );
}

// ---------------------------------------------------------------- question

export function QuestionEntry({ entry }: { entry: EntryOf<"question"> }) {
  const { base: b, query } = entry;
  return (
    <>
      <header className="entry-head column">
        <div className="en-query"><T>{query}</T></div>
      </header>
      <Card><Markdown text={b.answer} /></Card>
      {b.key_terms.length > 0 && (
        <Card title="Key terms">
          <div className="chips">{b.key_terms.map((w, i) => <WordChip key={i} w={w} />)}</div>
        </Card>
      )}
      {b.follow_ups.length > 0 && (
        <div className="follow-ups">
          {b.follow_ups.map((f, i) => (
            <button key={i} className="follow-up" onClick={() => navigate(f)}>{f}</button>
          ))}
        </div>
      )}
      <div className="sections">
        <Section<S["question"]["examples"]> kind="question" query={query} name="examples" label="Example sentences" render={(d) => <V.ExamplesView data={d} />} />
      </div>
    </>
  );
}
