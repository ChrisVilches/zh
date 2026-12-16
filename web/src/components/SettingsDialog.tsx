import { useId, useRef, type ReactNode } from "react";
import { updateSettings, useSettings, type PinyinMode, type PopupMode } from "../settings.ts";
import { canUseExtension, EXTENSION_URL, useExtension } from "../extension.ts";
import { cx, Toggle } from "./ui.tsx";

export const link = "text-accent underline-offset-2 hover:underline";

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
  const { pinyin, tooltips } = useSettings();
  const explanation: Record<PinyinMode, string> = {
    hover:
      tooltips === "off"
        ? "Pinyin would show in the word tooltip when you hover a word, but the word tooltip is off below."
        : "Pinyin shows in the word tooltip when you hover a word with the mouse.",
    always: "Pinyin is written above every character.",
    off: "No pinyin over running text, not even when hovering.",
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
      <p>Headwords and analysed sentences always show their pinyin, whatever this is set to.</p>
    </Setting>
  );
}

/** Toggle shared by the two pop-up settings. */
function popupToggle(value: PopupMode, onChange: (v: PopupMode) => void) {
  return (id: string) => (
    <Toggle<PopupMode> labelledBy={id} options={[["auto", "auto"], ["on", "always"], ["off", "off"]]} value={value} onChange={onChange} />
  );
}

const highlight = "rounded-lg bg-accent-soft px-3 py-2 text-active-fg";

function TooltipSetting() {
  const { tooltips } = useSettings();
  const active = useExtension() === "active";
  const explanation: Record<PopupMode, string> = {
    auto: active
      ? "Auto: ShangHover is active, so hovering with the mouse shows its pop-up instead. Tapping a word on a touchscreen still shows zh's tooltip."
      : "Auto: shows for now. If ShangHover becomes active, it takes over hovering with the mouse, and tapping on a touchscreen keeps showing zh's tooltip.",
    on: "Always: shows even when ShangHover is active, so both can appear over the same word.",
    off: "Off: never shows. Tapping a word opens its entry, like a click.",
  };
  return (
    <Setting title="Word tooltip" control={popupToggle(tooltips, (tooltips) => updateSettings({ tooltips }))}>
      <p>
        Shows a word's pinyin and a short gloss. With a mouse it appears when you hover a word, as long as
        Pinyin is set to on hover; on a touchscreen, when you tap a word. Clicking a word with the mouse
        always opens its entry.
      </p>
      <p className={highlight}>{explanation[tooltips]}</p>
    </Setting>
  );
}

function SelectionBarSetting() {
  const { selectionBar } = useSettings();
  const active = useExtension() === "active";
  const explanation: Record<PopupMode, string> = {
    auto: active
      ? "Auto: ShangHover is active, so the bar is hidden when you select with the mouse. Selecting on a touchscreen still shows it."
      : "Auto: shows for now. If ShangHover becomes active, the bar is hidden when you select with the mouse, and stays for touch.",
    on: "Always: shows whenever you select text, with or without ShangHover. The two rarely get in each other's way, since the extension reacts to hovering, not to selecting.",
    off: "Off: never shows.",
  };
  return (
    <Setting title="Selection bar" control={popupToggle(selectionBar, (selectionBar) => updateSettings({ selectionBar }))}>
      <p>
        Appears when you select text, with buttons to look the selection up as a word or a sentence,
        translate it from English, or ask about it.
      </p>
      <p className={highlight}>{explanation[selectionBar]}</p>
    </Setting>
  );
}

function ShangHoverInfo() {
  const extension = useExtension();
  const status: Record<typeof extension, ReactNode> = {
    checking: "Looking for ShangHover on this page…",
    active: "ShangHover is active on this page.",
    inactive: "ShangHover is installed but switched off on this page, so pop-ups set to auto show as usual.",
    missing: canUseExtension ? (
      <>
        ShangHover isn't installed.{" "}
        <a className={link} href={EXTENSION_URL} target="_blank" rel="noreferrer">Get the extension</a>
      </>
    ) : (
      "ShangHover isn't available on this device, so pop-ups set to auto always show."
    ),
  };
  return (
    <Setting title="ShangHover">
      <p>
        ShangHover is a browser extension that shows full dictionary entries when you hover Chinese with
        the mouse, on zh and on any other site. Its pop-ups have much more than zh's tooltip, which only
        has room for pinyin and a gloss.
      </p>
      <p>
        The pop-ups above set to auto make way for it: while ShangHover is active, they stop showing for
        the mouse. Touch isn't affected, because the extension only reacts to a mouse. Switch ShangHover
        off for this site and they come back on their own.
      </p>
      <p className="text-ink">{status[extension]}</p>
    </Setting>
  );
}
