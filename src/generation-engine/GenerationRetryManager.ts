export interface RetryConfig {
  maxRetries: number;
  scoreThreshold: number; // 0-100
}

export const DEFAULT_RETRY_CONFIG: RetryConfig = { maxRetries: 3, scoreThreshold: 70 };

export type RetryVerdict = "accept" | "retry" | "give_up";

/**
 * Decides retry/accept/give-up for one generation attempt. Critically: a `not_configured`
 * failure (the only failure mode possible today, since no real provider exists) is non-
 * transient — retrying it can never succeed, so this gives up immediately with a clear reason
 * rather than burning retry budget pretending the next attempt might work. A real transient
 * failure (once a real provider exists) still gets real retries up to `maxRetries`.
 */
export function decideRetry(attempt: number, score: number, resultStatus: "ok" | "not_configured" | "error", config: RetryConfig = DEFAULT_RETRY_CONFIG): RetryVerdict {
  if (resultStatus === "not_configured") return "give_up";
  if (resultStatus === "ok" && score >= config.scoreThreshold) return "accept";
  if (attempt >= config.maxRetries) return "give_up";
  return "retry";
}
