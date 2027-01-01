// How thrown errors become API problems (errors.ts, llm.ts). Run with `npm test -w server`.
import assert from "node:assert/strict";
import { test } from "node:test";
import OpenAI from "openai";
import { AppError, toProblem } from "./errors.ts";
import { llmError } from "./llm.ts";

test("an AppError keeps its code, params, detail and default status", () => {
  assert.deepEqual(toProblem(new AppError("query_too_long", { params: { max: 2000 } })), {
    status: 400,
    code: "query_too_long",
    params: { max: 2000 },
  });
  assert.deepEqual(toProblem(new AppError("llm_unreachable", { status: 504, detail: "timed out" })), {
    status: 504,
    code: "llm_unreachable",
    detail: "timed out",
  });
});

test("Express's 4xx errors become bad_request with their status", () => {
  const err = Object.assign(new Error("Unexpected token } in JSON"), { status: 400, type: "entity.parse.failed" });
  assert.deepEqual(toProblem(err), { status: 400, code: "bad_request", detail: "Unexpected token } in JSON" });
});

test("anything else is a server_error", () => {
  assert.deepEqual(toProblem(new Error("boom")), { status: 500, code: "server_error", detail: "boom" });
  assert.deepEqual(toProblem("boom"), { status: 500, code: "server_error" });
});

test("provider errors map to llm codes", () => {
  const answer = (err: unknown) => {
    const { code, status } = toProblem(llmError(err));
    return `${status} ${code}`;
  };
  const api = (status: number) => OpenAI.APIError.generate(status, undefined, "nope", new Headers());
  assert.equal(answer(api(429)), "503 llm_rate_limited");
  assert.equal(answer(api(401)), "502 llm_auth");
  assert.equal(answer(api(403)), "502 llm_auth");
  assert.equal(answer(api(500)), "502 llm_failed");
  assert.equal(answer(new OpenAI.APIConnectionTimeoutError()), "504 llm_unreachable");
  assert.equal(answer(new OpenAI.APIConnectionError({ message: "refused" })), "503 llm_unreachable");
});
