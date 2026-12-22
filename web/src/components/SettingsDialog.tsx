import { Fragment, useId, useRef, type ReactNode } from "react";
import { updateSettings, useSettings, type PinyinMode, type PopupMode } from "../settings.ts";
import { canUseExtension, EXTENSION_LINKS, useExtension, type ExtensionState } from "../extension.ts";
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
  const dialog = useRef<HTMLDialogElement>(null);
  // Close only when the press both starts and ends on the backdrop, so dragging a text
  // selection out of the panel doesn't dismiss it.
  const downOnBackdrop = useRef(false);
  const titleId = useId();
  return (
    <>
      <button
        className="grid size-10 flex-none place-items-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink"
        title="Settings"
        aria-label="Settings"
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
            <h2 id={titleId} className="text-lg font-semibold">Settings</h2>
            <form method="dialog">
              <button
                className="grid size-9 place-items-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink"
                title="Close"
                aria-label="Close"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
                </svg>
              </button>
            </form>
          </header>
          <div className="overflow-y-auto px-5 pt-2 pb-5">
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

function PinyinSetting() {
  const { pinyin } = useSettings();
  const explanation: Record<PinyinMode, string> = {
    hover: "With the mouse, hovering a word shows the word tooltip with its pinyin, whenever the word tooltip below shows for the mouse.",
    always: "Pinyin is written above every character. Hovering a word with the mouse shows nothing.",
    off: "No pinyin over running text, and hovering a word with the mouse shows nothing.",
  };
  return (
    <Setting
      title="Pinyin"
      control={(id) => (
        <Toggle<PinyinMode>
          labelledBy={id}
          options={[["hover", "on hover"], ["always", "always"], ["off", "off"]]}
          value={pinyin}
          onChange={(pinyin) => updateSettings({ pinyin })}
        />
      )}
    >
      <p>{explanation[pinyin]}</p>
      <p>
        Whatever this is set to, tapping a word on a touchscreen still shows its pinyin in the word tooltip,
        and headwords and analysed sentences always show theirs.
      </p>
    </Setting>
  );
}

/**
 * Control for one of zh's pop-ups. Its choices are only explained in ShangHoverInfo, off
 * included even though it has nothing to do with ShangHover: the labels speak for
 * themselves, and that section's status line says what auto means without the extension.
 * Explaining them again under each pop-up would repeat the same list twice.
 */
function popupToggle(value: PopupMode, onChange: (v: PopupMode) => void) {
  return (id: string) => (
    <Toggle<PopupMode> labelledBy={id} options={[["auto", "auto"], ["on", "always"], ["off", "off"]]} value={value} onChange={onChange} />
  );
}

function TooltipSetting() {
  const { tooltips } = useSettings();
  return (
    <Setting title="Word tooltip" control={popupToggle(tooltips, (tooltips) => updateSettings({ tooltips }))}>
      <p>A word's pinyin and a short gloss.</p>
      <p>
        With the mouse, it shows next to a word while you hover it (if Pinyin is set to on hover), and
        clicking the word opens its entry.
      </p>
      <p>
        On a touchscreen, tapping a word shows it as a sheet at the bottom of the screen, with a Look up
        button to open the entry. With the tooltip off, tapping a word opens its entry straight away.
      </p>
    </Setting>
  );
}

function SelectionBarSetting() {
  const { selectionBar } = useSettings();
  return (
    <Setting title="Selection bar" control={popupToggle(selectionBar, (selectionBar) => updateSettings({ selectionBar }))}>
      <p>Appears when you select text, with buttons to look it up as a word or a sentence, translate it from English, or ask about it.</p>
      <p>
        With the mouse it floats over the selection. On a touchscreen it sits at the top of the screen,
        out of the way of the browser's own selection menu.
      </p>
    </Setting>
  );
}

const extensionStatus: Record<ExtensionState, string> = {
  checking: "Checking whether ShangHover is installed in this browser…",
  active: "ShangHover is active on this page.",
  inactive: "ShangHover is switched off on this page, so auto works like always for now.",
  missing: "ShangHover isn't installed in this browser, so auto works like always.",
};

/** How the pop-up settings deal with ShangHover, and whether it's here. */
function ShangHoverInfo() {
  const extension = useExtension();
  return (
    <Setting title="Using ShangHover">
      <p>
        If you also use ShangHover, its pop-ups can show up on top of zh's tooltip and selection bar when
        you use the mouse. The auto, always and off choices above decide what happens then:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <span className="text-ink">Auto</span> hides zh's pop-up for the mouse while ShangHover is active
          here. On a touchscreen it still shows, since ShangHover only reacts to a mouse.
        </li>
        <li>
          <span className="text-ink">Always</span> shows zh's pop-up anyway, next to ShangHover's.
        </li>
        <li>
          <span className="text-ink">Off</span> never shows zh's pop-up.
        </li>
      </ul>
      <p className="text-ink">
        {extensionStatus[extension]}
        {extension === "missing" && canUseExtension && <> Get it from <ExtensionLinks />.</>}
      </p>
    </Setting>
  );
}
