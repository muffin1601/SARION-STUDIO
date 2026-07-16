import type { Vector3 } from "./types";

/**
 * Motion blur derived from actual movement, not a flat preset value — the
 * mission's "Automatic: velocity based, camera based, object based". Every
 * function here takes a position (or camera state) at frame N and N-1 and
 * returns a blur amount in px, so callers just need "where was this last
 * frame" which Remotion components can compute from their own frame prop.
 */

function magnitude(v: Vector3): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

/** Object-based: blur from an object's own frame-to-frame position delta. */
export function objectMotionBlur(currentPosition: Vector3, previousPosition: Vector3, fps: number, strength = 0.02): number {
  const delta = {
    x: currentPosition.x - previousPosition.x,
    y: currentPosition.y - previousPosition.y,
    z: currentPosition.z - previousPosition.z,
  };
  const speedPxPerSecond = magnitude(delta) * fps;
  return Math.min(20, speedPxPerSecond * strength);
}

/** Camera-based: blur applied to the whole scene from the virtual camera's own movement (a fast push should soften everything, like real dolly footage). */
export function cameraMotionBlur(cameraDeltaPosition: Vector3, fps: number, strength = 0.015): number {
  const speedPxPerSecond = magnitude(cameraDeltaPosition) * fps;
  return Math.min(14, speedPxPerSecond * strength);
}

/** Velocity-based: directly from a known velocity vector (e.g. a PhysicsEngine body) rather than reconstructing it from two positions. */
export function velocityMotionBlur(velocity: Vector3, strength = 0.02): number {
  return Math.min(20, magnitude(velocity) * strength);
}

/** Combines multiple blur contributions — blur compounds sub-additively (matching how real depth-of-field + motion blur stacks visually, not a harsh sum). */
export function combineBlur(...amounts: number[]): number {
  const sumOfSquares = amounts.reduce((sum, a) => sum + a * a, 0);
  return Math.sqrt(sumOfSquares);
}
