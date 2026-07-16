import type { MotionDirective, StoryCameraType } from "../motion-engine/types";
import type { BeatDirection, DirectorBeatInput } from "./types";

const VALID_STORY_CAMERA_TYPES: ReadonlySet<string> = new Set([
  "push", "pull", "orbit", "pan", "tracking", "zoom", "shake", "focus", "static",
]);

/**
 * "The renderer should remain unaware of the Director" — made literal:
 * this is the ONLY function that turns direction.json back into a plain
 * `MotionDirective`, the exact, unmodified type `MotionEngine.planBeat()`
 * (Phase 4) already accepts. Nothing downstream needs to know a Director
 * ever ran; it just sees a normal MotionDirective, same as if the Story
 * Engine's ScenePlanner had produced it directly.
 */
export function toMotionDirective(beat: DirectorBeatInput, direction: BeatDirection, fps: number): MotionDirective {
  const cameraType: StoryCameraType = VALID_STORY_CAMERA_TYPES.has(direction.camera.primaryMove)
    ? (direction.camera.primaryMove as StoryCameraType)
    : "static"; // never pass an invalid camera type downstream — degrade to static rather than throw

  return {
    camera: { type: cameraType, speed: direction.camera.speed },
    motion: {
      animationPresetId: beat.animationPresetId,
      intensity: direction.motionIntensityOverride ?? beat.motionIntensity,
    },
    pace: beat.pace,
    durationFrames: Math.round((beat.end - beat.start) * fps),
  };
}

export function toMotionDirectives(beats: DirectorBeatInput[], directions: BeatDirection[], fps: number): MotionDirective[] {
  const directionById = new Map(directions.map((d) => [d.beatId, d]));
  return beats
    .map((beat) => {
      const direction = directionById.get(beat.id);
      return direction ? toMotionDirective(beat, direction, fps) : null;
    })
    .filter((d): d is MotionDirective => d !== null);
}
