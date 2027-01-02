import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { fetchSection } from "../api.ts";
import { entryHref, linkClick, navigate, openWord } from "../nav.ts";
import { toggleAutoSection, useSettings } from "../settings.ts";
import type { Kind } from "../types.ts";
import { T } from "./Zh.tsx";
import { errorDetail, errorMessage } from "../i18n.ts";

/** Joins the truthy class names. */
export const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");

// Tone colors (TONE[tone], 5 for neutral) as literal class names so Tailwind's scanner sees them.
export const TONE = ["", "text-tone-1", "text-tone-2", "text-tone-3", "text-tone-4", "text-tone-5"];

/** Whether a query is long enough to render at a smaller heading size (a Han or full-width char counts double). */
export const isLongQuery = (q: string) =>
  [...q].reduce((n, c) => n + (/[\p{Script=Han}　-〿＀-￯]/u.test(c) ? 2 : 1), 0) > 40;

/** Dashed rule between consecutive siblings that carry this same class list. */
export const sep = "[&+&]:border-t [&+&]:border-dashed [&+&]:border-line";

/** Bordered, clickable tile shared by character tiles, word chips and word cards. */
export const tileBase =
  "inline-flex flex-col rounded-lg border border-line bg-canvas px-2.5 py-1.5 transition-colors hover:border-accent hover:bg-paper";
export const tile = `${tileBase} text-left`;
export const tilePy = "text-[13px] text-accent";
export const tileGl = "text-xs text-muted";

// Literal class names (not built from strings) so Tailwind's scanner sees them.
const POS_BG: Record<string, string> = {
  n: "bg-pos-n", v: "bg-pos-v", a: "bg-pos-a", d: "bg-pos-d", q: "bg-pos-q", r: "bg-pos-r",
  u: "bg-pos-u", p: "bg-pos-p", c: "bg-pos-c", i: "bg-pos-i", e: "bg-pos-e",
};
const POS_CLASS: Record<string, string> = {
  noun: "n", "proper noun": "n", pronoun: "r", verb: "v", adjective: "a", adverb: "d",
  "measure word": "q", numeral: "q", particle: "u", preposition: "p", conjunction: "c",
  idiom: "i", "set phrase": "i", interjection: "e", onomatopoeia: "e",
};

export function Pos({ pos }: { pos: string }) {
  return (
    <span className={cx("rounded px-1.5 text-[11px] font-medium whitespace-nowrap text-on-tag", POS_BG[POS_CLASS[pos] ?? "e"])}>
      {pos}
    </span>
  );
}

// LLM-filled labels (register, level…) are sometimes a whole sentence; those wrap like text
// instead of stretching a single-line pill across the layout.
const LONG_BADGE = 28;
const badgeClass = (children: ReactNode, size = "text-xs") =>
  cx(
    "bg-hover text-muted",
    size,
    typeof children === "string" && children.length > LONG_BADGE
      ? "max-w-full rounded-lg px-2.5 py-0.5 leading-[1.45]"
      : "rounded-full px-2 py-px whitespace-nowrap",
  );

export function Badge({ children }: { children: ReactNode }) {
  return <span className={badgeClass(children)}>{children}</span>;
}

export function Badges({ children }: { children: ReactNode }) {
  return <div className="mt-2 flex flex-wrap items-center gap-1.5">{children}</div>;
}

/** Small uppercase heading inside cards and sections. */
export function SubHead({ children }: { children: ReactNode }) {
  return <h4 className="mt-3.5 mb-1.5 text-[13px] font-semibold tracking-[.06em] text-muted uppercase">{children}</h4>;
}

export function IconButton({
  title,
  onClick,
  active,
  children,
}: {
  title: string;
  onClick: () => void;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      className={cx(
        "rounded px-1.5 py-0.5 font-sans text-sm leading-normal transition-colors hover:bg-hover hover:text-accent",
        active ? "text-pos-q" : "text-muted",
      )}
      title={title}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/**
 * Rounded suggestion link (home samples, history, follow-up questions). A real link, so it
 * can be opened in a new tab or window.
 */
export function Pill({ children, subtle, q, kind }: { children: ReactNode; subtle?: boolean; q: string; kind?: Kind }) {
  return (
    <a
      href={entryHref(q, kind)}
      onClick={linkClick(q, kind)}
      className={cx(
        "rounded-full border border-line bg-paper font-zh-sans text-ink no-underline transition-colors hover:border-accent hover:text-accent",
        subtle ? "px-3 py-0.5 text-[13px]" : "px-3.5 py-1.5 shadow-xs",
      )}
    >
      {children}
    </a>
  );
}

/** Grammar formula, e.g. "S + 把 + O + V + complement". */
export function Formula({ children, big }: { children: ReactNode; big?: boolean }) {
  return (
    <div
      className={cx(
        "my-1 flex flex-wrap items-center gap-1.5 rounded border-l-3 border-accent bg-accent-soft px-3 py-1.5 font-zh-sans",
        big && "text-xl",
      )}
    >
      {children}
    </div>
  );
}

/** One block in a list of patterns / readings / mistakes, separated by dashed rules. */
export function Block({ children }: { children: ReactNode }) {
  return <div className={cx("py-2", sep)}>{children}</div>;
}

export function Chips({ children }: { children: ReactNode }) {
  return <div className="my-1.5 flex flex-wrap gap-2">{children}</div>;
}

export function WordChip({ w }: { w: { word: string; pinyin: string; gloss_en: string } }) {
  return (
    <button className={tile} onClick={() => openWord(w.word)}>
      <span className="font-zh text-xl">{w.word}</span>
      <span className={tilePy}>{w.pinyin}</span>
      <span className={cx(tileGl, "max-w-56")}>{w.gloss_en}</span>
    </button>
  );
}

/** An example sentence. The ↗ button opens the whole sentence as a zh_text entry. */
export function Example({ zh, en, note, tag }: { zh: string; en: string; note?: string; tag?: string }) {
  const { t } = useTranslation();
  return (
    <div className={cx("py-1.5", sep)}>
      <div className="flex flex-wrap items-center gap-0.5 font-zh text-[19px]/[1.7]">
        <T>{zh}</T>
        <IconButton title={t("common.analyseSentence")} onClick={() => navigate(zh, "zh_text")}>
          ↗
        </IconButton>
        {tag && <span className={cx(badgeClass(tag, "text-[11px]"), "ml-1.5 font-sans")}>{tag}</span>}
      </div>
      <div className="text-muted">{en}</div>
      {note && <div className="text-[13px] text-muted italic">{note}</div>}
    </div>
  );
}

export function Card({ title, children, aside }: { title?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="mb-3.5 rounded-xl border border-line bg-paper px-5 py-4 shadow-xs">
      {(title || aside) && (
        <header className="mb-2 flex items-center justify-between gap-3">
          <h3 className="text-[13px] font-semibold tracking-[.06em] text-muted uppercase">{title}</h3>
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

/** Segmented control: one button per option, the current one filled. */
export function Toggle<V extends string>({
  options,
  value,
  onChange,
  title,
  labelledBy,
}: {
  options: [V, ReactNode][];
  value: V;
  onChange: (v: V) => void;
  title?: string;
  /** Id of the visible label naming the group. */
  labelledBy?: string;
}) {
  return (
    <div className="flex flex-none overflow-hidden rounded-lg border border-line bg-paper" title={title} role="group" aria-labelledby={labelledBy}>
      {options.map(([v, label]) => (
        <button
          key={v}
          className={cx(
            "px-2.5 py-1.5 text-xs transition-colors",
            v === value ? "bg-active text-active-fg" : "text-muted hover:bg-hover hover:text-ink",
          )}
          aria-pressed={v === value}
          onClick={() => onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Minimal markdown: "## " headings, "- " / "1. " lists, **bold**, *italic*, `code`. Every text node goes through <T>. */
export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push(<p key={blocks.length} className="mb-2.5"><Inline text={para.join(" ")} /></p>);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}><Inline text={it} /></li>);
    blocks.push(
      list.ordered
        ? <ol key={blocks.length} className="mb-2.5 list-decimal pl-5.5">{items}</ol>
        : <ul key={blocks.length} className="mb-2.5 list-disc pl-5.5 marker:text-accent">{items}</ul>,
    );
    list = null;
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const bullet = /^[-*•]\s+(.*)/.exec(line);
    const num = /^\d+[.)]\s+(.*)/.exec(line);
    const head = /^#{1,4}\s+(.*)/.exec(line);
    if (!line) {
      flushPara();
      flushList();
    } else if (head) {
      flushPara();
      flushList();
      blocks.push(<SubHead key={blocks.length}><Inline text={head[1]} /></SubHead>);
    } else if (bullet || num) {
      flushPara();
      const ordered = Boolean(num);
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? num)![1]);
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return <div className="[&>:last-child]:mb-0">{blocks}</div>;
}

/** `code`, **bold**, *italic*, in that priority; a lone "*" with a space after it stays literal. */
const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|\*(?!\s)(.+?)(?<!\s)\*/g;

function Inline({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(<T key={last}>{text.slice(last, m.index)}</T>);
    const [, code, bold, italic] = m;
    out.push(
      code !== undefined
        ? <code key={m.index} className="rounded bg-accent-soft px-1 py-px text-active-fg"><T>{code}</T></code>
        : bold !== undefined
          ? <strong key={m.index} className="font-semibold"><T>{bold}</T></strong>
          : <em key={m.index}><T>{italic}</T></em>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(<T key={last}>{text.slice(last)}</T>);
  return <>{out}</>;
}

/** Pulsing dot used as a loading indicator. */
export function Dot({ small }: { small?: boolean }) {
  return <span className={cx("inline-block animate-pulse-dot rounded-full bg-accent", small ? "size-2" : "size-3")} />;
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-start gap-2.5 py-4 text-muted">
      {/* One line tall, so the dot stays on the first line of a wrapped label and never shrinks */}
      <span className="flex h-lh shrink-0 items-center"><Dot /></span>
      <span className="min-w-0 wrap-anywhere">{label}</span>
    </div>
  );
}

/** A caught error, as its code's message; hovering shows the technical detail, if any. */
export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      className="my-2.5 flex items-center justify-between gap-3 rounded-lg border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-accent"
      title={errorDetail(error)}
    >
      {errorMessage(error)}
      {onRetry && (
        <button
          className="flex-none rounded-md border border-accent px-2.5 py-0.5 transition-colors hover:bg-accent hover:text-paper"
          onClick={onRetry}
        >
          {t("common.retry")}
        </button>
      )}
    </div>
  );
}

/**
 * A lazily-loaded section: a button that "pimps" the entry with more data on demand.
 * Pinned sections (☆) load automatically for every entry of that kind.
 */
export function Section<D>({
  kind,
  query,
  name,
  label,
  render,
}: {
  kind: Kind;
  query: string;
  name: string;
  label: string;
  render: (data: D) => ReactNode;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const pinned = settings.autoSections[kind]?.includes(name) ?? false;
  const [open, setOpen] = useState(pinned);
  const [state, setState] = useState<{ data?: D; error?: unknown; loading?: boolean }>({});

  const load = (refresh = false) => {
    setState({ loading: true });
    fetchSection<D>(kind, query, name, refresh).then(
      (data) => setState({ data }),
      (error: unknown) => setState({ error }),
    );
  };

  useEffect(() => {
    setState({});
    setOpen(pinned);
    if (pinned) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, query, name]);

  const toggle = () => {
    if (!open && !state.data && !state.loading) load();
    setOpen(!open);
  };

  return (
    <section className="rounded-xl border border-line bg-paper shadow-xs">
      <header className="flex items-center justify-between">
        <button
          className="flex flex-1 items-center gap-2 px-4 py-3 text-left font-medium transition-colors hover:text-accent"
          onClick={toggle}
          aria-expanded={open}
        >
          <span className={cx("w-3 text-muted transition-transform", open && "rotate-90")}>▸</span> {label}
          {state.loading && <Dot small />}
        </button>
        <span className="flex gap-0.5 pr-2">
          {state.data && open && (
            <IconButton title={t("common.regenerate")} onClick={() => load(true)}>
              ↻
            </IconButton>
          )}
          <IconButton
            active={pinned}
            title={pinned ? t("sections.unpin") : t("sections.pin")}
            onClick={() => toggleAutoSection(kind, name)}
          >
            {pinned ? "★" : "☆"}
          </IconButton>
        </span>
      </header>
      {open && (
        <div className="border-t border-line px-5 pt-1 pb-4">
          {state.loading && <Spinner label={t("common.generating")} />}
          {state.error !== undefined && <ErrorBox error={state.error} onRetry={() => load()} />}
          {state.data && render(state.data)}
        </div>
      )}
    </section>
  );
}

/** Stack of lazily-loaded sections below an entry. */
export function Sections({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-col gap-2">{children}</div>;
}
