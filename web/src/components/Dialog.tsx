import { useId, useRef, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "./ui.tsx";

/**
 * A native modal <dialog> with a title and a close button. It already traps the page behind
 * it (inert), closes on Escape, draws a ::backdrop and gives focus back to the button that
 * opened it; pressing the backdrop is the only part added here. Open it with
 * `ref.current.showModal()`.
 *
 * The page behind is inert, so the word tooltip (<T>) can't show inside: write Chinese in a
 * dialog as plain text.
 */
export function Dialog({ ref, title, onClose, children }: { ref: Ref<HTMLDialogElement>; title: ReactNode; onClose?: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  // Close only when the press both starts and ends on the backdrop, so dragging a text
  // selection out of the panel doesn't dismiss it.
  const downOnBackdrop = useRef(false);
  const titleId = useId();
  return (
    <dialog
      ref={ref}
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
      onClose={onClose}
    >
      {/* The panel fills the dialog box, so a press on the dialog element itself is on the backdrop. */}
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line py-3 pr-3 pl-5">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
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
        <div data-dialog-body className="overflow-y-auto px-5 pt-2 pb-5">{children}</div>
      </div>
    </dialog>
  );
}
