import type { CameraState, Vector3 } from "./types";

/**
 * Background/middle/foreground move independently in response to camera
 * translation — nearer layers (small z) shift MORE than farther ones for a
 * given camera pan/truck, which is what makes a scene read as 3D rather than
 * flat layers sliding in lockstep.
 */
export function parallaxOffset(cameraPosition: Vector3, z: number, referenceDistance = 500): Vector3 {
  const factor = referenceDistance / (referenceDistance + z);
  // `|| 0` normalizes -0 to 0 — a zero camera position should never produce a
  // signed-negative-zero offset (harmless in CSS, but surprising/non-equal in tests and diffs).
  return {
    x: (-cameraPosition.x * factor) || 0,
    y: (-cameraPosition.y * factor) || 0,
    z: 0,
  };
}

/** Convenience: parallax offset for a whole camera state at once. */
export function parallaxForLayer(camera: CameraState, z: number, referenceDistance = 500): Vector3 {
  return parallaxOffset(camera.position, z, referenceDistance);
}
