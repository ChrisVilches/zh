// The Zhuyin of the readings table, one button per symbol, and the dialog that explains a
// symbol in its syllable. The explanations come from the bopomofo library
// (server/vendor/bopomofo), loaded on the first click: each syllable is parsed again with the
// rest of its reading and its characters, so the library marks the notes that apply there
// (ㄓ alone in zhi, 你 before 好, 一 before 天).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type Bopomofo from "bopomofo";
import type { Note, Sound, SyllablePart, SyllableToken, Tone, ToneNote } from "bopomofo";
import type { ReadingSyllable } from "../types.ts";
import { cx, ErrorBox, Spinner, SubHead, TONE } from "./ui.tsx";

type Lib = typeof Bopomofo;

/** A symbol to explain: a sound (`sym`) or the tone (`sym` null), in a row of the table or alone. */
export type ZhuyinPick = { row: number | null; sym: string | null };

const TONE_MARKS = "ˉˊˇˋ˙";

// The library is ~86 kB, so it's loaded only when a dialog first needs it.
let loading: Promise<Lib> | undefined;

function useBopomofo() {
  const [state, setState] = useState<{ lib?: Lib; error?: unknown }>({});
  useEffect(() => {
    let live = true;
    (loading ??= import("bopomofo").then((m) => m.default)).then(
      (lib) => live && setState({ lib }),
      (error) => {
        loading = undefined;
        if (live) setState({ error });
      },
    );
    return () => void (live = false);
  }, []);
  return state;
}

/** The Zhuyin of one syllable, each symbol a button that explains it. */
export function ZhuyinButtons({ zhuyin, onPick }: { zhuyin: string; onPick: (sym: string | null) => void }) {
  const { t } = useTranslation();
  return Array.from(zhuyin, (c, i) => {
    const sym = TONE_MARKS.includes(c) ? null : c;
    return (
      <button
        key={i}
        className="rounded px-px transition-colors hover:bg-hover hover:text-accent"
        title={sym ? t("zhuyin.explainSound", { sym }) : t("zhuyin.explainTone")}
        aria-haspopup="dialog"
        onClick={() => onPick(sym)}
      >
        {c}
      </button>
    );
  });
}

/** The dialog's title for a pick. */
export function ZhuyinTitle({ pick, rows }: { pick: ZhuyinPick; rows: ReadingSyllable[] }) {
  const { t } = useTranslation();
  if (pick.sym) return t("zhuyin.soundTitle", { sym: pick.sym });
  const tone = pick.row === null ? 0 : rows[pick.row].tone;
  return tone === 5 ? t("zhuyin.neutralTitle") : t("zhuyin.toneTitle", { tone });
}

/**
 * Everything the library says about the picked symbol: the notes that apply in this syllable
 * first, then how to say it, English comparisons, look-alike sounds, an example, the symbol's
 * origin and the remaining notes. `onPick` moves to another symbol.
 */
export function ZhuyinDetail({ rows, pick, onPick }: { rows: ReadingSyllable[]; pick: ZhuyinPick; onPick: (p: ZhuyinPick) => void }) {
  const { lib, error } = useBopomofo();
  if (error) return <ErrorBox error={error} />;
  if (!lib) return <Spinner />;
  return <Detail lib={lib} rows={rows} pick={pick} onPick={onPick} />;
}

/** Parses the reading that row `row` belongs to, with its characters: the syllable's token, its index, and the reading's rows. */
function parseRow(lib: Lib, rows: ReadingSyllable[], row: number) {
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

function Detail({ lib, rows, pick, onPick }: { lib: Lib; rows: ReadingSyllable[]; pick: ZhuyinPick; onPick: (p: ZhuyinPick) => void }) {
  const { t } = useTranslation();
  const parsed = useMemo(() => (pick.row === null ? null : parseRow(lib, rows, pick.row)), [lib, rows, pick.row]);

  // A symbol the parse doesn't give (say, rows from a server older than this view, with no
  // pinyin to parse) is explained on its own, without its context.
  let body: ReactNode;
  if (pick.sym === null) {
    const tone =
      parsed?.r.tones.find((x) => x.tone === parsed.token?.tone) ??
      (pick.row === null ? undefined : lib.tones({ region: "all" }).find((x) => x.tone === rows[pick.row!].tone));
    body = tone ? <ToneDetail tone={tone} at={parsed?.at} /> : null;
  } else {
    const sound = parsed?.r.sounds.find((s) => s.sym === pick.sym) ?? lib.sound(pick.sym, { region: "all" });
    body = sound ? (
      <SoundDetail lib={lib} sound={sound} at={parsed?.at} role={parsed?.token?.parts.find((p) => p.sym === pick.sym)?.role} onPick={(sym) => onPick({ row: null, sym })} />
    ) : (
      <p className="my-3 text-muted">{t("zhuyin.nonStandard", { sym: pick.sym })}</p>
    );
  }

  return (
    <>
      {parsed?.token && <Context rows={rows} parsed={parsed} pick={pick} onPick={onPick} />}
      {body}
    </>
  );
}

const chip = "rounded-md border px-2 py-0.5 transition-colors";
const chipOn = "border-accent bg-hover text-accent";
const chipOff = "border-line hover:bg-hover hover:text-accent";

/** The reading the symbol is in, and the picked syllable's symbols, each a button. */
function Context({ rows, parsed, pick, onPick }: { rows: ReadingSyllable[]; parsed: ReturnType<typeof parseRow>; pick: ZhuyinPick; onPick: (p: ZhuyinPick) => void }) {
  const { t } = useTranslation();
  const token = parsed.token!;
  const mark = TONE_MARKS[(token.tone ?? 1) - 1];
  return (
    <div className="mt-2 rounded-lg bg-hover/60 p-3">
      {parsed.group.length > 1 && (
        <div className="mb-2.5 flex flex-wrap gap-1.5" aria-label={t("zhuyin.inReading")}>
          {parsed.group.map((i) => (
            <button
              key={i}
              className={cx(chip, "flex flex-col items-center leading-tight", i === pick.row ? chipOn : chipOff)}
              onClick={() => i !== pick.row && onPick({ row: i, sym: pick.sym === null ? null : firstSym(rows[i]) })}
            >
              <span className="font-zh text-lg text-ink">{rows[i].char}</span>
              <span className={cx("text-xs", TONE[rows[i].tone])}>{rows[i].pinyin}</span>
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-sm text-muted">{t("zhuyin.inSyllable", { syllable: `${token.hanzi ?? ""} ${token.pinyin}`.trim() })}</span>
        {token.parts.map((p) => (
          <button key={p.sym} className={cx(chip, "text-sm", pick.sym === p.sym ? chipOn : chipOff)} onClick={() => onPick({ row: pick.row, sym: p.sym })}>
            <span className="font-zh text-base">{p.sym}</span> <span className="text-xs text-muted">{t(`zhuyin.role.${p.role}`)}</span>
          </button>
        ))}
        <button className={cx(chip, "text-sm", pick.sym === null ? chipOn : chipOff)} onClick={() => onPick({ row: pick.row, sym: null })}>
          <span className="font-zh text-base">{mark}</span> <span className="text-xs text-muted">{t("zhuyin.role.tone")}</span>
        </button>
      </div>
    </div>
  );
}

/** The symbol to show first for a syllable: its first written symbol. */
const firstSym = (s: ReadingSyllable) => Array.from(s.zhuyin).find((c) => !TONE_MARKS.includes(c)) ?? null;

function SoundDetail({ lib, sound, at, role, onPick }: { lib: Lib; sound: Sound; at?: number; role?: SyllablePart["role"]; onPick: (sym: string) => void }) {
  const { t } = useTranslation();
  const terms = useMemo(() => lib.terms(), [lib]);
  const term = (list: keyof typeof terms, id: string | null) => id && terms[list].find((x) => x.id === id);
  const manner = term("manner", sound.manner);
  const aspiration = term("aspiration", sound.aspiration);
  const origin = sound.origin.standIn ?? sound.origin;
  const example = lib.parse(sound.example.pinyin, { hanzi: sound.example.word }).tokens.flatMap((x) => (x.type === "syllable" ? [x] : []));
  const [here, rest] = split(sound.notes, at);

  return (
    <>
      <div className="mt-4 flex items-center gap-4">
        <span className="font-zh text-5xl leading-none">{sound.sym}</span>
        <div className="text-sm">
          <div>
            <span className="font-mono">/{sound.ipa}/</span>
            <span className="text-muted"> · {t("zhuyin.spelled", { spellings: sound.spellings.join(", ") })}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Tag>{t(`zhuyin.category.${sound.category}`)}</Tag>
            {role && role !== sound.category && <Tag>{t("zhuyin.asRole", { role: t(`zhuyin.role.${role}`) })}</Tag>}
            {manner && <Tag title={manner.description}>{manner.name}</Tag>}
            {aspiration && <Tag title={aspiration.description}>{aspiration.plain}</Tag>}
          </div>
        </div>
      </div>
      <p className="mt-3 text-muted italic">{sound.hint}</p>
      <Here notes={here} />

      <SubHead>{t("zhuyin.howToSay")}</SubHead>
      <p>
        <b>{sound.place}</b>
        {sound.term && <span className="text-muted"> ({sound.term})</span>}
      </p>
      <p className="mt-1.5">{sound.mouth}</p>

      <English english={sound.english} differs={sound.differs} />

      {sound.confuse.length > 0 && (
        <>
          <SubHead>{t("zhuyin.confuse")}</SubHead>
          <ul className="space-y-1.5">
            {sound.confuse.map((c) => (
              <li key={c.sym}>
                <button className={cx(chip, chipOff, "mr-2 font-zh")} title={t("zhuyin.explainSound", { sym: c.sym })} onClick={() => onPick(c.sym)}>
                  {c.sym}
                </button>
                {c.why}
              </li>
            ))}
          </ul>
        </>
      )}

      <SubHead>{t("zhuyin.example")}</SubHead>
      <p>
        <span className="font-zh text-lg">{sound.example.word}</span>{" "}
        {example.map((s, i) => <span key={i} className={cx("mr-1", s.tone && TONE[s.tone])}>{s.pinyin}</span>)}
        <span className="font-zh text-muted">{example.map((s) => s.zhuyin).join(" ")}</span>
      </p>

      <SubHead>{t("zhuyin.origin")}</SubHead>
      <p>
        {origin.char && <span className="mr-2 font-zh text-lg">{origin.char}</span>}
        {origin.reading && <span className="mr-2">{origin.reading}</span>}
        {origin.meaning && <span className="text-muted">“{origin.meaning}”</span>}
      </p>
      {origin.why && <p className="mt-1">{origin.why}</p>}

      <MoreNotes notes={rest} />
    </>
  );
}

function ToneDetail({ tone, at }: { tone: Tone; at?: number }) {
  const { t } = useTranslation();
  const [here, rest] = split(tone.notes, at);
  return (
    <>
      <div className="mt-4 flex items-center gap-4">
        <span className={cx("font-zh text-5xl leading-none", TONE[tone.tone])}>{tone.mark}</span>
        <div className="text-sm">
          <div className="font-semibold">{tone.name}</div>
          <div className="text-muted">
            {tone.pitch && <>{t("zhuyin.pitch", { pitch: tone.pitch })} · </>}
            {tone.contour}
          </div>
          {!tone.written && <div className="text-muted">{t("zhuyin.unwritten")}</div>}
        </div>
      </div>
      <p className="mt-3 text-muted italic">{tone.hint}</p>
      <Here notes={here} />
      <English english={tone.english} differs={tone.differs} />
      <MoreNotes notes={rest} />
    </>
  );
}

/** The notes that apply at token `at`, and the rest. */
function split<N extends Note>(notes: N[], at?: number): [N[], N[]] {
  const here = at === undefined ? [] : notes.filter((n) => n.at.includes(at));
  return [here, notes.filter((n) => !here.includes(n))];
}

function Tag({ title, children }: { title?: string; children: ReactNode }) {
  return <span className="rounded-full border border-line px-2 py-px text-xs text-muted" title={title}>{children}</span>;
}

function NoteTags({ note }: { note: Note | ToneNote }) {
  const { t } = useTranslation();
  const sandhi = "sandhi" in note && note.sandhi;
  if (!sandhi && note.region === "all") return null;
  return (
    <span className="mr-1.5 inline-flex gap-1 align-middle">
      {sandhi && <Tag>{t("zhuyin.toneChange")}</Tag>}
      {note.region !== "all" && <Tag>{t(`zhuyin.region.${note.region}`)}</Tag>}
    </span>
  );
}

function Here({ notes }: { notes: Note[] }) {
  const { t } = useTranslation();
  if (!notes.length) return null;
  return (
    <div className="mt-3 rounded-lg border border-accent/40 bg-accent/5 px-3.5 py-2.5">
      <h4 className="mb-1 text-[13px] font-semibold tracking-[.06em] text-accent uppercase">{t("zhuyin.here")}</h4>
      <ul className="space-y-1.5">
        {notes.map((n) => <li key={n.id}><NoteTags note={n} />{n.text}</li>)}
      </ul>
    </div>
  );
}

function English({ english, differs }: { english: string[]; differs: string }) {
  const { t } = useTranslation();
  return (
    <>
      <SubHead>{t("zhuyin.english")}</SubHead>
      <ul className="list-disc space-y-1 pl-5.5 marker:text-accent">
        {english.map((e, i) => <li key={i}>{e}</li>)}
      </ul>
      <p className="mt-2"><b>{t("zhuyin.differs")}</b> {differs}</p>
    </>
  );
}

function MoreNotes({ notes }: { notes: Note[] }) {
  const { t } = useTranslation();
  if (!notes.length) return null;
  return (
    <>
      <SubHead>{t("zhuyin.moreNotes")}</SubHead>
      <ul className="list-disc space-y-1.5 pl-5.5 marker:text-accent">
        {notes.map((n) => <li key={n.id}><NoteTags note={n} />{n.text}</li>)}
      </ul>
    </>
  );
}
