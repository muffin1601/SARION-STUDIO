import type { Shot } from "./types";
import type { ShotType } from "../camera-engine/CameraLanguage";
import { scoreShotVariety } from "./ShotScorer";

/**
 * Deterministic repair pass (not another Gemini call): whenever two consecutive shots share the
 * exact same `shotType`, swaps the second one for an underused type from the beat's expected
 * pool — real, not just flagged. Runs until the repeat count is zero or the pool is exhausted.
 */
export function optimizeShotVariety(shots: Shot[], expectedPool: ShotType[]): Shot[] {
  if (shots.length < 2) return shots;
  const result = [...shots];
  const usageCounts = new Map<ShotType, number>();
  result.forEach((s) => usageCounts.set(s.shotType, (usageCounts.get(s.shotType) ?? 0) + 1));

  for (let i = 1; i < result.length; i++) {
    if (result[i].shotType !== result[i - 1].shotType) continue;
    const underused = [...new Set(expectedPool)]
      .filter((t) => t !== result[i - 1].shotType)
      .sort((a, b) => (usageCounts.get(a) ?? 0) - (usageCounts.get(b) ?? 0))[0];
    if (!underused) continue;
    usageCounts.set(result[i].shotType, (usageCounts.get(result[i].shotType) ?? 1) - 1);
    usageCounts.set(underused, (usageCounts.get(underused) ?? 0) + 1);
    result[i] = { ...result[i], shotType: underused };
  }

  return result;
}

export function optimizeIfNeeded(shots: Shot[], expectedPool: ShotType[]): Shot[] {
  const { repeatedPairs } = scoreShotVariety(shots);
  if (repeatedPairs === 0) return shots;
  return optimizeShotVariety(shots, expectedPool);
}
