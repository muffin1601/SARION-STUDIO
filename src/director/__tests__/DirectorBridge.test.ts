import { describe, it, expect } from "vitest";
import { toMotionDirective, toMotionDirectives } from "../DirectorBridge";
import { beat } from "./fixtures";
import type { BeatDirection } from "../types";

function direction(beatId: string, overrides: Partial<BeatDirection> = {}): BeatDirection {
  return {
    beatId,
    camera: { primaryMove: "push", speed: "fast", allowShake: true, focusDiscipline: "always-sharp" },
    typography: { weight: "bold", caseStyle: "upper", emphasisStyle: "glow", maxWordsOnScreen: 6 },
    editing: { transitionId: "maskReveal", cutDurationFrames: 60, sceneDensity: "balanced" },
    attentionScore: 90,
    predictedDrop: false,
    interruptSuggested: false,
    audioEmphasis: "normal",
    brandViolations: [],
    ...overrides,
  };
}

describe("DirectorBridge", () => {
  it("produces a MotionDirective with exactly the shape MotionEngine.planBeat expects", () => {
    const b = beat({ id: "b1", start: 0, end: 3 });
    const directive = toMotionDirective(b, direction("b1"), 30);
    expect(directive.camera.type).toBe("push");
    expect(directive.camera.speed).toBe("fast");
    expect(directive.motion.animationPresetId).toBe(b.animationPresetId);
    expect(directive.durationFrames).toBe(90);
  });

  it("motionIntensityOverride wins over the beat's own base motion intensity", () => {
    const b = beat({ id: "b1", motionIntensity: "subtle" });
    const directive = toMotionDirective(b, direction("b1", { motionIntensityOverride: "bold" }), 30);
    expect(directive.motion.intensity).toBe("bold");
  });

  it("falls back to the beat's own motion intensity when no override is set", () => {
    const b = beat({ id: "b1", motionIntensity: "standard" });
    const directive = toMotionDirective(b, direction("b1"), 30);
    expect(directive.motion.intensity).toBe("standard");
  });

  it("degrades an invalid camera move to 'static' rather than passing garbage downstream", () => {
    const b = beat({ id: "b1" });
    const directive = toMotionDirective(b, direction("b1", { camera: { ...direction("b1").camera, primaryMove: "crane" } }), 30);
    expect(directive.camera.type).toBe("static");
  });

  it("toMotionDirectives skips beats with no matching direction rather than throwing", () => {
    const beats = [beat({ id: "b1" }), beat({ id: "b2" })];
    const directives = toMotionDirectives(beats, [direction("b1")], 30);
    expect(directives).toHaveLength(1);
  });
});
