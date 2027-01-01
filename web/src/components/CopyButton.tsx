import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "./ui.tsx";

// Copies text to the clipboard; styled to sit next to SpeakButton. Shows a check briefly after
// copying (or a cross if the clipboard is unavailable).

type State = "idle" | "copied" | "error";

export function CopyButton({ text, className = "" }: { text: string; className?: string }) {
  const { t } = useTranslation();
  const [state, setState] = useState<State>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 1500);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setState("copied"),
      () => setState("error"),
    );

  const title = state === "copied" ? t("copy.copied") : state === "error" ? t("copy.failed") : t("copy.copy");
  return (
    <button
      className={cx(
        "inline-grid size-8 flex-none place-items-center rounded-full border border-line bg-paper p-0 align-middle transition-colors hover:border-accent hover:bg-accent-soft",
        state === "error" ? "text-muted" : "text-accent",
        className,
      )}
      onClick={copy}
      title={title}
      aria-label={title}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {state === "copied" ? (
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        ) : state === "error" ? (
          <path d="M7 7l10 10M17 7L7 17" />
        ) : (
          <>
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5 15V6a2 2 0 0 1 2-2h8" />
          </>
        )}
      </svg>
    </button>
  );
}
