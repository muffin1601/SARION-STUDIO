/** Mirrors `CopilotErrorKind` from `src/copilot/types.ts` — kept as a plain string union here
 * so this file has no dependency on the engine package, just like the API responses that
 * carry it as a plain JSON field. */
export type ApiErrorKind = "rate_limit" | "quota" | "timeout" | "network" | "invalid_response" | "missing_key";

export class ApiError extends Error {
  kind?: ApiErrorKind;
  constructor(message: string, kind?: ApiErrorKind) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
  }
}

const FRIENDLY_MESSAGE: Record<ApiErrorKind, string> = {
  rate_limit: "The AI is handling a lot of requests right now — wait a few seconds and try again.",
  quota: "This project has hit its AI usage limit for now — try again later, or check the API key's plan in Settings.",
  timeout: "That took too long to respond. Try again — it usually goes through the second time.",
  network: "Couldn't reach the AI service — check your connection and try again.",
  invalid_response: "The AI gave back something unexpected. Try rephrasing your request.",
  missing_key: "No AI key is configured yet — add one in Settings to use this feature.",
};

/** Turns a caught error into one short, human sentence for a toast — never the raw provider
 * error text (verified live: an unhandled Gemini 429 dumps a multi-hundred-character nested
 * JSON blob with quotaMetric/status codes straight into the UI). The original error is still
 * logged server-side in full; this is purely what the creator sees. */
export function friendlyErrorMessage(err: unknown, fallback = "Something went wrong. Try again."): string {
  if (err instanceof ApiError && err.kind) return FRIENDLY_MESSAGE[err.kind];
  return fallback;
}
