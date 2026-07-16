import type { Shot } from "./types";

export interface ShotVarietyScore {
  score: number; // 0-100
  repeatedPairs: number;
  uniqueShotTypes: number;
}

/** Scores a beat's shot list for variety — penalizes any back-to-back repeat of the exact same
 * shotType (mirrors `VideoCritic.ts`'s existing `camera_repetition` category, one level down at
 * shot granularity instead of beat granularity). */
export function scoreShotVariety(shots: Shot[]): ShotVarietyScore {
  if (shots.length === 0) return { score: 0, repeatedPairs: 0, uniqueShotTypes: 0 };
  let repeatedPairs = 0;
  for (let i = 1; i < shots.length; i++) {
    if (shots[i].shotType === shots[i - 1].shotType) repeatedPairs++;
  }
  const uniqueShotTypes = new Set(shots.map((s) => s.shotType)).size;
  const varietyRatio = uniqueShotTypes / shots.length;
  const repeatPenalty = repeatedPairs * 20;
  const score = Math.max(0, Math.min(100, Math.round(varietyRatio * 100 - repeatPenalty)));
  return { score, repeatedPairs, uniqueShotTypes };
}
