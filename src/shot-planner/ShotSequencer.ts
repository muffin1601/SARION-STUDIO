import type { Shot } from "./types";

export interface SequencedShot extends Shot {
  startFrame: number;
  durationFrames: number;
}

/**
 * Assigns each shot in a beat a real, non-overlapping local frame range that sums to exactly
 * the beat's own duration — proportional to each shot's requested `durationSeconds` so a shot
 * planned longer than another actually renders longer, not just "in order."
 */
export function sequenceShots(shots: Shot[], beatDurationFrames: number): SequencedShot[] {
  if (shots.length === 0) return [];
  const totalRequested = shots.reduce((sum, s) => sum + Math.max(0.1, s.durationSeconds), 0);
  let cursor = 0;
  const sequenced: SequencedShot[] = [];

  shots.forEach((shot, i) => {
    const isLast = i === shots.length - 1;
    const share = Math.max(0.1, shot.durationSeconds) / totalRequested;
    const durationFrames = isLast ? Math.max(1, beatDurationFrames - cursor) : Math.max(1, Math.round(share * beatDurationFrames));
    sequenced.push({ ...shot, startFrame: cursor, durationFrames });
    cursor += durationFrames;
  });

  return sequenced;
}
