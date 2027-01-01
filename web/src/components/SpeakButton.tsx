import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError, problemFrom } from "../api.ts";
import { errorMessage } from "../i18n.ts";
import { cx, Dot } from "./ui.tsx";

// Plays server-generated pronunciation audio (/api/tts). One clip at a time: starting a new
// one stops whatever is playing.

let current: { audio: HTMLAudioElement; stop: () => void } | null = null;

type State = "idle" | "loading" | "playing" | "error";

export function SpeakButton({ text, className = "" }: { text: string; className?: string }) {
  const { t } = useTranslation();
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState<ApiError>();

  // Stop playback if the entry changes or the button unmounts mid-clip.
  useEffect(() => () => current?.stop(), [text]);

  const play = async () => {
    if (state === "playing" || state === "loading") return current?.stop();
    current?.stop();
    // Bump `v` when the server's audio changes: responses are cached as immutable per URL.
    const audio = new Audio(`/api/tts?text=${encodeURIComponent(text)}&v=3`);
    const stop = () => {
      audio.pause();
      if (current?.audio === audio) current = null;
      setState("idle");
    };
    current = { audio, stop };
    audio.onplaying = () => setState("playing");
    audio.onended = stop;
    audio.onerror = async () => {
      if (current?.audio === audio) current = null;
      // The <audio> element hides the server's answer; fetch it to say what went wrong.
      const res = await fetch(audio.src).catch(() => null);
      setError(res ? (res.ok ? new ApiError("audio_failed") : await problemFrom(res)) : new ApiError("network"));
      setState("error");
    };
    setState("loading");
    audio.play().catch(() => {
      /* failures are reported through onerror */
    });
  };

  const title =
    state === "error" ? errorMessage(error) : state === "playing" ? t("speak.stop") : state === "loading" ? t("speak.loading") : t("speak.play");
  return (
    <button
      className={cx(
        "inline-grid size-8 flex-none place-items-center rounded-full border p-0 align-middle transition-colors",
        state === "playing"
          ? "border-accent bg-accent text-paper"
          : cx("border-line bg-paper hover:border-accent hover:bg-accent-soft", state === "error" ? "text-muted" : "text-accent"),
        className,
      )}
      onClick={play}
      title={title}
      aria-label={title}
    >
      {state === "loading" ? (
        <Dot small />
      ) : (
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
          {state === "error" ? (
            <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
          ) : (
            <path
              d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
              className={state === "playing" ? "animate-speak" : ""}
            />
          )}
        </svg>
      )}
    </button>
  );
}
