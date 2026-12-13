import { useEffect, useRef, useState } from "react";
import { fetchEntry, peekEntry } from "./api.ts";
import { getHistory, navigate, replaceRoute, useRoute } from "./nav.ts";
import { updateSettings, useSettings, type PinyinMode } from "./settings.ts";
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
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        input.current?.select();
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
      <form
        className="order-3 flex basis-full overflow-hidden rounded-xl border border-line bg-paper shadow-xs transition-shadow focus-within:border-accent focus-within:ring-3 focus-within:ring-accent-soft sm:order-none sm:flex-1 sm:basis-auto"
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) navigate(value, kind || undefined);
          setKind("");
          input.current?.blur();
        }}
      >
        <input
          ref={input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Type anything: 学习, 行, 我把作业写完了, “to procrastinate”, 把字句, difference between 的/地/得…"
          autoFocus
          // Without this, mobile keyboards offer "Next" (to the type selector) instead of submitting.
          enterKeyHint="search"
          className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-[17px] text-ink outline-none placeholder:text-muted/70"
        />
        <select
          value={selectValue}
          onChange={(e) => {
            const next = e.target.value as Kind | "";
            if (editingShown) navigate(route.q, next || undefined);
            else setKind(next);
          }}
          title="Force how the query is interpreted"
          className="border-l border-line bg-transparent px-2.5 text-muted outline-none"
        >
          <option value="">Auto</option>
          {Object.entries(KIND_LABELS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
      </form>
      <Toggle<PinyinMode>
        title="Pinyin display for all Chinese text"
        options={[["hover", "pinyin on hover"], ["always", "pīnyīn"], ["off", "off"]]}
        value={settings.pinyin}
        onChange={(pinyin) => updateSettings({ pinyin })}
      />
    </header>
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
    </div>
  );
}
