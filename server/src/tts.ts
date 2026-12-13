import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { SonioxNodeClient } from "@soniox/node";

// Text-to-speech via Soniox (REST, tts-rt-v2). Generated audio is cached on disk, keyed by
// everything that affects the output, so each word/sentence is synthesized (and billed) once.

const MODEL = "tts-rt-v2";
// Soniox voices can speak any language; these four are the Chinese-named ones: Meilin (f),
// Wei (m), Haoran (m), Zihan (m).
const VOICE = process.env.ZH_TTS_VOICE ?? "Meilin";
const SPEED = Number(process.env.ZH_TTS_SPEED ?? 1); // 0.7-1.3

const here = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.join(here, "..", "data", "tts");
fs.mkdirSync(CACHE_DIR, { recursive: true });

const client = process.env.SONIOX_API_KEY ? new SonioxNodeClient() : null;
const inflight = new Map<string, Promise<Buffer>>();

export class TtsUnavailableError extends Error {}

export function ttsEnabled(): boolean {
  return client !== null;
}

/** MP3 audio for Mandarin `text` (simplified characters; Soniox doesn't support traditional). */
export async function speech(text: string): Promise<Buffer> {
  if (!client) throw new TtsUnavailableError("Text-to-speech is not configured (set SONIOX_API_KEY).");
  const key = createHash("sha1").update(JSON.stringify([MODEL, VOICE, SPEED, text])).digest("hex");
  const file = path.join(CACHE_DIR, `${key}.mp3`);
  if (fs.existsSync(file)) return fs.promises.readFile(file);

  const pending = inflight.get(key);
  if (pending) return pending;
  const p = client.tts
    .generate({ text, model: MODEL, voice: VOICE, language: "zh", audio_format: "mp3", speed: SPEED })
    .then(async (audio) => {
      const buf = Buffer.from(audio);
      await fs.promises.writeFile(file, buf);
      return buf;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
