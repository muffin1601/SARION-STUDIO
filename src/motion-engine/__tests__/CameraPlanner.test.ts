import { describe, it, expect } from "vitest";
import { planCameraMove } from "../CameraPlanner";
import type { MotionDirective } from "../types";

function directive(overrides: Partial<MotionDirective>): MotionDirective {
  return {
    camera: { type: "push", speed: "medium" },
    motion: { animationPresetId: "slideUp", intensity: "standard" },
    pace: "medium",
    durationFrames: 100,
    ...overrides,
  };
}

describe("CameraPlanner", () => {
  it("maps the Story Engine's 'zoom' camera type to the rig's 'push' move", () => {
    const move = planCameraMove(directive({ camera: { type: "zoom", speed: "medium" } }));
    expect(move.type).toBe("push");
  });

  it("maps 'focus' to 'focusPull'", () => {
    const move = planCameraMove(directive({ camera: { type: "focus", speed: "slow" } }));
    expect(move.type).toBe("focusPull");
  });

  it("fast pace shortens the move duration below the beat's full duration", () => {
    const move = planCameraMove(directive({ pace: "fast", durationFrames: 100 }));
    expect(move.durationFrames).toBeLessThan(100);
  });

  it("medium/slow pace uses the beat's full duration", () => {
    const move = planCameraMove(directive({ pace: "medium", durationFrames: 100 }));
    expect(move.durationFrames).toBe(100);
  });

  it("bold motion intensity produces a higher camera intensity than subtle", () => {
    const bold = planCameraMove(directive({ motion: { animationPresetId: "x", intensity: "bold" } }));
    const subtle = planCameraMove(directive({ motion: { animationPresetId: "x", intensity: "subtle" } }));
    expect(bold.intensity).toBeGreaterThan(subtle.intensity);
  });

  it("intensity is always clamped to [0, 1]", () => {
    const move = planCameraMove(directive({ camera: { type: "push", speed: "fast" }, motion: { animationPresetId: "x", intensity: "bold" } }));
    expect(move.intensity).toBeGreaterThanOrEqual(0);
    expect(move.intensity).toBeLessThanOrEqual(1);
  });
});
