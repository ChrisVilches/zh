import { useSyncExternalStore } from "react";
import { getSettings } from "./settings.ts";

// The ShangHover browser extension (a sibling project) shows full dictionary popups when
// hovering Chinese on any page. zh asks for it with <meta name="shanghover"> (index.html),
// and the extension answers with <html data-shanghover="active|inactive">: "active" when
// its hover lookups are on here, "inactive" when the user switched them off or disabled
// the site. No attribute means it isn't installed, or hasn't started yet.

// Where to get the extension. All of them are listed instead of picking one by browser;
// the repository is for anyone whose browser has no store listing.
export const EXTENSION_LINKS = [
  {
    label: "Chrome Web Store",
    href: "https://chromewebstore.google.com/detail/shanghover-%E2%80%93-chinese-hove/ifajdeeadlmcjcobbhibghdnjpocjone",
  },
  { label: "GitHub", href: "https://github.com/ChrisVilches/ShangHover" },
];

export type ExtensionState = "checking" | "active" | "inactive" | "missing";

/**
 * Whether to suggest installing the extension: only on devices driven by a mouse. Mobile
 * browsers mostly can't install extensions, and it only reacts to a mouse hovering anyway.
 * A touchscreen laptop counts as a mouse device (its primary pointer).
 */
export const canUseExtension = matchMedia("(hover: hover) and (pointer: fine)").matches;

// How long after the page has loaded to wait for the attribute before deciding the
// extension isn't there. Its content script runs once the page is idle and answers after
// reading its settings, both of which take a moment after the load event.
const DETECT_TIMEOUT = 1500;

const root = document.documentElement;
const announced = () => {
  const v = root.dataset.shanghover;
  return v === "active" || v === "inactive" ? v : undefined;
};

let state: ExtensionState = announced() ?? "checking";
const listeners = new Set<() => void>();
const set = (next: ExtensionState) => {
  if (next === state) return;
  state = next;
  listeners.forEach((l) => l());
};

// The attribute disappears when the extension is removed or reloaded.
new MutationObserver(() => set(announced() ?? "missing")).observe(root, {
  attributes: true,
  attributeFilter: ["data-shanghover"],
});

const giveUp = () => setTimeout(() => state === "checking" && set("missing"), DETECT_TIMEOUT);
if (document.readyState === "complete") giveUp();
else window.addEventListener("load", giveUp, { once: true });

export function useExtension(): ExtensionState {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  );
}

/**
 * Whether zh shows one of its own pop-ups (the word tooltip or the selection bar) for an
 * interaction by touch or by mouse. In "auto" they are fallbacks for when ShangHover isn't
 * doing the job: the mouse ones step aside while it is active here, and the touch ones
 * always show, since the extension only reacts to a mouse hovering (phones, tablets,
 * touchscreen laptops).
 */
export function nativePopups(popup: "tooltips" | "selectionBar", touch: boolean): boolean {
  const mode = getSettings()[popup];
  if (mode !== "auto") return mode === "on";
  return touch || state !== "active";
}
