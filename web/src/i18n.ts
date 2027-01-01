import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { getSettings, subscribeSettings } from "./settings.ts";
import { ApiError } from "./api.ts";
import en from "./locales/en.json";
import zhCN from "./locales/zh-CN.json";

// Only the interface is translated: prompts and entries stay as they are. Errors are
// translated from their codes (errorMessage below).
// The texts live in locales/*.json; i18next.d.ts types t() against en.json, so a wrong key
// fails the typecheck, and `satisfies` below fails it when a locale lacks one of en's keys.

/** Each language named in itself, so it can be found whatever the current one is. */
export const LOCALES = { en: "English", "zh-CN": "简体中文" } as const;
export type Locale = keyof typeof LOCALES;

const resources = {
  en: { translation: en },
  "zh-CN": { translation: zhCN satisfies typeof en },
} satisfies Record<Locale, unknown>;

/** The saved choice, or for "auto" the first of the browser's languages we have, else English. */
export function resolveLocale(setting: Locale | "auto"): Locale {
  // A saved locale that no longer exists counts as auto.
  if (setting in LOCALES) return setting as Locale;
  for (const tag of navigator.languages) {
    const lang = tag.split("-")[0].toLowerCase();
    const match = (Object.keys(LOCALES) as Locale[]).find((l) => l.split("-")[0] === lang);
    if (match) return match;
  }
  return "en";
}

const current = () => resolveLocale(getSettings().locale);

// The lang attribute picks the glyph variants (Simplified vs Japanese forms) and the fonts.
i18n.on("languageChanged", (lng) => (document.documentElement.lang = lng));

i18n.use(initReactI18next).init({
  resources,
  lng: current(),
  fallbackLng: "en",
  interpolation: { escapeValue: false }, // React escapes already
});

const sync = () => {
  if (i18n.language !== current()) i18n.changeLanguage(current());
};
subscribeSettings(sync);
// "auto" follows the browser when its language preferences change.
window.addEventListener("languagechange", sync);

const asApiError = (err: unknown) => (err instanceof ApiError ? err : new ApiError("unknown", undefined, String(err)));

/**
 * The message for a caught error, from its code under "errors" in locales/*.json. Keep the
 * error itself in state and call this while rendering, so it follows a language change.
 * Every ApiErrorCode must have a message there (the typecheck enforces it); a code from a
 * newer server that this build doesn't know yet reads as unknown.
 */
export function errorMessage(err: unknown): string {
  const { code, params } = asApiError(err);
  return i18n.exists(`errors.${code}`) ? i18n.t(`errors.${code}`, { ...params }) : i18n.t("errors.unknown");
}

/** The error's technical detail (English), for a tooltip. */
export const errorDetail = (err: unknown): string | undefined => asApiError(err).detail;

export default i18n;
