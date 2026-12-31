import { useEffect, useRef, useState } from "react";
import { fetchEntry, fetchInfo, peekEntry } from "./api.ts";
import { entryHref, getHistory, linkClick, navigate, replaceRoute, useRoute } from "./nav.ts";
import { updateSettings, useSettings } from "./settings.ts";
import { isBookmarked, toggleBookmark, useBookmarks } from "./bookmarks.ts";
import { canUseExtension, useExtension } from "./extension.ts";
import { KIND_LABELS, type Entry, type Kind } from "./types.ts";
import { Dot, ErrorBox, IconButton, Pill } from "./components/ui.tsx";
import { SelectionPopover } from "./components/SelectionPopover.tsx";
import { ExtensionLinks, SettingsButton } from "./components/SettingsDialog.tsx";
import { Tooltip } from "./components/Zh.tsx";
import { EnTextEntry, GrammarEntry, HanziEntry, QuestionEntry, WordEntry, ZhTextEntry } from "./entries/entries.tsx";

const TITLE_MAX = 40;

function pageTitle(q: string) {
  // Count code points, not UTF-16 units, so the cut never splits a character.
  const chars = [...q.replace(/\s+/g, " ")];
  return `zh · ${chars.length > TITLE_MAX ? `${chars.slice(0, TITLE_MAX - 1).join("").trimEnd()}…` : chars.join("")}`;
}

export function App() {
  const route = useRoute();
  return (
    <>
      {/* React puts this ahead of index.html's <title>, which shows again on the home page. */}
      {route.q && <title>{pageTitle(route.q)}</title>}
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
      <a
        href={entryHref("")}
        onClick={linkClick("")}
        className="grid size-10 flex-none place-items-center rounded-md bg-accent font-zh text-2xl font-black text-white no-underline shadow-xs transition-transform hover:-rotate-3"
        title="Home"
      >
        中
      </a>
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
        {/* The native arrow ignores padding, so it's hidden and drawn here with room to breathe. */}
        <div className="relative flex border-t border-line text-muted sm:border-t-0 sm:border-l">
          <select
            value={selectValue}
            onChange={(e) => {
              const next = e.target.value as Kind | "";
              if (editingShown) navigate(route.q, next || undefined);
              else setKind(next);
            }}
            title="Force how the query is interpreted"
            className="w-full appearance-none bg-transparent py-2 pr-9 pl-2.5 outline-none sm:py-0"
          >
            <option value="">Auto</option>
            {Object.entries(KIND_LABELS).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2"
          >
            <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </svg>
        </div>
      </form>
      {/* Phones: shares the first row with the logo, pushed to the far end. */}
      <div className="ml-auto sm:ml-0">
        <SettingsButton />
      </div>
    </header>
  );
}

function Footer() {
  const [model, setModel] = useState("");
  const extension = useExtension();
  useEffect(() => {
    fetchInfo().then((i) => setModel(i.model), () => {});
  }, []);
  return (
    <footer className="flex flex-col items-center gap-2.5 px-3 pb-6 text-xs text-muted">
      {extension === "missing" && canUseExtension && (
        <div>
          Get the ShangHover extension: <ExtensionLinks />
        </div>
      )}
      {model && <div>Entries generated by {model}</div>}
    </footer>
  );
}

/**
 * Suggests ShangHover to someone using a mouse without it. The built-in tooltip only has
 * pinyin and a gloss; the extension has full entries, and works on any site.
 */
function ExtensionHint() {
  const { tooltips, extensionHintDismissed } = useSettings();
  const extension = useExtension();
  if (extension !== "missing" || tooltips !== "auto" || extensionHintDismissed || !canUseExtension) return null;
  return (
    <div className="mx-auto mt-9 flex max-w-140 items-start gap-3 rounded-xl border border-line bg-paper px-4 py-3 text-left text-sm text-muted">
      <p className="m-0 flex-1">
        For full dictionary entries when hovering Chinese, here and on any other site, install the ShangHover
        browser extension (<ExtensionLinks />). zh then leaves hovering to it and keeps its own pop-ups for touch.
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
  if (!entry || entry.query !== q || (kind && entry.kind !== kind)) return <EntryLoading q={q} />;

  return (
    <article>
      <div className="mb-4.5 flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted">Showing as</span>
        <span className="rounded-md border border-accent bg-accent-soft px-2 py-0.5 text-xs text-accent" title="To show it as something else, pick a type in the selector next to the search box">
          {KIND_LABELS[entry.kind]}
        </span>
        <IconButton title="Regenerate this entry" onClick={() => setNonce((n) => n + 1)}>↻</IconButton>
        <BookmarkButton query={entry.query} kind={entry.kind} />
      </div>
      {renderEntry(entry)}
    </article>
  );
}

// The query gets its own block under the status line, so English queries don't run into "Looking up".
function EntryLoading({ q }: { q: string }) {
  const han = /\p{Script=Han}/u.test(q);
  return (
    <div role="status" aria-live="polite">
      <div className="mb-3 flex items-center gap-2 text-xs tracking-wide text-muted uppercase">
        <Dot small />
        Looking up
      </div>
      <blockquote className={`m-0 border-l-4 border-accent py-1 pl-4 wrap-anywhere ${han ? "font-zh text-4xl/tight" : "text-xl/snug"}`}>
        {q}
      </blockquote>
      <div aria-hidden="true" className="mt-8 space-y-3 motion-safe:animate-pulse">
        {["w-1/3", "w-full", "w-5/6", "w-2/3"].map((w) => (
          <div key={w} className={`h-3.5 ${w} rounded-sm bg-hover`} />
        ))}
      </div>
    </div>
  );
}

// Not ☆/★: those pin a section to load automatically.
function BookmarkButton({ query, kind }: { query: string; kind: Kind }) {
  const on = isBookmarked(useBookmarks(), query, kind);
  return (
    <IconButton title={on ? "Remove bookmark" : "Bookmark"} active={on} onClick={() => toggleBookmark(query, kind)}>
      <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" className="-mt-0.5 inline-block align-middle">
        <path
          d="M6 3.5h12v17l-6-4.5-6 4.5z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          fill={on ? "currentColor" : "none"}
        />
      </svg>
    </IconButton>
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

/** A Pill with the entry's type and a button to remove the bookmark. */
function BookmarkChip({ query, kind }: { query: string; kind: Kind }) {
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-paper font-zh-sans shadow-xs transition-colors hover:border-accent">
      <a
        href={entryHref(query, kind)}
        onClick={linkClick(query, kind)}
        className="py-1.5 pl-3.5 text-ink no-underline transition-colors hover:text-accent"
      >
        {query}
        <span className="ml-1.5 font-sans text-[11px] text-muted">{KIND_LABELS[kind]}</span>
      </a>
      <button
        title="Remove bookmark"
        aria-label="Remove bookmark"
        className="py-1.5 pr-3 pl-2 text-xs text-muted transition-colors hover:text-accent"
        onClick={() => toggleBookmark(query, kind)}
      >
        ✕
      </button>
    </span>
  );
}

// Varied widths so the placeholders read as words of different lengths.
const SKELETON_WIDTHS = ["w-20", "w-28", "w-36", "w-24", "w-32"];

function BookmarksSkeleton() {
  return (
    <div aria-hidden="true" className="motion-safe:animate-pulse">
      <div className="mx-auto mt-9 mb-2.5 h-[13px] w-24 rounded-sm bg-hover" />
      <div className="my-4 flex flex-wrap justify-center gap-2">
        {SKELETON_WIDTHS.map((w, i) => (
          <span key={i} className={`h-9 ${w} rounded-full border border-line bg-hover`} />
        ))}
      </div>
    </div>
  );
}

function Home() {
  const history = getHistory();
  const bookmarks = useBookmarks();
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
      {/* The samples only fill in until something is bookmarked. While the bookmarks load,
          placeholders shaped like a few of them hold the space. */}
      {!bookmarks && <BookmarksSkeleton />}
      {bookmarks?.length === 0 && (
        <div className="my-4 flex flex-wrap justify-center gap-2">
          {SAMPLES.map(([s, k]) => (
            <Pill key={s} q={s} kind={k}>{s}</Pill>
          ))}
        </div>
      )}
      {!!bookmarks?.length && (
        <>
          <h3 className="mt-9 mb-2.5 text-[13px] font-semibold tracking-[.08em] text-muted uppercase">Bookmarks</h3>
          <div className="my-4 flex flex-wrap justify-center gap-2">
            {bookmarks.map((b) => (
              <BookmarkChip key={`${b.kind}|${b.query}`} query={b.query} kind={b.kind} />
            ))}
          </div>
        </>
      )}
      {history.length > 0 && (
        <>
          <h3 className="mt-9 mb-2.5 text-[13px] font-semibold tracking-[.08em] text-muted uppercase">Recent</h3>
          <div className="my-4 flex flex-wrap justify-center gap-2">
            {history.slice(0, 30).map((h) => (
              <Pill key={h} subtle q={h}>{h}</Pill>
            ))}
          </div>
        </>
      )}
      <ExtensionHint />
    </div>
  );
}
