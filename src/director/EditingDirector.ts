import type { DirectorModeProfile } from "./CreativeDirector";
import type { DirectorBeatInput, EditingDirection } from "./types";

const DENSITY_BY_DURATION: (seconds: number, baseline: "sparse" | "balanced" | "dense") => "sparse" | "balanced" | "dense" = (
  seconds,
  baseline
) => {
  if (seconds < 2) return "dense"; // short beats always read dense regardless of mode
  if (seconds > 6 && baseline === "dense") return "balanced"; // a long beat can't stay "dense" without contradicting itself
  return baseline;
};

/**
 * Decides the EDITING DIRECTION for a beat — which transition, how long the
 * cut holds, and how dense the scene reads — blending the director mode's
 * baseline with the beat's actual duration and RhythmDirector's per-beat
 * rhythm multiplier (passed in rather than recomputed, so the whole video's
 * rhythm curve stays internally consistent).
 */
export function directEditing(
  beat: DirectorBeatInput,
  mode: DirectorModeProfile,
  rhythmMultiplier: number
): EditingDirection {
  const beatDurationSeconds = beat.end - beat.start;
  const cutDurationFrames = Math.round(mode.pacing.cutDurationFrames * rhythmMultiplier);

  return {
    transitionId: beat.purpose === "hook" ? "flashWhite" : mode.transitionId,
    cutDurationFrames,
    sceneDensity: DENSITY_BY_DURATION(beatDurationSeconds, mode.pacing.sceneDensity),
  };
}
