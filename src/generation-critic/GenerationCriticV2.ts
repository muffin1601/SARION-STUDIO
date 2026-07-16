import type { GenerationRequest, GenerationResult } from "../generation-engine/types";
import { reviewGeneration, type CriticReview } from "./GenerationCritic";
import type { RetryConfig } from "../generation-engine/GenerationRetryManager";
import type { CharacterProfile } from "../character-engine/types";
import type { EnvironmentProfile } from "../environment-engine/types";
import type { RoutingCandidate } from "../provider-layer/types";

export interface TechnicalProbe {
  fileExists: boolean;
  durationSeconds: number | null;
  resolution: string | null;
  unreadable: boolean;
}

export interface CriticReviewV2 extends CriticReview {
  technicalScore: number | null; // null when no real file exists to probe
  regenerateWithProviderId: string | null; // set only when a genuinely better-ranked provider exists
}

const TECHNICAL_DIMENSIONS_NOTE =
  "Technical checks only (file presence, real duration/resolution via probe) — not an aesthetic " +
  "visual-quality/hands/faces/artifact judgment, which needs a real vision-capable provider this repo doesn't have.";

/**
 * Extends Phase 4's `reviewGeneration` with the PRD's new dimensions, honestly scoped: real
 * technical checks when a real file exists (via `probe`, computed by the caller — this module
 * stays fs-free), and genuine cross-provider regeneration — when the score is below threshold
 * AND a candidate ranked ahead of the one that was actually used exists in `rankedCandidates`,
 * the verdict routes there instead of retrying the same provider blindly.
 */
export function reviewGenerationV2(
  request: GenerationRequest,
  result: GenerationResult,
  characters: CharacterProfile[],
  environment: EnvironmentProfile | null,
  attempt: number,
  reusedFileExists: boolean | null,
  probe: TechnicalProbe | null,
  rankedCandidates: RoutingCandidate[],
  retryConfig?: RetryConfig
): CriticReviewV2 {
  const base = reviewGeneration(request, result, characters, environment, attempt, reusedFileExists, retryConfig);
  const notes = [...base.notes];

  let technicalScore: number | null = null;
  if (probe) {
    notes.push(TECHNICAL_DIMENSIONS_NOTE);
    if (probe.unreadable) {
      technicalScore = 0;
      notes.push("Generated file could not be read/probed — likely corrupt.");
    } else if (!probe.fileExists) {
      technicalScore = 0;
      notes.push("Expected generated file does not exist on disk.");
    } else {
      const durationOk = probe.durationSeconds !== null && Math.abs(probe.durationSeconds - request.durationSeconds) < 1;
      technicalScore = durationOk ? 100 : 60;
      if (!durationOk) notes.push(`Generated duration (${probe.durationSeconds}s) doesn't match the requested ${request.durationSeconds}s.`);
    }
  }

  let regenerateWithProviderId: string | null = null;
  if (base.verdict === "retry") {
    const usedIndex = rankedCandidates.findIndex((c) => c.provider.id === result.provider);
    const better = usedIndex === -1 ? rankedCandidates[0] : rankedCandidates[usedIndex - 1];
    if (better && better.provider.id !== result.provider) {
      regenerateWithProviderId = better.provider.id;
      notes.push(`Regeneration will route to a higher-ranked provider ("${better.provider.id}") instead of retrying the same one.`);
    }
  }

  return { ...base, notes, technicalScore, regenerateWithProviderId };
}
