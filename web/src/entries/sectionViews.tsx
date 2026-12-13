// Renderers for section payloads. Several kinds share the same section shapes.
import { navigate, openWord } from "../nav.ts";
import type { Sections } from "../types.ts";
import { Example, Pos, WordChip } from "../components/ui.tsx";
import { T } from "../components/Zh.tsx";

type W = Sections["word"];
type H = Sections["hanzi"];
type Z = Sections["zh_text"];
type E = Sections["en_text"];
type G = Sections["grammar"];

export function SynonymsView({ data }: { data: W["synonyms"] }) {
  return (
    <>
      <h4>Synonyms 近义词</h4>
      <div className="rows">
        {data.synonyms.map((s, i) => (
          <div key={i} className="row">
            <WordChip w={s} />
            <div className="row-text">{s.difference}</div>
          </div>
        ))}
      </div>
      {data.antonyms.length > 0 && (
        <>
          <h4>Antonyms 反义词</h4>
          <div className="chips">{data.antonyms.map((a, i) => <WordChip key={i} w={a} />)}</div>
        </>
      )}
    </>
  );
}

export function ExamplesView({ data }: { data: W["examples"] }) {
  return (
    <div className="examples">
      {data.examples.map((e, i) => (
        <Example key={i} zh={e.zh} en={e.en} note={e.note} tag={e.level} />
      ))}
    </div>
  );
}

export function CollocationsView({ data }: { data: W["collocations"] }) {
  return (
    <>
      {data.measure_words.length > 0 && (
        <>
          <h4>Measure words 量词</h4>
          <div className="rows">
            {data.measure_words.map((m, i) => (
              <div key={i} className="row">
                <button className="word-chip" onClick={() => openWord(m.mw)}>
                  <span className="zh">{m.mw}</span>
                  <span className="py">{m.pinyin}</span>
                </button>
                <div className="row-text"><T>{m.example}</T></div>
              </div>
            ))}
          </div>
        </>
      )}
      <h4>Collocations 搭配</h4>
      <div className="rows">
        {data.collocations.map((c, i) => (
          <div key={i} className="row">
            <div className="row-zh"><T>{c.phrase}</T></div>
            <div className="row-text">{c.en}</div>
          </div>
        ))}
      </div>
    </>
  );
}

export function RelatedView({ data }: { data: W["related"] }) {
  return (
    <>
      {data.groups.map((g, i) => (
        <div key={i}>
          <h4><T>{g.label}</T></h4>
          <div className="chips">{g.words.map((w, j) => <WordChip key={j} w={w} />)}</div>
        </div>
      ))}
    </>
  );
}

export function HanziView({ data }: { data: W["hanzi"] }) {
  return (
    <div className="hanzi-grid">
      {data.chars.map((c, i) => (
        <div key={i} className="hanzi-card">
          <button className="hanzi-big" onClick={() => openWord(c.char)}>{c.char}</button>
          <div className="hanzi-info">
            <div><b>{c.pinyin}</b> — {c.meaning_en}</div>
            <div className="muted"><T>{c.meaning_zh}</T></div>
            <div>Radical <T>{c.radical}</T> · <T>{c.structure}</T></div>
            <div>
              {c.components.map((p, j) => (
                <span key={j} className="component"><T>{p.part}</T> <span className="muted">{p.meaning}</span></span>
              ))}
            </div>
            <div><i>In this word:</i> <T>{c.contribution}</T></div>
            <div className="mnemonic">💡 <T>{c.mnemonic}</T></div>
          </div>
        </div>
      ))}
    </div>
  );
}

function MistakesList({ items }: { items: { wrong: string; right: string; why: string }[] }) {
  return (
    <div className="rows">
      {items.map((m, i) => (
        <div key={i} className="mistake">
          <div className="wrong">✗ <T>{m.wrong}</T></div>
          <div className="right">✓ <T>{m.right}</T></div>
          <div className="row-text"><T>{m.why}</T></div>
        </div>
      ))}
    </div>
  );
}

export function UsageView({ data }: { data: W["usage"] }) {
  return (
    <>
      <h4>Patterns</h4>
      {data.patterns.map((p, i) => (
        <div key={i} className="pattern">
          <div className="formula"><T>{p.pattern}</T></div>
          <div><T>{p.explanation}</T></div>
          <Example zh={p.example.zh} en={p.example.en} />
        </div>
      ))}
      {data.common_mistakes.length > 0 && (
        <>
          <h4>Common mistakes</h4>
          <MistakesList items={data.common_mistakes} />
        </>
      )}
    </>
  );
}

export function ReadingsView({ data }: { data: W["readings"] }) {
  return (
    <>
      <table className="table">
        <thead>
          <tr><th>Char</th><th>Pinyin</th><th>Tone</th><th>Initial</th><th>Final</th><th>Zhuyin</th></tr>
        </thead>
        <tbody>
          {data.syllables.map((s, i) => (
            <tr key={i}>
              <td className="zh-cell"><T>{s.char}</T></td>
              <td className={`tone tone-${s.tone}`}>{s.pinyin}</td>
              <td>{s.tone === 5 ? "neutral" : s.tone}</td>
              <td>{s.initial || "∅"}</td>
              <td>{s.final}</td>
              <td>{s.zhuyin}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {data.tone_sandhi && <p><b>Tone sandhi:</b> <T>{data.tone_sandhi}</T></p>}
      {data.alternatives.length > 0 && (
        <>
          <h4>Other readings</h4>
          <ul>{data.alternatives.map((a, i) => <li key={i}><b>{a.pinyin}</b> — <T>{a.context}</T></li>)}</ul>
        </>
      )}
      {data.taiwan && <p><b>Taiwan:</b> <T>{data.taiwan}</T></p>}
      {data.erhua && <p><b>Erhua:</b> <T>{data.erhua}</T></p>}
      <p><b>Tips:</b> <T>{data.tips}</T></p>
    </>
  );
}

export function LookalikesView({ data }: { data: H["lookalikes"] }) {
  return (
    <div className="rows">
      {data.chars.map((c, i) => (
        <div key={i} className="row">
          <button className="word-chip" onClick={() => openWord(c.char)}>
            <span className="zh">{c.char}</span>
            <span className="py">{c.pinyin}</span>
            <span className="gl">{c.meaning_en}</span>
          </button>
          <div className="row-text"><T>{c.how_to_tell}</T></div>
        </div>
      ))}
    </div>
  );
}

export function HomophonesView({ data }: { data: H["homophones"] }) {
  return (
    <div className="chips">
      {data.chars.map((c, i) => <WordChip key={i} w={{ word: c.char, pinyin: c.pinyin, gloss_en: c.meaning_en }} />)}
    </div>
  );
}

export function GrammarDetailView({ data }: { data: Z["grammar"] }) {
  return (
    <>
      {data.points.map((p, i) => (
        <div key={i} className="pattern">
          <h4><T>{p.pattern}</T></h4>
          <div className="formula"><T>{p.structure}</T></div>
          <div><T>{p.explanation}</T></div>
          {p.examples.map((e, j) => <Example key={j} zh={e.zh} en={e.en} />)}
        </div>
      ))}
    </>
  );
}

export function ParaphrasesView({ data }: { data: Z["paraphrases"] }) {
  return (
    <div className="examples">
      {data.variants.map((v, i) => <Example key={i} zh={v.zh} en={v.en} note={v.note} tag={v.register} />)}
    </div>
  );
}

export function BreakdownView({ data }: { data: E["breakdown"] }) {
  return (
    <>
      <div className="sentence-big"><T>{data.sentence}</T>
        <button className="icon-btn" title="Analyse this sentence" onClick={() => navigate(data.sentence, "zh_text")}>↗</button>
      </div>
      <WordCards words={data.words} />
      <p><T>{data.explanation}</T></p>
    </>
  );
}

export function MistakesView({ data }: { data: G["mistakes"] }) {
  return <MistakesList items={data.common_mistakes} />;
}

export function CompareView({ data }: { data: G["compare"] }) {
  return (
    <>
      {data.comparisons.map((c, i) => (
        <div key={i} className="pattern">
          <div className="formula">
            <T>{c.pattern}</T>
            <button className="icon-btn" title="Open this grammar point" onClick={() => navigate(c.pattern, "grammar")}>↗</button>
          </div>
          <div><T>{c.difference}</T></div>
          <Example zh={c.example.zh} en={c.example.en} />
        </div>
      ))}
    </>
  );
}

/** Sentence as a row of word cards, color-coded by part of speech. */
export function WordCards({ words }: { words: { word: string; pinyin: string; pos: string; gloss_en?: string | null }[] }) {
  return (
    <div className="word-cards">
      {words.map((w, i) => (
        <button key={i} className="word-card" onClick={() => openWord(w.word)} title={w.pos}>
          <span className="py">{w.pinyin}</span>
          <span className="zh">{w.word}</span>
          <Pos pos={w.pos} />
          {w.gloss_en && <span className="gl">{w.gloss_en}</span>}
        </button>
      ))}
    </div>
  );
}
