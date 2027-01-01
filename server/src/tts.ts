import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { SonioxNodeClient } from "@soniox/node";
import { toSimplified } from "./cedict.ts";
import { AppError } from "./errors.ts";

// Text-to-speech via Soniox (REST, tts-rt-v2). Generated audio is cached on disk, keyed by
// everything that affects the output, so each word/sentence is synthesized (and billed) once.

const MODEL = "tts-rt-v2";
// Defaults aim for a teacher's delivery: clear, neutral, a bit slow.
// Soniox voices can speak any language; the Chinese-named ones are Haoran (m, "textbook
// enunciation and a placid, even keel"), Zihan (m, soft-spoken), Wei (m, plain, contemporary)
// and Meilin (f, animated and quick).
const VOICE = process.env.ZH_TTS_VOICE ?? "Haoran";
// 0.7-1.3. Soniox warns large changes flatten the rhythm; 0.85 is ~20% slower than Meilin at 1.0.
const SPEED = Number(process.env.ZH_TTS_SPEED ?? 0.85);
// Soniox has no emotion parameter; delivery is steered with inline English audio tags such as
// [calm], [warm] or [serious]. Empty string disables it. (Verified via STT that [calm] isn't spoken.)
const STYLE = process.env.ZH_TTS_STYLE ?? "calm";

const here = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.join(here, "..", "data", "tts");
fs.mkdirSync(CACHE_DIR, { recursive: true });

const client = process.env.SONIOX_API_KEY ? new SonioxNodeClient() : null;
const inflight = new Map<string, Promise<Buffer>>();

export function ttsEnabled(): boolean {
  return client !== null;
}

/** MP3 audio for Mandarin `text`, in simplified or traditional characters. */
export async function speech(text: string): Promise<Buffer> {
  if (!client) throw new AppError("tts_unavailable", { detail: "SONIOX_API_KEY is not set." });
  // Soniox doesn't support traditional characters, and ones shared with Japanese can get a
  // Japanese reading (誰 came out as "dare").
  text = toSimplified(text);
  // Without closing punctuation the model doesn't know the utterance is over, and a lone
  // character tends to run on into invented syllables (厉 came out as 丽姐, 荔枝甄...).
  const sentence = /\p{P}$/u.test(text) ? text : `${text}。`;
  const input = STYLE ? `[${STYLE}] ${sentence}` : sentence;
  const key = createHash("sha1").update(JSON.stringify([MODEL, VOICE, SPEED, input])).digest("hex");
  const file = path.join(CACHE_DIR, `${key}.mp3`);
  if (fs.existsSync(file)) return fs.promises.readFile(file);

  const pending = inflight.get(key);
  if (pending) return pending;
  const p = client.tts
    .generate({ text: input, model: MODEL, voice: VOICE, language: "zh", audio_format: "mp3", speed: SPEED })
    .catch((err: unknown) => {
      throw new AppError("tts_failed", { detail: err instanceof Error ? err.message : String(err) });
    })
    .then(async (audio) => {
      const buf = Buffer.from(audio);
      await fs.promises.writeFile(file, buf);
      return buf;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
