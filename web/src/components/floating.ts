import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

const GAP = 8; // distance from the anchor
const MARGIN = 8; // minimum distance from the viewport edges

/**
 * Position for a floating element next to `anchor` (viewport coordinates): above and
 * centered when it fits, flipped below when there's no room above, and always clamped
 * inside the viewport.
 */
function place(anchor: DOMRect, el: HTMLElement) {
  const { width, height } = el.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;

  let top = anchor.top - GAP - height;
  if (top < MARGIN) top = anchor.bottom + GAP;
  top = Math.max(MARGIN, Math.min(top, vh - MARGIN - height));

  let left = anchor.left + anchor.width / 2 - width / 2;
  left = Math.max(MARGIN, Math.min(left, vw - MARGIN - width));

  return { left: Math.round(left), top: Math.round(top) };
}

/**
 * Keeps a fixed-position element inside the viewport. Measures after every render, so
 * it re-places itself when its content (and therefore size) changes.
 */
export function useFloating<T extends HTMLElement>(anchor: DOMRect | null) {
  const ref = useRef<T>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    if (!anchor || !ref.current) {
      if (pos) setPos(null);
      return;
    }
    const next = place(anchor, ref.current);
    if (next.left !== pos?.left || next.top !== pos?.top) setPos(next);
  });

  // Render hidden at the origin for the first measurement to avoid a flash in the wrong spot.
  const style: CSSProperties = pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: "hidden" };
  return { ref, style };
}
