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

// The pointer behind the latest press ("mouse", "touch" or "pen"). Floating UI opened by
// touch docks to a screen edge instead of next to its anchor: there's no cursor
// to sit beside, and the browser's own selection menu (copy, share...) appears right next to
// the selection, covering anything we float there. Deciding per interaction rather than per
// device keeps the cursor-side popups for a mouse even on touchscreen laptops.
let lastPointer = "mouse";
document.addEventListener("pointerdown", (e) => (lastPointer = e.pointerType), true);

export const pressedByTouch = () => lastPointer !== "mouse";

/** Bottom sheet placement for docked floating UI, clear of the home indicator. */
export const DOCKED = "fixed inset-x-0 bottom-0 rounded-t-xl border-t pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgb(0_0_0/.15)]";

/**
 * Top bar placement, for UI shown while text is selected: Chrome on Android opens its
 * Touch to Search panel from the bottom edge for every touch selection, and a page can
 * only prevent that by making text unselectable (user-select: none).
 */
// KNOWN ISSUE(native-ui): docked placement is a best guess, not a guarantee. On touch the
// browser draws its own UI over the page (selection menu, Touch to Search, toolbars...),
// and none of it is exposed to the page: we can't detect it, measure it, or reliably know
// where it will appear, and it differs per browser, OS, version and user setting. The
// edges chosen here dodge what current mobile Chrome does; other browsers or future
// versions may still cover the docked UI, e.g. a selection near the top can put the
// selection menu over the top bar. Revisit if browsers expose this (or users report it).
export const DOCKED_TOP = "fixed inset-x-0 top-0 rounded-b-xl border-b pt-[max(8px,env(safe-area-inset-top))] shadow-[0_6px_20px_rgb(0_0_0/.15)]";

/**
 * Keeps a fixed-position element inside the viewport. Measures after every render, so
 * it re-places itself when its content (and therefore size) changes. Docked elements are
 * positioned by CSS (DOCKED), so they're left alone.
 */
export function useFloating<T extends HTMLElement>(anchor: DOMRect | null, docked = false) {
  const ref = useRef<T>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    if (docked) return;
    if (!anchor || !ref.current) {
      if (pos) setPos(null);
      return;
    }
    const next = place(anchor, ref.current);
    if (next.left !== pos?.left || next.top !== pos?.top) setPos(next);
  });

  // Render hidden at the origin for the first measurement to avoid a flash in the wrong spot.
  const style: CSSProperties = docked ? {} : pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: "hidden" };
  return { ref, style };
}
