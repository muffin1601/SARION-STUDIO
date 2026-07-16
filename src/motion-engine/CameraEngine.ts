import { computeCameraState, combineCameraStates } from "./CameraRig";
import type { CameraMove, CameraState } from "./types";

/**
 * Drives CameraRig across a beat's duration: converts (frame, CameraMove) into
 * a CameraState, optionally layering a subtle secondary "shake" for camera
 * moves with high intensity (a handheld-feeling push reads more premium than
 * a perfectly clinical one — Disney's "secondary motion" principle applied
 * to camera work). Also exposes the CSS transform string the renderer needs.
 */
export function evaluateCamera(move: CameraMove, frame: number): CameraState {
  const progress = move.durationFrames > 0 ? frame / move.durationFrames : 1;
  let state = computeCameraState(move.type, progress, move.intensity, frame);

  if (move.intensity > 0.75 && move.type !== "shake" && move.type !== "static") {
    const secondaryShake = computeCameraState("shake", progress, (move.intensity - 0.75) * 0.6, frame);
    state = combineCameraStates(state, secondaryShake);
  }

  return state;
}

/** Renders a CameraState to a CSS `transform` value — perspective + translate3d + rotation, ready for a style prop. */
export function cameraStateToCssTransform(state: CameraState): string {
  const { position, rotationX, rotationY, rotationZ } = state;
  return [
    `perspective(${state.fov * 20}px)`,
    `translate3d(${position.x}px, ${position.y}px, ${position.z}px)`,
    `rotateX(${rotationX}deg)`,
    `rotateY(${rotationY}deg)`,
    `rotateZ(${rotationZ}deg)`,
  ].join(" ");
}
