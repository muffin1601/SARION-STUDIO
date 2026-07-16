import type { AttentionCurvePoint, DirectorBeatInput } from "./types";

const PACE_DECAY_RATE: Record<"fast" | "medium" | "slow", number> = { fast: 2.2, slow: 5.5, medium: 3.6 };
const DROP_THRESHOLD = 55;

/**
 * Predicts per-second viewer attention across the whole video — a simple,
 * explainable decay-and-recovery model (not a trained model): attention
 * decays every second at a rate driven by the current beat's pace and
 * emotional intensity, and gets a recovery bump at every beat boundary
 * (a cut is itself a pattern interrupt) plus extra bumps distributed across
 * a beat's own pattern-interrupt count (already planned by the Story
 * Engine's RetentionEngine). This is the "retention curve" the mission asks for.
 */
export function computeAttentionCurve(beats: DirectorBeatInput[]): AttentionCurvePoint[] {
  const curve: AttentionCurvePoint[] = [];
  let attention = 100;
  const totalSeconds = beats.length ? Math.ceil(beats[beats.length - 1].end) : 0;

  for (let second = 0; second <= totalSeconds; second++) {
    const beat = beats.find((b) => second >= b.start && second < b.end) ?? beats[beats.length - 1];
    if (beat) {
      const isBeatStart = Math.abs(second - beat.start) < 1;
      if (isBeatStart) {
        const cutBump = 8 + (beat.purpose === "hook" ? 15 : 0) + (beat.purpose === "cta" ? 5 : 0);
        attention = Math.min(100, attention + cutBump);
      }

      const beatDuration = Math.max(0.5, beat.end - beat.start);
      const interruptsPerSecond = beat.patternInterruptCount / beatDuration;
      const interruptRelief = Math.min(2.5, interruptsPerSecond * 3);
      const intensityRelief = beat.intensity * 1.8;
      const decay = PACE_DECAY_RATE[beat.pace] - interruptRelief - intensityRelief;

      attention = Math.max(0, Math.min(100, attention - Math.max(0.3, decay)));
    }
    curve.push({ second, attention: Math.round(attention) });
  }

  return curve;
}

export interface BeatAttentionResult {
  attentionScore: number;
  predictedDrop: boolean;
  interruptSuggested: boolean;
}

/**
 * Reduces the second-by-second curve to a per-beat verdict: the beat's
 * representative attention score (its midpoint), whether the curve dips
 * below the drop threshold anywhere inside it, and — critically — whether a
 * pattern interrupt should be suggested BEFORE that dip (i.e. the beat has
 * zero interrupts already planned and is long/low-energy enough to need one).
 */
export function evaluateBeatAttention(beat: DirectorBeatInput, curve: AttentionCurvePoint[]): BeatAttentionResult {
  const pointsInBeat = curve.filter((p) => p.second >= beat.start && p.second <= beat.end);
  const midpoint = beat.start + (beat.end - beat.start) / 2;
  const midpointPoint = curve.reduce((closest, p) => (Math.abs(p.second - midpoint) < Math.abs(closest.second - midpoint) ? p : closest), curve[0] ?? { second: 0, attention: 100 });

  const dips = pointsInBeat.some((p) => p.attention < DROP_THRESHOLD);
  const beatDuration = beat.end - beat.start;
  const needsMoreCoverage = beat.patternInterruptCount === 0 && beatDuration > 3;

  return {
    attentionScore: midpointPoint.attention,
    predictedDrop: dips,
    interruptSuggested: dips && needsMoreCoverage,
  };
}
