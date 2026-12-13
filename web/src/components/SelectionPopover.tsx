import { useEffect, useState } from "react";
import { navigate } from "../nav.ts";
import type { Kind } from "../types.ts";

/** Select any text on the page to send it to the prompt, optionally forcing the kind. */
export function SelectionPopover() {
  const [sel, setSel] = useState<{ text: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const onUp = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest(".sel-pop, input, select, textarea")) return;
      // Let the browser finish updating the selection first.
      setTimeout(() => {
        const s = window.getSelection();
        const text = s?.toString().trim() ?? "";
        if (!s || !text || text.length > 500) return setSel(null);
        const rect = s.getRangeAt(0).getBoundingClientRect();
        setSel({ text, x: rect.left + rect.width / 2, y: rect.top });
      });
    };
    const clear = () => setSel(null);
    document.addEventListener("mouseup", onUp);
    window.addEventListener("scroll", clear, { passive: true });
    return () => {
      document.removeEventListener("mouseup", onUp);
      window.removeEventListener("scroll", clear);
    };
  }, []);

  if (!sel) return null;
  const go = (kind?: Kind) => {
    navigate(sel.text, kind);
    window.getSelection()?.removeAllRanges();
    setSel(null);
  };
  return (
    <div className="sel-pop" style={{ left: sel.x, top: sel.y }} onMouseDown={(e) => e.preventDefault()}>
      <button onClick={() => go()}>Look up</button>
      <button onClick={() => go("word")}>Word</button>
      <button onClick={() => go("zh_text")}>Sentence</button>
      <button onClick={() => go("en_text")}>EN→ZH</button>
      <button onClick={() => go("question")}>Ask</button>
    </div>
  );
}
