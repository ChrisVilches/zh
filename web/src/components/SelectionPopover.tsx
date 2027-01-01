import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { nativePopups } from "../extension.ts";
import { navigate } from "../nav.ts";
import type { Kind } from "../types.ts";
import { DOCKED_TOP, pressedByTouch, useFloating } from "./floating.ts";

const btn = "text-pop-fg transition-colors hover:bg-accent hover:text-white";

/**
 * Select any text on the page to send it to the prompt, optionally forcing the kind.
 * Floats over the selection for a mouse; docks to the top for touch, where the browser's
 * own selection menu takes the space next to the selection and its Touch to Search panel
 * the bottom edge (see floating.ts). Follows its pop-up setting (nativePopups in extension.ts).
 */
export function SelectionPopover() {
  const { t } = useTranslation();
  const [sel, setSel] = useState<{ text: string; rect: DOMRect; docked: boolean } | null>(null);
  const { ref, style } = useFloating<HTMLDivElement>(sel?.rect ?? null, sel?.docked);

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
      const touch = pressedByTouch();
      // A modal dialog makes the page behind it inert, so the bar would be unreachable there.
      const inDialog = s?.anchorNode?.parentElement?.closest("dialog");
      if (!s || !text || text.length > 500 || inDialog || !nativePopups("selectionBar", touch)) return setSel(null);
      setSel({ text, rect: s.getRangeAt(0).getBoundingClientRect(), docked: touch });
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
  const place = sel.docked
    ? `${DOCKED_TOP} px-2 pb-2`
    : "fixed max-w-[calc(100vw-16px)] flex-wrap rounded-lg border shadow-[0_6px_20px_rgb(0_0_0/.25)]";
  const size = sel.docked ? "flex-1 rounded-lg py-3 text-sm" : "px-2.5 py-1.5 text-xs";
  const b = `${btn} ${size}`;
  return (
    <div
      data-sel-pop
      className={`z-60 flex overflow-hidden border-pop-border bg-pop ${place}`}
      ref={ref}
      style={style}
      onMouseDown={(e) => e.preventDefault()}
    >
      <button className={b} onClick={() => go()}>{t("selection.lookUp")}</button>
      <button className={b} onClick={() => go("word")}>{t("selection.word")}</button>
      <button className={b} onClick={() => go("zh_text")}>{t("selection.sentence")}</button>
      <button className={b} onClick={() => go("en_text")}>{t("selection.enToZh")}</button>
      <button className={b} onClick={() => go("question")}>{t("selection.ask")}</button>
    </div>
  );
}
