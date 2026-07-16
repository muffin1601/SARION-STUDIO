import { describe, it, expect } from "vitest";
import { cameraStateToCssTransform, evaluateCamera } from "../CameraEngine";
import type { CameraMove } from "../types";

describe("CameraEngine", () => {
  it("is deterministic — evaluating the same frame twice gives the same result", () => {
    const move: CameraMove = { type: "push", speed: "medium", intensity: 0.8, durationFrames: 90 };
    const a = evaluateCamera(move, 30);
    const b = evaluateCamera(move, 30);
    expect(a).toEqual(b);
  });

  it("high-intensity non-shake moves get a layered secondary shake", () => {
    const highIntensity: CameraMove = { type: "push", speed: "fast", intensity: 0.95, durationFrames: 90 };
    const lowIntensity: CameraMove = { type: "push", speed: "fast", intensity: 0.3, durationFrames: 90 };
    const high = evaluateCamera(highIntensity, 45);
    const low = evaluateCamera(lowIntensity, 45);
    // both push forward, but high-intensity's extra shake should perturb x/y away from a clean 0
    expect(Math.abs(high.position.x) + Math.abs(high.position.y)).toBeGreaterThan(0);
    expect(low.position.x).toBe(0);
  });

  it("cameraStateToCssTransform produces a valid-looking CSS transform string", () => {
    const css = cameraStateToCssTransform({ position: { x: 1, y: 2, z: 3 }, rotationX: 4, rotationY: 5, rotationZ: 6, fov: 50, focusDistance: 100 });
    expect(css).toContain("perspective(");
    expect(css).toContain("translate3d(1px, 2px, 3px)");
    expect(css).toContain("rotateX(4deg)");
  });

  it("a zero-duration move does not throw or produce NaN", () => {
    const move: CameraMove = { type: "orbit", speed: "fast", intensity: 1, durationFrames: 0 };
    const state = evaluateCamera(move, 0);
    expect(Number.isNaN(state.position.x)).toBe(false);
  });
});
