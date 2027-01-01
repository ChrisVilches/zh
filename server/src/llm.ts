import OpenAI from "openai";
import { z } from "zod";
import { AppError } from "./errors.ts";

// Any OpenAI-compatible endpoint works; defaults target DeepSeek.
const BASE_URL = process.env.ZH_BASE_URL ?? "https://api.deepseek.com";
const client = new OpenAI({
  apiKey: process.env.ZH_API_KEY ?? process.env.DEEPSEEK_API_KEY,
  baseURL: BASE_URL,
});

export const MODEL = process.env.ZH_MODEL ?? "deepseek-flash";
// DeepSeek models think by default, which is several times slower for no clear gain here.
// Other providers may reject the unknown parameter, so only DeepSeek gets it.
const EXTRA_PARAMS = BASE_URL.includes("deepseek.com") ? { thinking: { type: "disabled" } } : {};
const MAX_ATTEMPTS = 3;

const SYSTEM = `You are an expert teacher of Mandarin Chinese building entries for a learner's study dictionary.
The learner is an English speaker studying Mandarin who also understands Japanese, so comparisons with
Japanese (shared kanji, same or different meanings, false friends) are helpful where relevant.

Rules:
- Use simplified characters and standard Mainland Putonghua unless asked otherwise.
- Pinyin always uses tone marks (nǐ hǎo), never tone numbers.
- Example sentences must be natural, idiomatic, and something a native speaker would actually say. Keep them short.
- Monolingual (Chinese) explanations should be simple, using common vocabulary, like a learner's dictionary.
- Be accurate. If something is uncertain (e.g. etymology), say so rather than inventing it.
- Dictionary data provided as context comes from CC-CEDICT; prefer it for readings, but correct obvious gaps.
- Always reply with a single JSON object that conforms exactly to the JSON Schema given in the request.`;

/** The AppError to report for a failed call to the provider (the SDK has already retried). */
export function llmError(err: unknown): AppError {
  const detail = err instanceof Error ? err.message : String(err);
  if (err instanceof OpenAI.APIConnectionTimeoutError) return new AppError("llm_unreachable", { status: 504, detail });
  if (err instanceof OpenAI.APIConnectionError) return new AppError("llm_unreachable", { detail });
  if (err instanceof OpenAI.APIError) {
    if (err.status === 429) return new AppError("llm_rate_limited", { detail });
    if (err.status === 401 || err.status === 403) return new AppError("llm_auth", { detail });
    return new AppError("llm_failed", { detail: `${err.status ?? "no status"}: ${detail}` });
  }
  return new AppError("llm_failed", { detail });
}

type Message = OpenAI.Chat.Completions.ChatCompletionMessageParam;

/**
 * JSON mode only guarantees syntactically valid JSON, not schema conformance, so the
 * schema goes in the prompt and the result is validated with zod. On failure the
 * validation error is fed back for a corrected attempt.
 */
export async function generate<S extends z.ZodType>(schema: S, prompt: string): Promise<z.infer<S>> {
  const jsonSchema = JSON.stringify(z.toJSONSchema(schema));
  const messages: Message[] = [
    { role: "system", content: SYSTEM },
    { role: "user", content: `${prompt}\n\nRespond with JSON matching this JSON Schema:\n${jsonSchema}` },
  ];

  let lastError = "";
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const completion = await client.chat.completions
      .create({
        model: MODEL,
        messages,
        response_format: { type: "json_object" },
        max_tokens: 8000,
        ...EXTRA_PARAMS,
      })
      .catch((err: unknown) => {
        throw llmError(err);
      });
    const choice = completion.choices[0];
    const content = choice?.message.content ?? "";
    if (choice?.finish_reason === "length") {
      lastError = "The response was cut off (max_tokens).";
      continue;
    }
    if (!content.trim()) {
      // DeepSeek's JSON mode occasionally returns empty content; just retry.
      lastError = "The model returned an empty response.";
      continue;
    }

    let json: unknown;
    try {
      json = JSON.parse(content);
    } catch {
      lastError = "The model returned invalid JSON.";
      messages.push({ role: "assistant", content }, { role: "user", content: "That was not valid JSON. Reply again with only the JSON object." });
      continue;
    }
    const parsed = schema.safeParse(json);
    if (parsed.success) return parsed.data;

    lastError = `The model's output did not match the schema: ${z.prettifyError(parsed.error)}`;
    messages.push(
      { role: "assistant", content },
      { role: "user", content: `Your JSON did not match the schema:\n${z.prettifyError(parsed.error)}\nReply again with the corrected JSON object.` },
    );
  }
  throw new AppError("llm_invalid_output", { detail: lastError });
}
