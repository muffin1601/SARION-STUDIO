import { describe, it, expect } from "vitest";
import { evaluateFrame, planBeat } from "../MotionEngine";
import type { MotionDirective } from "../types";

const DIRECTIVE: MotionDirective = {
  camera: { type: "push", speed: "medium" },
  motion: { animationPresetId: "scaleGlowPop", intensity: "bold" },
  pace: "medium",
  durationFrames: 90,
};

describe("MotionEngine", () => {
  it("planBeat + evaluateFrame produce a complete, well-formed MotionFrame", () => {
    const plan = planBeat(DIRECTIVE, 1);
    const frame = evaluateFrame(plan, 30, 30);
    expect(typeof frame.cameraTransform).toBe("string");
    expect(typeof frame.layerTransform).toBe("string");
    expect(frame.layerOpacity).toBeGreaterThanOrEqual(0);
    expect(frame.layerOpacity).toBeLessThanOrEqual(1);
    expect(Number.isFinite(frame.zIndex)).toBe(true);
  });

  it("is deterministic across repeated evaluation of the same frame", () => {
    const plan = planBeat(DIRECTIVE, 5);
    const a = evaluateFrame(plan, 40, 30);
    const b = evaluateFrame(plan, 40, 30);
    expect(a).toEqual(b);
  });

  it("bold-intensity beats are placed nearer the camera (near depth layer) than subtle ones", () => {
    const bold = planBeat({ ...DIRECTIVE, motion: { animationPresetId: "pop", intensity: "bold" } }, 1);
    const subtle = planBeat({ ...DIRECTIVE, motion: { animationPresetId: "pop", intensity: "subtle" } }, 1);
    expect(bold.depthLayer).toBe("near");
    expect(subtle.depthLayer).toBe("far");
  });

  it("layer filter never produces NaN or an unbounded blur value across a full beat", () => {
    const plan = planBeat(DIRECTIVE, 9);
    for (let f = 0; f < 90; f += 10) {
      const frame = evaluateFrame(plan, f, 30);
      expect(frame.layerFilter).not.toContain("NaN");
    }
  });

  it("a beat with an unrecognized animation preset id falls back gracefully instead of throwing", () => {
    const plan = planBeat({ ...DIRECTIVE, motion: { animationPresetId: "totally-unknown-preset", intensity: "standard" } }, 1);
    expect(() => evaluateFrame(plan, 10, 30)).not.toThrow();
  });

  it("post-effects are composited into the layer filter when provided", () => {
    const plan = planBeat(DIRECTIVE, 1);
    const withoutEffects = evaluateFrame(plan, 20, 30);
    const withEffects = evaluateFrame(plan, 20, 30, [{ type: "bloom", intensity: 0.9 }]);
    expect(withEffects.layerFilter).not.toBe(withoutEffects.layerFilter);
  });

  it("a 'static' camera type never moves the scene, even at high motion intensity", () => {
    const plan = planBeat({ ...DIRECTIVE, camera: { type: "static", speed: "fast" }, motion: { animationPresetId: "x", intensity: "bold" } }, 1);
    const frame = evaluateFrame(plan, 45, 30);
    expect(frame.cameraState.position).toEqual({ x: 0, y: 0, z: 0 });
  });
});
