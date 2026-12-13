import { useEffect, useState, type ReactNode } from "react";
import { fetchSection } from "../api.ts";
import { navigate, openWord } from "../nav.ts";
import { toggleAutoSection, useSettings } from "../settings.ts";
import type { Kind } from "../types.ts";
import { T } from "./Zh.tsx";

const POS_CLASS: Record<string, string> = {
  noun: "n", "proper noun": "n", pronoun: "r", verb: "v", adjective: "a", adverb: "d",
  "measure word": "q", numeral: "q", particle: "u", preposition: "p", conjunction: "c",
  idiom: "i", "set phrase": "i", interjection: "e", onomatopoeia: "e",
};

export function Pos({ pos }: { pos: string }) {
  return <span className={`pos pos-${POS_CLASS[pos] ?? "x"}`}>{pos}</span>;
}

// LLM-filled labels (register, level…) are sometimes a whole sentence; those wrap like text
// instead of stretching a single-line pill across the layout.
const LONG_BADGE = 28;
const badgeClass = (children: ReactNode, extra = "") =>
  `badge ${extra} ${typeof children === "string" && children.length > LONG_BADGE ? "long" : ""}`;

export function Badge({ children }: { children: ReactNode }) {
  return <span className={badgeClass(children)}>{children}</span>;
}

export function WordChip({ w }: { w: { word: string; pinyin: string; gloss_en: string } }) {
  return (
    <button className="word-chip" onClick={() => openWord(w.word)}>
      <span className="zh">{w.word}</span>
      <span className="py">{w.pinyin}</span>
      <span className="gl">{w.gloss_en}</span>
    </button>
  );
}

/** An example sentence. The ↗ button opens the whole sentence as a zh_text entry. */
export function Example({ zh, en, note, tag }: { zh: string; en: string; note?: string; tag?: string }) {
  return (
    <div className="example">
      <div className="example-zh">
        <T>{zh}</T>
        <button className="icon-btn" title="Analyse this sentence" onClick={() => navigate(zh, "zh_text")}>
          ↗
        </button>
        {tag && <span className={badgeClass(tag, "subtle")}>{tag}</span>}
      </div>
      <div className="example-en">{en}</div>
      {note && <div className="example-note">{note}</div>}
    </div>
  );
}

export function Card({ title, children, aside }: { title?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="card">
      {(title || aside) && (
        <header className="card-head">
          <h3>{title}</h3>
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

/** Minimal markdown: "## " headings, "- " / "1. " lists, **bold**. Every text node goes through <T>. */
export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push(<p key={blocks.length}><Inline text={para.join(" ")} /></p>);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}><Inline text={it} /></li>);
    blocks.push(list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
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
      blocks.push(<h4 key={blocks.length}><Inline text={head[1]} /></h4>);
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
  return <div className="markdown">{blocks}</div>;
}

function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}><T>{part}</T></strong> : <T key={i}>{part}</T>))}
    </>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="spinner">
      <span className="spinner-dot" />
      {label}
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="error">
      {error}
      {onRetry && <button onClick={onRetry}>Retry</button>}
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
  const settings = useSettings();
  const pinned = settings.autoSections[kind]?.includes(name) ?? false;
  const [open, setOpen] = useState(pinned);
  const [state, setState] = useState<{ data?: D; error?: string; loading?: boolean }>({});

  const load = (refresh = false) => {
    setState({ loading: true });
    fetchSection<D>(kind, query, name, refresh).then(
      (data) => setState({ data }),
      (e: Error) => setState({ error: e.message }),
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
    <section className={`section ${open ? "open" : ""}`}>
      <header className="section-head">
        <button className="section-toggle" onClick={toggle}>
          <span className="chev">{open ? "▾" : "▸"}</span> {label}
          {state.loading && <span className="spinner-dot small" />}
        </button>
        <span className="section-tools">
          {state.data && open && (
            <button className="icon-btn" title="Regenerate" onClick={() => load(true)}>
              ↻
            </button>
          )}
          <button
            className={`icon-btn ${pinned ? "pinned" : ""}`}
            title={pinned ? "Stop auto-loading this section" : "Always load this section"}
            onClick={() => toggleAutoSection(kind, name)}
          >
            {pinned ? "★" : "☆"}
          </button>
        </span>
      </header>
      {open && (
        <div className="section-body">
          {state.loading && <Spinner label="Generating…" />}
          {state.error && <ErrorBox error={state.error} onRetry={() => load()} />}
          {state.data && render(state.data)}
        </div>
      )}
    </section>
  );
}
