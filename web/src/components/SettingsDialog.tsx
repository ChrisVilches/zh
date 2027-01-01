import { Fragment, useId, useRef, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { updateSettings, useSettings, type PinyinMode, type PopupMode, type Settings } from "../settings.ts";
import { canUseExtension, EXTENSION_LINKS, useExtension } from "../extension.ts";
import { LOCALES, resolveLocale, type Locale } from "../i18n.ts";
import { cx, Toggle } from "./ui.tsx";

export const link = "text-accent underline-offset-2 hover:underline";

/** Every place to get ShangHover, separated by dots. */
export function ExtensionLinks() {
  return EXTENSION_LINKS.map(({ label, href }, i) => (
    <Fragment key={href}>
      {i > 0 && " · "}
      <a className={link} href={href} target="_blank" rel="noreferrer">{label}</a>
    </Fragment>
  ));
}

/**
 * Gear button in the top bar and the settings dialog it opens. A native modal <dialog>
 * already traps the page behind it (inert), closes on Escape, draws a ::backdrop and gives
 * focus back to the button on close; pressing the backdrop is the only part added here.
 */
export function SettingsButton() {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  // Close only when the press both starts and ends on the backdrop, so dragging a text
  // selection out of the panel doesn't dismiss it.
  const downOnBackdrop = useRef(false);
  const titleId = useId();
  return (
    <>
      <button
        className="grid size-10 flex-none place-items-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink"
        title={t("settings.title")}
        aria-label={t("settings.title")}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        // Fades in and out together with its backdrop. Fading out needs `overlay` (Chromium
        // only) to keep it in the top layer meanwhile; other browsers just close at once.
        className={cx(
          "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border border-line bg-paper p-0 text-ink shadow-xl",
          "scale-95 opacity-0 transition-[opacity,scale,overlay,display] transition-discrete duration-150 open:scale-100 open:opacity-100 starting:open:scale-95 starting:open:opacity-0",
          "backdrop:bg-black/40 backdrop:opacity-0 backdrop:backdrop-blur-xs backdrop:transition-[opacity,overlay,display] backdrop:transition-discrete backdrop:duration-150 open:backdrop:opacity-100 starting:open:backdrop:opacity-0",
        )}
        onPointerDown={(e) => (downOnBackdrop.current = e.target === e.currentTarget)}
        onClick={(e) => downOnBackdrop.current && e.target === e.currentTarget && e.currentTarget.close()}
      >
        {/* The panel fills the dialog box, so a press on the dialog element itself is on the backdrop. */}
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <header className="flex items-center justify-between gap-3 border-b border-line py-3 pr-3 pl-5">
            <h2 id={titleId} className="text-lg font-semibold">{t("settings.title")}</h2>
            <form method="dialog">
              <button
                className="grid size-9 place-items-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink"
                title={t("common.close")}
                aria-label={t("common.close")}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
                </svg>
              </button>
            </form>
          </header>
          <div className="overflow-y-auto px-5 pt-2 pb-5">
            <LanguageSetting />
            <PinyinSetting />
            <TooltipSetting />
            <SelectionBarSetting />
            <ShangHoverInfo />
          </div>
        </div>
      </dialog>
    </>
  );
}

function Setting({ title, control, children }: { title: string; control?: (labelledBy: string) => ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section className="border-line py-4 [&+&]:border-t">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 id={id} className="font-medium">{title}</h3>
        {control?.(id)}
      </div>
      <div className="space-y-2 text-sm text-muted">{children}</div>
    </section>
  );
}

/**
 * Each language is offered under its own name, so someone who landed in the wrong one can
 * still find theirs. Auto says which one it picks, since the browser decides.
 */
function LanguageSetting() {
  const { t } = useTranslation();
  const { locale } = useSettings();
  const languages = (Object.entries(LOCALES) as [Locale, string][]).map(
    ([l, name]): [Locale, ReactNode] => [l, <span lang={l}>{name}</span>],
  );
  return (
    <Setting
      title={t("settings.language.title")}
      control={(id) => (
        <Toggle<Settings["locale"]>
          labelledBy={id}
          options={[["auto", t("settings.language.auto")], ...languages]}
          value={locale}
          onChange={(locale) => updateSettings({ locale })}
        />
      )}
    >
      {locale === "auto" && <p>{t("settings.language.autoNote", { language: LOCALES[resolveLocale("auto")] })}</p>}
      <p>{t("settings.language.note")}</p>
    </Setting>
  );
}

function PinyinSetting() {
  const { t } = useTranslation();
  const { pinyin } = useSettings();
  return (
    <Setting
      title={t("settings.pinyin.title")}
      control={(id) => (
        <Toggle<PinyinMode>
          labelledBy={id}
          options={[["hover", t("settings.pinyin.hover")], ["always", t("settings.pinyin.always")], ["off", t("settings.pinyin.off")]]}
          value={pinyin}
          onChange={(pinyin) => updateSettings({ pinyin })}
        />
      )}
    >
      <p>{t(`settings.pinyin.explain.${pinyin}`)}</p>
      <p>{t("settings.pinyin.touch")}</p>
    </Setting>
  );
}

/**
 * Control for one of zh's pop-ups. Its choices are only explained in ShangHoverInfo, off
 * included even though it has nothing to do with ShangHover: the labels speak for
 * themselves, and that section's status line says what auto means without the extension.
 * Explaining them again under each pop-up would repeat the same list twice.
 */
function popupToggle(t: TFunction, value: PopupMode, onChange: (v: PopupMode) => void) {
  return (id: string) => (
    <Toggle<PopupMode>
      labelledBy={id}
      options={[["auto", t("settings.popup.auto")], ["on", t("settings.popup.on")], ["off", t("settings.popup.off")]]}
      value={value}
      onChange={onChange}
    />
  );
}

function TooltipSetting() {
  const { t } = useTranslation();
  const { tooltips } = useSettings();
  return (
    <Setting title={t("settings.tooltip.title")} control={popupToggle(t, tooltips, (tooltips) => updateSettings({ tooltips }))}>
      <p>{t("settings.tooltip.what")}</p>
      <p>{t("settings.tooltip.mouse")}</p>
      <p>{t("settings.tooltip.touch")}</p>
    </Setting>
  );
}

function SelectionBarSetting() {
  const { t } = useTranslation();
  const { selectionBar } = useSettings();
  return (
    <Setting title={t("settings.selectionBar.title")} control={popupToggle(t, selectionBar, (selectionBar) => updateSettings({ selectionBar }))}>
      <p>{t("settings.selectionBar.what")}</p>
      <p>{t("settings.selectionBar.where")}</p>
    </Setting>
  );
}

/** How the pop-up settings deal with ShangHover, and whether it's here. */
function ShangHoverInfo() {
  const { t } = useTranslation();
  const extension = useExtension();
  const b = <span className="text-ink" />;
  return (
    <Setting title={t("settings.shanghover.title")}>
      <p>{t("settings.shanghover.intro")}</p>
      <ul className="list-disc space-y-1 pl-5">
        <li><Trans i18nKey="settings.shanghover.auto" components={{ b }} /></li>
        <li><Trans i18nKey="settings.shanghover.always" components={{ b }} /></li>
        <li><Trans i18nKey="settings.shanghover.off" components={{ b }} /></li>
      </ul>
      <p className="text-ink">
        {t(`settings.shanghover.${extension}`)}
        {extension === "missing" && canUseExtension && (
          <> <Trans i18nKey="settings.shanghover.getIt" components={{ links: <ExtensionLinks /> }} /></>
        )}
      </p>
    </Setting>
  );
}
