import { memo, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { pinyin } from "pinyin-pro";
import { fetchGloss, type Gloss } from "../api.ts";
import { useFloating } from "./floating.ts";
import { openWord } from "../nav.ts";
import { useSettings } from "../settings.ts";

// <T> renders any text; runs of Chinese characters become interactive words:
//   - hover: tooltip with pinyin + CC-CEDICT gloss (or ruby pinyin above every character)
//   - click: navigate to that word's entry
// Word boundaries come from the browser's ICU segmenter, pinyin from pinyin-pro over the
// whole run so polyphones (行, 长, 重...) get context-aware readings.
// TODO(audio): entry headwords/sentences have a SpeakButton (server TTS); consider adding
// one to this tooltip too (it is pointer-events: none today, so it would need a hover delay).

const HAN_RUN = /(\p{Script=Han}+)/u;
const HAN = /\p{Script=Han}/u;
const segmenter = new Intl.Segmenter("zh", { granularity: "word" });

interface Word {
  text: string;
  pinyin: string[]; // one per character
}

function analyse(run: string): Word[] {
  const py = pinyin(run, { type: "array" });
  const out: Word[] = [];
  let i = 0;
  for (const { segment } of segmenter.segment(run)) {
    const len = [...segment].length;
    out.push({ text: segment, pinyin: py.slice(i, i + len) });
    i += len;
  }
  return out;
}

export const T = memo(function T({ children, className }: { children: string; className?: string }) {
  const parts = useMemo(() => (children ?? "").split(HAN_RUN), [children]);
  return (
    <span className={className}>
      {parts.map((part, i) => (i % 2 === 1 ? <HanRun key={i} run={part} /> : part))}
    </span>
  );
});

function HanRun({ run }: { run: string }) {
  const words = useMemo(() => analyse(run), [run]);
  const { pinyin: mode } = useSettings();
  return (
    <>
      {words.map((w, i) => (
        <span
          key={i}
          className="cursor-pointer rounded-[3px] transition-colors hover:bg-accent-soft hover:shadow-[0_2px_0_var(--color-accent)]"
          onMouseEnter={(e) => mode === "hover" && showTip(w, e.currentTarget)}
          onMouseLeave={hideTip}
          onClick={(e) => {
            if (window.getSelection()?.toString()) return; // user is selecting text
            e.stopPropagation();
            hideTip();
            openWord(w.text);
          }}
        >
          {mode === "always"
            ? [...w.text].map((c, j) => (
                <ruby key={j}>
                  {c}
                  <Rt py={w.pinyin[j]} />
                </ruby>
              ))
            : w.text}
        </span>
      ))}
    </>
  );
}

/**
 * Ruby annotation whose text is drawn by CSS (rt::before { content: attr(data-py) }).
 * Generated content is never part of a selection, so copying 我的猫 yields "我的猫",
 * not "我wǒ的de猫māo".
 */
function Rt({ py, size = "text-[.5em]" }: { py: string; size?: string }) {
  return <rt data-py={py} className={`font-sans font-medium text-accent select-none before:content-[attr(data-py)] ${size}`} />;
}

/** Large headword with pinyin always shown above it, regardless of the global mode. */
export function Ruby({ text, reading, className }: { text: string; reading?: string; className?: string }) {
  const py = useMemo(() => {
    // Prefer the authoritative reading (from the LLM/dictionary) when it lines up with the characters.
    const given = reading?.trim().split(/\s+/);
    const auto = pinyin(text, { type: "array" });
    return given && given.length === [...text].length ? given : auto;
  }, [text, reading]);
  return (
    <span className={className}>
      {[...text].map((c, i) => (
        <ruby key={i} onClick={() => HAN.test(c) && openWord(c)} className={HAN.test(c) ? "cursor-pointer transition-colors hover:text-accent" : undefined}>
          {c}
          <Rt py={HAN.test(c) ? py[i] : ""} size="text-[15px]" />
        </ruby>
      ))}
    </span>
  );
}

// --- tooltip store ---

interface Tip {
  word: Word;
  rect: DOMRect;
}

let tip: Tip | null = null;
let hideTimer: number | undefined;
const tipListeners = new Set<() => void>();
const setTip = (t: Tip | null) => {
  tip = t;
  tipListeners.forEach((l) => l());
};

function showTip(word: Word, el: HTMLElement) {
  clearTimeout(hideTimer);
  setTip({ word, rect: el.getBoundingClientRect() });
}

function hideTip() {
  clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => setTip(null), 80);
}

window.addEventListener("scroll", () => setTip(null), { passive: true });

export function Tooltip() {
  const t = useSyncExternalStore(
    (l) => (tipListeners.add(l), () => tipListeners.delete(l)),
    () => tip,
  );
  const [gloss, setGloss] = useState<Gloss | null>(null);
  useEffect(() => {
    setGloss(null);
    if (!t) return;
    let alive = true;
    fetchGloss(t.word.text).then((g) => alive && setGloss(g));
    return () => {
      alive = false;
    };
  }, [t?.word.text]);
  const { ref, style } = useFloating<HTMLDivElement>(t?.rect ?? null);
  if (!t) return null;
  const { word } = t;
  const body: ReactNode = gloss?.gloss ?? (gloss ? <em>not in dictionary — click to look up</em> : "…");
  return (
    <div
      className="pointer-events-none fixed z-50 max-w-[min(320px,calc(100vw-16px))] rounded-lg border border-pop-border bg-pop px-2.5 py-1.5 text-[13px]/[1.4] text-pop-fg shadow-[0_6px_20px_rgb(0_0_0/.2)]"
      ref={ref}
      style={style}
    >
      <div className="text-base font-semibold">{word.pinyin.join(" ")}</div>
      <div className="opacity-85">{body}</div>
    </div>
  );
}
