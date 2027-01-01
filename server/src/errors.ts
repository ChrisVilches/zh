// API errors as RFC 9457 problem details: a stable `code` the client translates, the
// `params` its message needs, and an optional English `detail` for logs and debugging.
// The web imports these types, so this file must not import anything.

type None = Record<string, never>;

/** Every error code and the params its message needs. Codes are a contract: never rename one. */
export interface ErrorParams {
  bad_request: None;
  not_found: None;
  empty_query: None;
  query_too_long: { max: number };
  text_too_long: { max: number };
  tts_unavailable: None;
  tts_failed: None;
  llm_invalid_output: None;
  llm_unreachable: None;
  llm_rate_limited: None;
  llm_auth: None;
  llm_failed: None;
  server_error: None;
}

export type ErrorCode = keyof ErrorParams;

/** The body of every error response, sent as application/problem+json. */
export interface Problem<C extends ErrorCode = ErrorCode> {
  status: number;
  code: C;
  params?: ErrorParams[C];
  detail?: string;
}

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  not_found: 404,
  empty_query: 400,
  query_too_long: 400,
  text_too_long: 400,
  tts_unavailable: 503,
  tts_failed: 502,
  llm_invalid_output: 502,
  llm_unreachable: 503,
  llm_rate_limited: 503,
  llm_auth: 502,
  llm_failed: 502,
  server_error: 500,
};

type Options<C extends ErrorCode> = { detail?: string; status?: number } & ({} extends ErrorParams[C]
  ? { params?: ErrorParams[C] }
  : { params: ErrorParams[C] });

/** An error with a code; the status defaults to the code's. Params are required when the code has any. */
export class AppError<C extends ErrorCode = ErrorCode> extends Error {
  readonly problem: Problem<C>;

  constructor(code: C, ...[options]: {} extends ErrorParams[C] ? [options?: Options<C>] : [options: Options<C>]) {
    super(options?.detail ?? code);
    const { status = STATUS[code], params, detail } = options ?? {};
    this.problem = { status, code, ...(params && { params }), ...(detail && { detail }) } as Problem<C>;
  }
}

/** The problem to answer with for anything a route threw. */
export function toProblem(err: unknown): Problem {
  if (err instanceof AppError) return err.problem;
  // Express's own errors (malformed JSON, oversized body...) carry a 4xx status.
  const status = (err as { status?: unknown } | null)?.status;
  if (typeof status === "number" && status >= 400 && status < 500) {
    return { status, code: "bad_request", detail: err instanceof Error ? err.message : undefined };
  }
  return { status: 500, code: "server_error", ...(err instanceof Error && { detail: err.message }) };
}
