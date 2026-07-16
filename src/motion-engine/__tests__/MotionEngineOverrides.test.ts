import { describe, it, expect } from "vitest";
import { evaluateFrame, planBeat } from "../MotionEngine";
import type { MotionDirective } from "../types";

const DIRECTIVE: MotionDirective = {
  camera: { type: "push", speed: "medium" },
  motion: { animationPresetId: "scaleGlowPop", intensity: "standard" },
  pace: "medium",
  durationFrames: 90,
};

describe("MotionEngine Inspector overrides", () => {
  it("a directive with no overrides behaves byte-identically to before this change (backward compatibility)", () => {
    const plan = planBeat(DIRECTIVE, 3);
    expect(plan.depthLayer).toBe("mid"); // "standard" intensity default, unaffected by overrides
    expect(plan.physics).toBeUndefined();
  });

  it("particleOverride changes the resolved particle emitter config", () => {
    const withoutOverride = planBeat(DIRECTIVE, 5);
    const withOverride = planBeat({ ...DIRECTIVE, particleOverride: { count: 99, color: "#FF0000" } }, 5);
    expect(withoutOverride.graph.particles?.count).not.toBe(99);
    expect(withOverride.graph.particles?.count).toBe(99);
    expect(withOverride.graph.particles?.color).toBe("#FF0000");
  });

  it("lightingOverride changes the resolved lighting CSS output", () => {
    const withoutOverride = planBeat(DIRECTIVE, 1);
    const withOverride = planBeat({ ...DIRECTIVE, lightingOverride: { type: "spot", intensity: 1, color: "#00FF00" } }, 1);
    const frameWithout = evaluateFrame(withoutOverride, 10, 30);
    const frameWith = evaluateFrame(withOverride, 10, 30);
    expect(frameWith.lightingCss.background).not.toBe(frameWithout.lightingCss.background);
  });

  it("depthOverride changes the plan's depth layer regardless of motion intensity", () => {
    const plan = planBeat({ ...DIRECTIVE, motion: { animationPresetId: "pop", intensity: "subtle" }, depthOverride: "near" }, 1);
    expect(plan.depthLayer).toBe("near");
  });

  it("physicsOverride changes the 'physics'-eased keyframe curve deterministically", () => {
    const directiveWithPhysicsEasing: MotionDirective = { ...DIRECTIVE, motion: { animationPresetId: "pop", intensity: "standard" } };
    const withoutOverride = planBeat(directiveWithPhysicsEasing, 2);
    const withOverride = planBeat({ ...directiveWithPhysicsEasing, physicsOverride: { mass: 5, drag: 0.9, gravity: 1800 } }, 2);

    const frameWithout = evaluateFrame(withoutOverride, 15, 30);
    const frameWith = evaluateFrame(withOverride, 15, 30);
    // "dataPointPop" (mapped from the "pop" preset) drives `scale` with a "physics" easing keyframe —
    // a materially different mass/drag/gravity must produce a different mid-curve scale value.
    expect(frameWith.layerTransform).not.toBe(frameWithout.layerTransform);
  });

  it("every override is independently optional — providing one doesn't require the others", () => {
    expect(() => planBeat({ ...DIRECTIVE, depthOverride: "far" }, 1)).not.toThrow();
    expect(() => evaluateFrame(planBeat({ ...DIRECTIVE, particleOverride: { count: 1 } }, 1), 5, 30)).not.toThrow();
  });
});
