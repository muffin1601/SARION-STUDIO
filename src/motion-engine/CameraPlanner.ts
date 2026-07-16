import type { CameraMove, CameraMoveType, MotionDirective } from "./types";

/**
 * The "Story Engine decides WHAT, Motion Engine decides HOW" boundary.
 * `story-engine/ScenePlanner.ts` already picks a `CameraType` per beat
 * (push/pull/orbit/pan/tracking/zoom/shake/focus/static) — a smaller
 * vocabulary aimed at narrative intent. CameraPlanner expands that into the
 * Motion Engine's full `CameraMoveType` vocabulary (which adds truck/
 * pedestal/dolly/crane/tracking as distinct cinematography terms) and turns
 * "speed" + "pace" into a concrete duration and intensity CameraRig can execute.
 */
const STORY_TO_RIG_MOVE: Record<MotionDirective["camera"]["type"], CameraMoveType> = {
  push: "push",
  pull: "pull",
  orbit: "orbit",
  pan: "pan",
  tracking: "tracking",
  zoom: "push",
  shake: "shake",
  focus: "focusPull",
  static: "static",
};

const SPEED_TO_INTENSITY: Record<"slow" | "medium" | "fast", number> = {
  slow: 0.35,
  medium: 0.6,
  fast: 0.9,
};

const MOTION_INTENSITY_MULTIPLIER: Record<MotionDirective["motion"]["intensity"], number> = {
  subtle: 0.5,
  standard: 1,
  bold: 1.4,
};

/**
 * Builds the concrete CameraMove a beat should execute. Duration always
 * matches the beat's own duration (a camera move spans its whole beat,
 * per the "always something moving" retention principle) unless the pace
 * is "fast", where the move completes in the first 70% so the last stretch
 * reads as a settled hold rather than motion right up to the cut.
 */
export function planCameraMove(directive: MotionDirective): CameraMove {
  const type = STORY_TO_RIG_MOVE[directive.camera.type] ?? "static";
  const baseIntensity = SPEED_TO_INTENSITY[directive.camera.speed] * MOTION_INTENSITY_MULTIPLIER[directive.motion.intensity];
  const intensity = Math.max(0, Math.min(1, baseIntensity));

  const durationFrames =
    directive.pace === "fast" ? Math.round(directive.durationFrames * 0.7) : directive.durationFrames;

  return { type, speed: directive.camera.speed, intensity, durationFrames };
}
