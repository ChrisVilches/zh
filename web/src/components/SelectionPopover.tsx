import { useEffect, useState } from "react";
import { navigate } from "../nav.ts";
import type { Kind } from "../types.ts";
import { useFloating } from "./floating.ts";

const btn = "px-2.5 py-1.5 text-xs text-pop-fg transition-colors hover:bg-accent hover:text-white";

/** Select any text on the page to send it to the prompt, optionally forcing the kind. */
export function SelectionPopover() {
  const [sel, setSel] = useState<{ text: string; rect: DOMRect } | null>(null);
  const { ref, style } = useFloating<HTMLDivElement>(sel?.rect ?? null);

  useEffect(() => {
    // Driven by selectionchange so touch selections (long-press, drag handles) count too.
    // While a mouse button is held the selection is still being dragged out, so wait for
    // the release; otherwise wait for the selection to settle.
    let dragging = false;
    let timer: number | undefined;
    const update = () => {
      clearTimeout(timer);
      if (dragging || document.activeElement?.closest("input, select, textarea")) return;
      const s = window.getSelection();
      const text = s?.toString().trim() ?? "";
      if (!s || !text || text.length > 500) return setSel(null);
      setSel({ text, rect: s.getRangeAt(0).getBoundingClientRect() });
    };
    const onChange = () => {
      clearTimeout(timer);
      timer = window.setTimeout(update, 250);
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && !(e.target as HTMLElement).closest("[data-sel-pop]")) dragging = true;
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      setTimeout(update); // let the browser finish updating the selection first
    };
    const clear = () => setSel(null);
    document.addEventListener("selectionchange", onChange);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerup", onUp);
    window.addEventListener("scroll", clear, { passive: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", onChange);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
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
    <div
      data-sel-pop
      className="fixed z-60 flex max-w-[calc(100vw-16px)] flex-wrap overflow-hidden rounded-lg border border-pop-border bg-pop shadow-[0_6px_20px_rgb(0_0_0/.25)]"
      ref={ref}
      style={style}
      onMouseDown={(e) => e.preventDefault()}
    >
      <button className={btn} onClick={() => go()}>Look up</button>
      <button className={btn} onClick={() => go("word")}>Word</button>
      <button className={btn} onClick={() => go("zh_text")}>Sentence</button>
      <button className={btn} onClick={() => go("en_text")}>EN→ZH</button>
      <button className={btn} onClick={() => go("question")}>Ask</button>
    </div>
  );
}
