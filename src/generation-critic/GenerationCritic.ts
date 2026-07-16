import type { GenerationRequest, GenerationResult } from "../generation-engine/types";
import { scoreGenerationRequest, type GenerationScore } from "../generation-engine/GenerationScorer";
import { decideRetry, type RetryConfig, type RetryVerdict, DEFAULT_RETRY_CONFIG } from "../generation-engine/GenerationRetryManager";
import type { CharacterProfile } from "../character-engine/types";
import type { EnvironmentProfile } from "../environment-engine/types";

export interface CriticReview {
  verdict: RetryVerdict;
  score: GenerationScore;
  notes: string[];
}

/**
 * The "AI Quality Critic," scoped honestly: without a real generated image (no provider is
 * wired — `result.status` is always `"not_configured"` today), there is nothing to run visual
 * quality/hands/faces/artifact detection against. This reviews what's real: the request's own
 * completeness/consistency (`GenerationScorer`), plus — when the caller passes real evidence
 * that a reused file genuinely exists on disk (`reusedFileExists`) — that presence check as a
 * minimal real quality signal for `reuse_uploaded`/`reuse_generated` shots. Never fabricates a
 * pixel-quality score for an asset that was never generated.
 */
export function reviewGeneration(
  request: GenerationRequest,
  result: GenerationResult,
  characters: CharacterProfile[],
  environment: EnvironmentProfile | null,
  attempt: number,
  reusedFileExists: boolean | null,
  retryConfig: RetryConfig = DEFAULT_RETRY_CONFIG
): CriticReview {
  const score = scoreGenerationRequest(request, characters, environment);
  const notes = [...score.breakdown];

  if (reusedFileExists === false) {
    notes.push("Reused asset reference points to a file that no longer exists on disk.");
    return { verdict: "give_up", score: { ...score, overall: 0 }, notes };
  }
  if (reusedFileExists === true) {
    notes.push("Reused asset file exists on disk — visual quality (composition/hands/faces) not re-scored, only presence verified.");
  }

  const verdict = decideRetry(attempt, score.overall, result.status, retryConfig);
  if (verdict === "give_up" && result.status === "not_configured") {
    notes.push(`No real provider configured for this request's modality — see AdapterRegistry.ts. Reason: ${result.reason ?? "not_configured"}.`);
  }

  return { verdict, score, notes };
}
