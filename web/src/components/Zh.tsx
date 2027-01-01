import { memo, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { readWords } from "../../../server/src/readings.ts";
import { fetchGloss, fetchSegments, peekSegments, type Gloss } from "../api.ts";
import { DOCKED, pressedByTouch, useFloating } from "./floating.ts";
import { nativePopups } from "../extension.ts";
import { openWord } from "../nav.ts";
import { useSettings } from "../settings.ts";

// <T> renders any text; runs of Chinese characters become interactive words:
//   - hover: tooltip with pinyin + CC-CEDICT gloss (or ruby pinyin above every character)
//   - click: navigate to that word's entry
//   - tap (touch has no hover): pin the tooltip with a "Look up" button that opens it
// The tooltips follow their pop-up setting (nativePopups in extension.ts): with them off, a
// tap opens the word like a click, and hovering is left to the ShangHover extension.
// Word boundaries come from the browser's ICU segmenter (or the server's jieba when the
// browser can't segment Chinese, see below), pinyin from the server's readings.ts over the
// whole run so polyphones (行, 长, 重...) get context-aware readings.
// TODO(audio): entry headwords/sentences have a SpeakButton (server TTS); consider adding
// one to this tooltip too (it is pointer-events: none today, so it would need a hover delay).

const HAN_RUN = /(\p{Script=Han}+)/u;
const HAN = /\p{Script=Han}/u;
const segmenter = new Intl.Segmenter("zh", { granularity: "word" });

// Segmenting Chinese into words needs ICU's CJK dictionary, which some builds leave out to
// save space (Chrome on Android does). Without it, the segmenter falls back to one word per
// character, so 休息吧 becomes 休|息|吧 instead of 休息|吧.
//
// Nothing exposes "is the dictionary there?", so we test the behaviour directly: segment a
// fixed probe whose correct split we know and compare. The probe is hardcoded on purpose,
// since a feature test needs an input with a known answer; it isn't special otherwise, it
// just has to contain a multi-character word, split unambiguously, and use words any
// dictionary has. Checking real text instead ("did a run come back as all single
// characters?") can't tell a missing dictionary from text that really is single-character
// words (我是你), and would have to be re-decided for every run; this answers once, at load.
const SEGMENTER_PROBE = "休息吧";
const SEGMENTER_PROBE_WORDS = "休息|吧";
const segmenterKnowsWords =
  [...segmenter.segment(SEGMENTER_PROBE)].map((s) => s.segment).join("|") === SEGMENTER_PROBE_WORDS;

interface Word {
  text: string;
  pinyin: string[]; // one per character
}

function localSegments(run: string): string[] {
  return [...segmenter.segment(run)].map((s) => s.segment);
}

function analyse(run: string, segments: string[]): Word[] {
  const readings = readWords(run, segments);
  return segments.map((text, i) => ({ text, pinyin: readings[i] }));
}

/**
 * The run split into words. When the browser can't segment Chinese, renders the
 * one-character fallback first and swaps in the server's (jieba) words once they arrive,
 * so text never waits on the network to appear.
 */
function useWords(run: string): Word[] {
  const needsServer = !segmenterKnowsWords && [...run].length > 1;
  const [remote, setRemote] = useState<{ run: string; segments: string[] } | null>(null);
  useEffect(() => {
    if (!needsServer) return;
    let alive = true;
    fetchSegments(run).then(
      (segments) => alive && setRemote({ run, segments }),
      () => {}, // keep the per-character fallback
    );
    return () => {
      alive = false;
    };
  }, [run, needsServer]);
  return useMemo(() => {
    const server = needsServer ? (peekSegments(run) ?? (remote?.run === run ? remote.segments : undefined)) : undefined;
    // Only trust a server split that covers the run exactly (the endpoint truncates long input).
    return analyse(run, server?.join("") === run ? server : localSegments(run));
  }, [run, needsServer, remote]);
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
  const words = useWords(run);
  const { pinyin: mode } = useSettings();
  return (
    <>
      {words.map((w, i) => (
        <span
          key={i}
          className="cursor-pointer rounded-[3px] transition-colors hover:bg-accent-soft hover:shadow-[0_2px_0_var(--color-accent)]"
          data-word
          onPointerEnter={(e) => e.pointerType === "mouse" && mode === "hover" && nativePopups("tooltips", false) && showTip(w, e.currentTarget)}
          onPointerLeave={(e) => e.pointerType === "mouse" && hideTip()}
          onClick={(e) => {
            if (window.getSelection()?.toString()) return; // user is selecting text
            e.stopPropagation();
            if (pressedByTouch() && nativePopups("tooltips", true)) {
              showTip(w, e.currentTarget, true);
            } else {
              setTip(null);
              openWord(w.text);
            }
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

/** Large headword or sentence with pinyin always shown above it, regardless of the global mode. */
export function Ruby({ text, reading, className }: { text: string; reading?: string; className?: string }) {
  // Split into words like any other text: read as one word, a sentence would lose the
  // word boundaries readings.ts corrects pinyin-pro with (学生还是 read as 学|生还|是).
  const words = useWords(text);
  const py = useMemo(() => {
    // Prefer the authoritative reading (from the LLM/dictionary) when it lines up with the characters.
    const given = reading?.trim().split(/\s+/);
    return given && given.length === [...text].length ? given : words.flatMap((w) => w.pinyin);
  }, [text, reading, words]);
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
  pinned?: boolean; // opened by a tap: docked at the bottom, stays until dismissed, interactive
}

let tip: Tip | null = null;
let hideTimer: number | undefined;
const tipListeners = new Set<() => void>();
const setTip = (t: Tip | null) => {
  tip = t;
  tipListeners.forEach((l) => l());
};

function showTip(word: Word, el: HTMLElement, pinned = false) {
  clearTimeout(hideTimer);
  setTip({ word, rect: el.getBoundingClientRect(), pinned });
}

function hideTip() {
  clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => setTip(null), 80);
}

window.addEventListener("scroll", () => setTip(null), { passive: true });

// Pressing anywhere outside a pinned tooltip (or a word, which handles its own click)
// dismisses it.
document.addEventListener(
  "pointerdown",
  (e) => {
    if (tip?.pinned && !(e.target as HTMLElement).closest("[data-tip], [data-word]")) setTip(null);
  },
  true,
);
// Selecting text brings up the selection bar in the same docked spot; make way for it.
document.addEventListener("selectionchange", () => {
  if (tip?.pinned && window.getSelection()?.toString()) setTip(null);
});

export function Tooltip() {
  const { t: tr } = useTranslation();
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
  const { ref, style } = useFloating<HTMLDivElement>(t?.rect ?? null, t?.pinned);
  if (!t) return null;
  const { word, pinned } = t;
  const missing = pinned ? tr("tooltip.notInDictionary") : tr("tooltip.notInDictionaryClick");
  const body: ReactNode = gloss?.gloss ?? (gloss ? <em>{missing}</em> : "…");
  const place = pinned
    ? `${DOCKED} px-4 pt-3 text-[15px]/[1.45]`
    : "pointer-events-none fixed max-w-[min(320px,calc(100vw-16px))] rounded-lg border px-2.5 py-1.5 text-[13px]/[1.4] shadow-[0_6px_20px_rgb(0_0_0/.2)]";
  return (
    <div data-tip className={`z-50 border-pop-border bg-pop text-pop-fg ${place}`} ref={ref} style={style}>
      <div className={pinned ? "text-lg font-semibold" : "text-base font-semibold"}>
        {/* The sheet sits away from the word and a tap leaves no hover highlight, so name it here. */}
        {pinned && <span className="mr-2 font-zh text-2xl font-normal">{word.text}</span>}
        {word.pinyin.join(" ")}
      </div>
      <div className="opacity-85">{body}</div>
      {pinned && (
        <button
          className="mt-3 w-full rounded-lg bg-accent py-2.5 text-sm font-medium text-white"
          onClick={() => {
            setTip(null);
            openWord(word.text);
          }}
        >
          {tr("common.lookUp")}
        </button>
      )}
    </div>
  );
}
