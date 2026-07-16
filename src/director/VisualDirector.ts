import type { DirectorModeProfile } from "./CreativeDirector";
import type { CameraLanguage, DirectorBeatInput, TypographyLanguage } from "./types";

const SPEED_RANK: Record<"slow" | "medium" | "fast", number> = { slow: 0, medium: 1, fast: 2 };
const SPEEDS: Array<"slow" | "medium" | "fast"> = ["slow", "medium", "fast"];

/**
 * Decides the CAMERA LANGUAGE for a beat: which move family the director's
 * "voice" prefers, rotated across the mode's preferred-move list by beat
 * index so consecutive beats don't repeat the same move (a director never
 * pushes-in on every single shot) — VideoCritic's `camera_repetition` check
 * exists specifically to catch it if this rotation ever gets bypassed.
 */
export function directCamera(beat: DirectorBeatInput, beatIndex: number, mode: DirectorModeProfile): CameraLanguage {
  const rotationPool = mode.camera.preferredMoves.length ? mode.camera.preferredMoves : [beat.cameraType];
  // hooks and CTAs always get the mode's signature (first-listed) move — everything else rotates
  const primaryMove =
    beat.purpose === "hook" || beat.purpose === "cta" ? rotationPool[0] : rotationPool[beatIndex % rotationPool.length];

  const modeSpeedRank = SPEED_RANK[mode.camera.speedBias];
  const paceSpeedRank = SPEED_RANK[beat.cameraSpeed];
  // blend: average the mode's baseline speed with the beat's own pace, rounded
  const blendedRank = Math.round((modeSpeedRank + paceSpeedRank) / 2);
  const speed = SPEEDS[Math.max(0, Math.min(2, blendedRank))];

  return {
    primaryMove,
    speed,
    allowShake: mode.camera.allowShake && beat.motionIntensity === "bold",
    focusDiscipline: mode.camera.focusDiscipline,
  };
}

/**
 * Decides the TYPOGRAPHY LANGUAGE for a beat: the mode sets the baseline
 * (weight/case/emphasis), but fast-paced or high-intensity beats tighten
 * `maxWordsOnScreen` further — a director never lets a 2-second beat try to
 * hold 8 words on screen, no matter how spacious the mode's usual voice is.
 */
export function directTypography(beat: DirectorBeatInput, mode: DirectorModeProfile): TypographyLanguage {
  const beatDurationSeconds = beat.end - beat.start;
  const durationCap = beatDurationSeconds < 2 ? 3 : beatDurationSeconds < 4 ? 5 : mode.typography.maxWordsOnScreen;
  const maxWordsOnScreen = Math.min(mode.typography.maxWordsOnScreen, durationCap);

  return {
    weight: mode.typography.weight,
    caseStyle: mode.typography.caseStyle,
    emphasisStyle: mode.typography.emphasisStyle,
    maxWordsOnScreen,
  };
}
