import type { CameraMoveType, CameraState } from "./types";

const BASE_STATE: CameraState = {
  position: { x: 0, y: 0, z: 0 },
  rotationX: 0,
  rotationY: 0,
  rotationZ: 0,
  fov: 50,
  // Defaults to the "near" depth plane (see DepthEngine's LAYER_Z.near = 80) so
  // foreground hero content is in focus out of the box; only a "focus"/focusPull
  // camera move should rack this away from the subject.
  focusDistance: 120,
};

function easeOutCubic(p: number): number {
  return 1 - Math.pow(1 - p, 3);
}

/**
 * The virtual camera rig: one pure function per named move
 * (push/pull/pan/tilt/truck/pedestal/orbit/dolly/crane/tracking/focusPull/
 * shake/static), each taking a 0-1 progress and an intensity (0-1) and
 * returning the CameraState delta from rest. CameraEngine drives `progress`
 * from frame/duration; CameraPlanner picks WHICH move a beat gets.
 */
export function computeCameraState(
  type: CameraMoveType,
  progress: number,
  intensity: number,
  frameForShake = 0
): CameraState {
  const p = easeOutCubic(Math.max(0, Math.min(1, progress)));
  const amt = Math.max(0, Math.min(1, intensity));
  const state: CameraState = { ...BASE_STATE, position: { ...BASE_STATE.position } };

  switch (type) {
    case "push": // dolly in — camera moves toward subject
    case "dolly":
      state.position.z = -p * amt * 220;
      state.fov = 50 - p * amt * 6;
      break;
    case "pull": // dolly out
      state.position.z = p * amt * 220;
      state.fov = 50 + p * amt * 6;
      break;
    case "pan":
      state.rotationY = (p - 0.5) * amt * 14;
      break;
    case "tilt":
      state.rotationX = (p - 0.5) * amt * 12;
      break;
    case "truck":
      state.position.x = (p - 0.5) * amt * 160;
      break;
    case "pedestal":
      state.position.y = (p - 0.5) * amt * 140;
      break;
    case "orbit": {
      const angle = p * amt * Math.PI * 0.35; // partial orbit, not a full circle
      state.position.x = Math.sin(angle) * 180;
      state.position.z = (1 - Math.cos(angle)) * -140;
      state.rotationY = (angle * 180) / Math.PI;
      break;
    }
    case "crane":
      state.position.y = -p * amt * 180;
      state.rotationX = p * amt * 10;
      state.position.z = -p * amt * 80;
      break;
    case "tracking":
      state.position.x = (p - 0.5) * amt * 240;
      state.position.z = -amt * 40;
      break;
    case "focusPull":
      // racks focus from the default near plane out toward the far plane (see DepthEngine's LAYER_Z.far = 700)
      state.focusDistance = BASE_STATE.focusDistance + p * amt * 580;
      break;
    case "shake": {
      const decay = Math.max(0, 1 - progress); // shake decays across the move's duration
      const f = frameForShake;
      state.position.x = Math.sin(f * 2.7) * amt * 10 * decay;
      state.position.y = Math.cos(f * 3.1) * amt * 8 * decay;
      state.rotationZ = Math.sin(f * 2.1) * amt * 1.5 * decay;
      break;
    }
    case "static":
    default:
      break;
  }

  return state;
}

/** Merges two camera states (used to layer e.g. a shake on top of a push). */
export function combineCameraStates(a: CameraState, b: CameraState): CameraState {
  return {
    position: { x: a.position.x + b.position.x, y: a.position.y + b.position.y, z: a.position.z + b.position.z },
    rotationX: a.rotationX + b.rotationX,
    rotationY: a.rotationY + b.rotationY,
    rotationZ: a.rotationZ + b.rotationZ,
    fov: (a.fov + b.fov) / 2,
    focusDistance: (a.focusDistance + b.focusDistance) / 2,
  };
}
