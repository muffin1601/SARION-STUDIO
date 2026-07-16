import { describe, it, expect } from "vitest";
import { combineCameraStates, computeCameraState } from "../CameraRig";

describe("CameraRig", () => {
  it("static never moves the camera regardless of progress or intensity", () => {
    const s0 = computeCameraState("static", 0, 1);
    const s1 = computeCameraState("static", 1, 1);
    expect(s0).toEqual(s1);
    expect(s0.position).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("push moves the camera forward (negative z) as progress increases", () => {
    const early = computeCameraState("push", 0.1, 1);
    const late = computeCameraState("push", 0.9, 1);
    expect(late.position.z).toBeLessThan(early.position.z);
  });

  it("pull moves the camera backward (positive z) as progress increases", () => {
    const early = computeCameraState("pull", 0.1, 1);
    const late = computeCameraState("pull", 0.9, 1);
    expect(late.position.z).toBeGreaterThan(early.position.z);
  });

  it("intensity 0 produces no movement for any move type", () => {
    for (const type of ["push", "pull", "pan", "tilt", "truck", "pedestal", "orbit", "crane", "tracking"] as const) {
      const state = computeCameraState(type, 0.5, 0);
      expect(Math.abs(state.position.x)).toBeLessThan(0.01);
      expect(Math.abs(state.position.y)).toBeLessThan(0.01);
      expect(Math.abs(state.position.z)).toBeLessThan(0.01);
    }
  });

  it("shake decays toward zero as progress approaches 1", () => {
    const early = computeCameraState("shake", 0.05, 1, 3);
    const late = computeCameraState("shake", 0.95, 1, 3);
    expect(Math.abs(late.position.x)).toBeLessThanOrEqual(Math.abs(early.position.x) + 0.01);
  });

  it("focusPull changes focusDistance without moving position", () => {
    const state = computeCameraState("focusPull", 1, 1);
    expect(state.focusDistance).not.toBe(500);
    expect(state.position).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("combineCameraStates sums positions and rotations", () => {
    const a = { position: { x: 1, y: 2, z: 3 }, rotationX: 1, rotationY: 2, rotationZ: 3, fov: 50, focusDistance: 100 };
    const b = { position: { x: 10, y: 20, z: 30 }, rotationX: 10, rotationY: 20, rotationZ: 30, fov: 60, focusDistance: 200 };
    const combined = combineCameraStates(a, b);
    expect(combined.position).toEqual({ x: 11, y: 22, z: 33 });
    expect(combined.rotationX).toBe(11);
  });
});
