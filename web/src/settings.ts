import { useSyncExternalStore } from "react";
import type { Kind } from "./types.ts";
import type { Locale } from "./i18n.ts";

export type PinyinMode = "hover" | "always" | "off";
/** A built-in pop-up: "auto" leaves the mouse ones to ShangHover when it's active (extension.ts). */
export type PopupMode = "auto" | "on" | "off";

export interface Settings {
  /** Interface language; auto follows the browser's (resolveLocale in i18n.ts). */
  locale: Locale | "auto";
  pinyin: PinyinMode;
  /** The word tooltip, with pinyin and a short gloss. */
  tooltips: PopupMode;
  /** The bar that appears over selected text to look it up. */
  selectionBar: PopupMode;
  /** The suggestion to install ShangHover was closed. */
  extensionHintDismissed: boolean;
  /** Sections that load automatically when an entry of that kind opens. */
  autoSections: Partial<Record<Kind, string[]>>;
}

const KEY = "zh.settings";
// The tooltip defaults to auto because ShangHover's hover popup does the same job, while the
// selection bar defaults to always because ShangHover does nothing with selected text. Its
// popup can still show up over the bar when the mouse rests on the selection, which is why
// the bar offers auto too. The settings dialog doesn't explain the difference: nobody needs
// to know the defaults to use it.
const DEFAULTS: Settings = { locale: "auto", pinyin: "hover", tooltips: "auto", selectionBar: "on", extensionHintDismissed: false, autoSections: {} };

let settings: Settings = load();
const listeners = new Set<() => void>();

function load(): Settings {
  try {
    const { popups, ...stored } = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    // Both pop-ups used to share one setting. ShangHover does nothing with selected text, so
    // the bar is worth keeping alongside it and only "off" carries over to it.
    const migrated: Partial<Settings> = popups ? { tooltips: popups, selectionBar: popups === "off" ? "off" : "on" } : {};
    return { ...DEFAULTS, ...migrated, ...stored };
  } catch {
    return DEFAULTS;
  }
}

export function updateSettings(patch: Partial<Settings>) {
  settings = { ...settings, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((l) => l());
}

export function toggleAutoSection(kind: Kind, section: string) {
  const list = settings.autoSections[kind] ?? [];
  const next = list.includes(section) ? list.filter((s) => s !== section) : [...list, section];
  updateSettings({ autoSections: { ...settings.autoSections, [kind]: next } });
}

/** The current settings, for event handlers that decide on the spot. */
export const getSettings = (): Settings => settings;

/** Calls `l` after every change; returns the function that stops it. */
export function subscribeSettings(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribeSettings, () => settings);
}
