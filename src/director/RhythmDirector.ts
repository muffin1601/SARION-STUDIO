import type { DirectorBeatInput } from "./types";

const PACE_MULTIPLIER: Record<"fast" | "medium" | "slow", number> = { fast: 0.8, medium: 1, slow: 1.25 };
const PUNCHY_PURPOSES = new Set(["hook", "proof", "cta"]);

/**
 * Computes a per-beat rhythm multiplier applied to the mode's baseline cut
 * duration — the difference between "technically correct pacing" and
 * "actually feels directed". A director varies rhythm deliberately: punchy
 * beats (hook/proof/cta) cut faster than the mode's baseline, explanatory
 * beats breathe a little longer, and no two adjacent beats land on exactly
 * the same multiplier (true metronomic pacing reads as robotic, not premium).
 */
export function computeRhythmCurve(beats: DirectorBeatInput[]): number[] {
  return beats.map((beat, i) => {
    const paceFactor = PACE_MULTIPLIER[beat.pace];
    const punchFactor = PUNCHY_PURPOSES.has(beat.purpose) ? 0.85 : 1;
    // small deterministic alternation so consecutive beats never land on an identical multiplier
    const microVariance = 1 + (i % 2 === 0 ? 0.04 : -0.04);
    return Number((paceFactor * punchFactor * microVariance).toFixed(3));
  });
}

/** True if two adjacent multipliers are close enough to read as monotonous — feeds VideoCritic's weak_pacing check. */
export function isMonotonousRhythm(curve: number[], tolerance = 0.02): boolean {
  if (curve.length < 3) return false;
  let identicalRun = 0;
  for (let i = 1; i < curve.length; i++) {
    if (Math.abs(curve[i] - curve[i - 1]) < tolerance) {
      identicalRun += 1;
      if (identicalRun >= 3) return true;
    } else {
      identicalRun = 0;
    }
  }
  return false;
}
