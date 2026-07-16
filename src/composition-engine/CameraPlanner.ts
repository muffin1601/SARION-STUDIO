import { toMotionDirective } from "../director/DirectorBridge";
import type { BeatDirection, DirectorBeatInput } from "../director/types";
import type { Beat } from "../story-engine/types";
import type { MotionDirective, StoryCameraType } from "../motion-engine/types";

const VALID_STORY_CAMERA_TYPES: ReadonlySet<string> = new Set([
  "push", "pull", "orbit", "pan", "tracking", "zoom", "shake", "focus", "static",
]);

function toDirectorBeatInput(beat: Beat): DirectorBeatInput {
  return {
    id: beat.id,
    purpose: beat.purpose,
    start: beat.start,
    end: beat.end,
    dominantEmotion: beat.dominantEmotion,
    intensity: beat.intensity,
    pace: beat.pace,
    headline: beat.headline,
    hookType: beat.hook?.type,
    cameraType: beat.camera.type,
    cameraSpeed: beat.camera.speed,
    animationPresetId: beat.motion.animationPresetId,
    motionIntensity: beat.motion.intensity,
    suggestedAssetNames: beat.suggestedAssets.map((a) => a.assetName),
    patternInterruptCount: beat.patternInterrupts.length,
  };
}

/**
 * Builds the scene's real `MotionDirective` — the single biggest lever in this phase, since
 * `Scene.tsx` already fully implements camera/particle/lighting/depth via `MotionEngine` the
 * moment `motionDirective` is non-null; it just never was for AI-generated scenes.
 *
 * Prefers the AI Director's own per-beat decision (`direction.json`'s `BeatDirection`, via the
 * existing `DirectorBridge.toMotionDirective` — previously called from nowhere) when analysis
 * has run; otherwise falls back to the Story Engine's own real `beat.camera`/`beat.motion`
 * (also real, previously dropped entirely by `storyToScenes.ts`). Either path always yields a
 * real directive now — never the previous silent `undefined`.
 */
export function planCamera(beat: Beat, fps: number, direction?: BeatDirection): MotionDirective {
  if (direction) {
    return toMotionDirective(toDirectorBeatInput(beat), direction, fps);
  }

  const cameraType: StoryCameraType = VALID_STORY_CAMERA_TYPES.has(beat.camera.type) ? beat.camera.type : "static";
  return {
    camera: { type: cameraType, speed: beat.camera.speed },
    motion: { animationPresetId: beat.motion.animationPresetId, intensity: beat.motion.intensity },
    pace: beat.pace,
    durationFrames: Math.round((beat.end - beat.start) * fps),
  };
}
