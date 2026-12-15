import { useSyncExternalStore } from "react";
import type { Kind } from "./types.ts";

export type PinyinMode = "hover" | "always" | "off";
/** Word tooltips and the selection bar: "auto" leaves the mouse ones to ShangHover when it's active (extension.ts). */
export type PopupMode = "auto" | "on" | "off";

export interface Settings {
  pinyin: PinyinMode;
  popups: PopupMode;
  /** The suggestion to install ShangHover was closed. */
  extensionHintDismissed: boolean;
  /** Sections that load automatically when an entry of that kind opens. */
  autoSections: Partial<Record<Kind, string[]>>;
}

const KEY = "zh.settings";
const DEFAULTS: Settings = { pinyin: "hover", popups: "auto", extensionHintDismissed: false, autoSections: {} };

let settings: Settings = load();
const listeners = new Set<() => void>();

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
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

export function useSettings(): Settings {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => settings,
  );
}
