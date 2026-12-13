import { useEffect, useRef, useState } from "react";
import { fetchEntry, peekEntry } from "./api.ts";
import { getHistory, navigate, replaceRoute, useRoute } from "./nav.ts";
import { updateSettings, useSettings, type PinyinMode } from "./settings.ts";
import { KIND_LABELS, type Entry, type Kind } from "./types.ts";
import { ErrorBox, Spinner } from "./components/ui.tsx";
import { SelectionPopover } from "./components/SelectionPopover.tsx";
import { Tooltip } from "./components/Zh.tsx";
import { EnTextEntry, GrammarEntry, HanziEntry, QuestionEntry, WordEntry, ZhTextEntry } from "./entries/entries.tsx";

export function App() {
  const route = useRoute();
  return (
    <>
      <TopBar />
      <main className="main">{route.q ? <EntryView q={route.q} kind={route.kind} /> : <Home />}</main>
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
    <header className="topbar">
      <button className="logo" onClick={() => navigate("")} title="Home">中</button>
      <form
        className="search"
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
        />
        <select
          value={selectValue}
          onChange={(e) => {
            const next = e.target.value as Kind | "";
            if (editingShown) navigate(route.q, next || undefined);
            else setKind(next);
          }}
          title="Force how the query is interpreted"
        >
          <option value="">Auto</option>
          {Object.entries(KIND_LABELS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
      </form>
      <div className="pinyin-mode" title="Pinyin display for all Chinese text">
        {(["hover", "always", "off"] as PinyinMode[]).map((m) => (
          <button key={m} className={settings.pinyin === m ? "active" : ""} onClick={() => updateSettings({ pinyin: m })}>
            {m === "hover" ? "pinyin on hover" : m === "always" ? "pīnyīn" : "off"}
          </button>
        ))}
      </div>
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
    <article className={`entry entry-${entry.kind}`}>
      <div className="kind-bar">
        <span className="muted small">Showing as</span>
        <span className="kind-chip active" title="To show it as something else, pick a type in the selector next to the search box">
          {KIND_LABELS[entry.kind]}
        </span>
        <button className="icon-btn" title="Regenerate this entry" onClick={() => setNonce((n) => n + 1)}>↻</button>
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
    <div className="home">
      <h1 className="home-title"><span className="home-seal">中</span>zh</h1>
      <p className="home-sub">
        Type a word, a character, a sentence, English, a grammar pattern, or just ask a question.
        Hover any Chinese for pinyin, click it to look it up, or select text to query it.
      </p>
      <div className="follow-ups">
        {SAMPLES.map(([s, k]) => (
          <button key={s} className="follow-up" onClick={() => navigate(s, k)}>{s}</button>
        ))}
      </div>
      {history.length > 0 && (
        <>
          <h3 className="home-h">Recent</h3>
          <div className="follow-ups">
            {history.slice(0, 30).map((h) => (
              <button key={h} className="follow-up subtle" onClick={() => navigate(h)}>{h}</button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
