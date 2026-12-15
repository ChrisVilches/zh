import { useEffect, useRef, useState, type ReactNode } from "react";
import { fetchEntry, fetchInfo, peekEntry } from "./api.ts";
import { getHistory, navigate, replaceRoute, useRoute } from "./nav.ts";
import { updateSettings, useSettings, type PinyinMode, type PopupMode } from "./settings.ts";
import { canUseExtension, EXTENSION_URL, useExtension } from "./extension.ts";
import { KIND_LABELS, type Entry, type Kind } from "./types.ts";
import { ErrorBox, IconButton, Pill, Spinner, Toggle } from "./components/ui.tsx";
import { SelectionPopover } from "./components/SelectionPopover.tsx";
import { Tooltip } from "./components/Zh.tsx";
import { EnTextEntry, GrammarEntry, HanziEntry, QuestionEntry, WordEntry, ZhTextEntry } from "./entries/entries.tsx";

export function App() {
  const route = useRoute();
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-230 px-3 pt-4 pb-20 sm:px-5 sm:pt-6 sm:pb-30">{route.q ? <EntryView q={route.q} kind={route.kind} /> : <Home />}</main>
      <Footer />
      <Tooltip />
      <SelectionPopover />
    </>
  );
}

function TopBar() {
  const route = useRoute();
  const settings = useSettings();
  const [value, setValue] = useState(route.q);
  // Type chosen for a *new* query (one that differs from the entry being shown).
  const [kind, setKind] = useState<Kind | "">("");
  const input = useRef<HTMLInputElement>(null);
  // While the box still holds the shown query, the selector mirrors that entry's type and
  // changing it re-shows the entry; once the text is edited it's a choice for the next search.
  const editingShown = route.q !== "" && value.trim() === route.q;
  const selectValue = editingShown ? (route.kind ?? "") : kind;

  useEffect(() => setValue(route.q), [route.q]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName ?? "")) return;
      const el = input.current;
      if (!el) return;
      if (e.key === "/") {
        // Like YouTube: focus with the cursor at the end, keeping the query.
        e.preventDefault();
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-line bg-canvas/85 px-3 py-2 backdrop-blur-md sm:flex-nowrap sm:px-5 sm:py-2.5">
      <button
        className="size-10 flex-none rounded-md bg-accent font-zh text-2xl font-black text-white shadow-xs transition-transform hover:-rotate-3"
        onClick={() => navigate("")}
        title="Home"
      >
        中
      </button>
      {/* Phones: prompt and type selector on separate rows, so the prompt gets the full width. */}
      <form
        className="order-3 flex basis-full flex-col overflow-hidden rounded-xl border border-line bg-paper shadow-xs transition-shadow focus-within:border-accent focus-within:ring-3 focus-within:ring-accent-soft sm:order-none sm:flex-1 sm:basis-auto sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) navigate(value, kind || undefined);
          setKind("");
          input.current?.blur();
        }}
      >
        <div className="flex min-w-0 flex-1">
          <input
            ref={input}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && e.currentTarget.blur()}
            placeholder="Type anything: 学习, 行, 我把作业写完了, “to procrastinate”, 把字句, difference between 的/地/得…"
            autoFocus
            // Without this, mobile keyboards offer "Next" (to the type selector) instead of submitting.
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-[17px] text-ink outline-none placeholder:text-muted/70"
          />
          {value && (
            <button
              type="button"
              title="Clear"
              aria-label="Clear"
              className="flex-none px-3 text-muted transition-colors hover:text-ink"
              onClick={() => {
                setValue("");
                input.current?.focus();
              }}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
              </svg>
            </button>
          )}
        </div>
        <select
          value={selectValue}
          onChange={(e) => {
            const next = e.target.value as Kind | "";
            if (editingShown) navigate(route.q, next || undefined);
            else setKind(next);
          }}
          title="Force how the query is interpreted"
          className="border-t border-line bg-transparent px-2.5 py-2 text-muted outline-none sm:border-t-0 sm:border-l sm:py-0"
        >
          <option value="">Auto</option>
          {Object.entries(KIND_LABELS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
      </form>
      <Toggle<PinyinMode>
        title="Pinyin display for all Chinese text"
        options={[["hover", "pinyin on hover"], ["always", "pinyin always"], ["off", "off"]]}
        value={settings.pinyin}
        onChange={(pinyin) => updateSettings({ pinyin })}
      />
    </header>
  );
}

const link = "text-accent underline-offset-2 hover:underline";

function Footer() {
  const [model, setModel] = useState("");
  const { popups } = useSettings();
  const extension = useExtension();
  useEffect(() => {
    fetchInfo().then((i) => setModel(i.model), () => {});
  }, []);
  const status: Record<typeof extension, ReactNode> = {
    checking: null,
    active: "ShangHover is active",
    inactive: "ShangHover is off on this page",
    missing: canUseExtension && (
      <a className={link} href={EXTENSION_URL} target="_blank" rel="noreferrer">
        Get the ShangHover extension
      </a>
    ),
  };
  // What the selected mode does right now. "auto" depends on whether ShangHover is active.
  const explanation: Record<PopupMode, string> = {
    auto:
      extension === "active"
        ? "Auto: hovering with the mouse shows ShangHover instead; zh's own pop-ups stay for touch."
        : "Auto: zh's own pop-ups show, and step aside for the mouse whenever ShangHover is active.",
    on: "Always: zh's own pop-ups show even when ShangHover is active, so both can appear.",
    off: "Off: zh never shows its own pop-ups. Click or tap a word to open it.",
  };
  return (
    <footer className="flex flex-col items-center gap-2.5 px-3 pb-6 text-xs text-muted">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
        <span title="zh's word tooltip and the bar that appears when you select text">Built-in pop-ups</span>
        <Toggle<PopupMode>
          title="zh's own word tooltip and selection bar. They don't affect the ShangHover extension."
          options={[["auto", "auto"], ["on", "always"], ["off", "off"]]}
          value={popups}
          onChange={(popups) => updateSettings({ popups })}
        />
        {status[extension]}
      </div>
      <p className="m-0 max-w-140 text-center">{explanation[popups]}</p>
      {model && <div>Entries generated by {model}</div>}
    </footer>
  );
}

/**
 * Suggests ShangHover to someone using a mouse without it. The built-in tooltip only has
 * pinyin and a gloss; the extension has full entries, and works on any site.
 */
function ExtensionHint() {
  const { popups, extensionHintDismissed } = useSettings();
  const extension = useExtension();
  if (extension !== "missing" || popups !== "auto" || extensionHintDismissed || !canUseExtension) return null;
  return (
    <div className="mx-auto mt-9 flex max-w-140 items-start gap-3 rounded-xl border border-line bg-paper px-4 py-3 text-left text-sm text-muted">
      <p className="m-0 flex-1">
        For full dictionary entries when hovering Chinese, here and on any other site, install the{" "}
        <a className={link} href={EXTENSION_URL} target="_blank" rel="noreferrer">ShangHover</a> browser extension.
        zh then leaves hovering to it and keeps its own pop-ups for touch.
      </p>
      <IconButton title="Dismiss" onClick={() => updateSettings({ extensionHintDismissed: true })}>✕</IconButton>
    </div>
  );
}

function EntryView({ q, kind }: { q: string; kind?: Kind }) {
  const [state, setState] = useState<{ entry?: Entry; error?: string }>({});
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    const refresh = nonce > 0;
    // Keep showing a cached entry synchronously to avoid a spinner flash on back-navigation.
    if (!peekEntry(q, kind) || refresh) setState({});
    fetchEntry(q, kind, refresh).then(
      (entry) => {
        if (!alive) return;
        setState({ entry });
        // Pin the resolved kind into the URL so back/forward return to the same view.
        if (!kind || entry.query !== q) replaceRoute({ q: entry.query, kind: entry.kind });
      },
      (e: Error) => alive && setState({ error: e.message }),
    );
    return () => {
      alive = false;
    };
  }, [q, kind, nonce]);

  if (state.error) return <ErrorBox error={state.error} onRetry={() => setNonce((n) => n + 1)} />;
  const entry = state.entry;
  if (!entry || entry.query !== q || (kind && entry.kind !== kind)) return <Spinner label={`Looking up ${q}…`} />;

  return (
    <article>
      <div className="mb-4.5 flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted">Showing as</span>
        <span className="rounded-md border border-accent bg-accent-soft px-2 py-0.5 text-xs text-accent" title="To show it as something else, pick a type in the selector next to the search box">
          {KIND_LABELS[entry.kind]}
        </span>
        <IconButton title="Regenerate this entry" onClick={() => setNonce((n) => n + 1)}>↻</IconButton>
      </div>
      {renderEntry(entry)}
    </article>
  );
}

function renderEntry(entry: Entry) {
  switch (entry.kind) {
    case "word": return <WordEntry entry={entry} />;
    case "hanzi": return <HanziEntry entry={entry} />;
    case "zh_text": return <ZhTextEntry entry={entry} />;
    case "en_text": return <EnTextEntry entry={entry} />;
    case "grammar": return <GrammarEntry entry={entry} />;
    case "question": return <QuestionEntry entry={entry} />;
  }
}

const SAMPLES: [string, Kind | undefined][] = [
  ["学习", undefined],
  ["行", undefined],
  ["我把作业写完了。", undefined],
  ["I can't be bothered", undefined],
  ["是…的", "grammar"],
  ["What's the difference between 想 and 要?", undefined],
  ["画蛇添足", undefined],
];

function Home() {
  const history = getHistory();
  return (
    <div className="pt-[10vh] text-center">
      <h1 className="m-0 inline-flex items-center gap-4.5 text-7xl/none font-semibold tracking-tight">
        <span className="grid size-22 place-items-center rounded-xl bg-accent font-zh text-6xl/none font-black tracking-normal text-white shadow-md">中</span>
        zh
      </h1>
      <p className="mx-auto mt-4.5 mb-7 max-w-140 text-muted">
        Type a word, a character, a sentence, English, a grammar pattern, or just ask a question.
        Hover any Chinese for pinyin, click it to look it up, or select text to query it.
      </p>
      <div className="my-4 flex flex-wrap justify-center gap-2">
        {SAMPLES.map(([s, k]) => (
          <Pill key={s} onClick={() => navigate(s, k)}>{s}</Pill>
        ))}
      </div>
      {history.length > 0 && (
        <>
          <h3 className="mt-9 mb-2.5 text-[13px] font-semibold tracking-[.08em] text-muted uppercase">Recent</h3>
          <div className="my-4 flex flex-wrap justify-center gap-2">
            {history.slice(0, 30).map((h) => (
              <Pill key={h} subtle onClick={() => navigate(h)}>{h}</Pill>
            ))}
          </div>
        </>
      )}
      <ExtensionHint />
    </div>
  );
}
