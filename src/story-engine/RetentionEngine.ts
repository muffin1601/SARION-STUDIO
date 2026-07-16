import type { Pace, PatternInterrupt, PatternInterruptType } from "./types";
import type { PlatformProfile } from "./PacingEngine";

const INTERRUPT_ROTATION: PatternInterruptType[] = [
  "camera_movement",
  "zoom",
  "asset_swap",
  "motion_change",
  "typography_change",
  "particle_burst",
  "visual_comparison",
  "counter_animation",
];

/**
 * Decides, for a beat of a given duration, whether/where pattern interrupts
 * are needed so no section ever runs static for too long — the mission's
 * "every 2-5 seconds decide if a pattern interrupt is needed" rule, made
 * concrete via the platform's interrupt cadence window. If the beat has
 * numeric topics (a statistic), a counter_animation/statistic interrupt is
 * preferred at that moment over the generic rotation.
 */
export function planPatternInterrupts(
  beatStartSeconds: number,
  beatDurationSeconds: number,
  pace: Pace,
  profile: PlatformProfile,
  hasNumericTopic: boolean
): PatternInterrupt[] {
  const interrupts: PatternInterrupt[] = [];

  // faster pace = shorter cadence within the platform's allowed window
  const cadence =
    pace === "fast"
      ? profile.interruptEveryMinSeconds
      : pace === "slow"
        ? profile.interruptEveryMaxSeconds
        : (profile.interruptEveryMinSeconds + profile.interruptEveryMaxSeconds) / 2;

  if (beatDurationSeconds <= cadence) {
    // short beat — the beat's own entrance (scene transition + layer animation) already
    // counts as one interrupt, no extra one needed to avoid over-cutting.
    return interrupts;
  }

  let cursor = cadence;
  let rotationIndex = 0;
  while (cursor < beatDurationSeconds) {
    const atSecond = beatStartSeconds + cursor;
    const useStatistic = hasNumericTopic && rotationIndex % 3 === 0;
    const type: PatternInterruptType = useStatistic ? "statistic" : INTERRUPT_ROTATION[rotationIndex % INTERRUPT_ROTATION.length];
    interrupts.push({
      atSecond: Number(atSecond.toFixed(2)),
      type,
      reason: useStatistic
        ? "numeric topic in beat — surface it as an on-screen statistic before attention drops"
        : `no visual change for ${cadence.toFixed(1)}s — inject a pattern interrupt to hold retention`,
    });
    rotationIndex += 1;
    cursor += cadence;
  }

  return interrupts;
}
