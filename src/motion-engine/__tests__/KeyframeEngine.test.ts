import { describe, it, expect } from "vitest";
import { evaluateKeyframes, evaluateTrack } from "../KeyframeEngine";

describe("KeyframeEngine", () => {
  it("holds the first value before the first keyframe", () => {
    const v = evaluateKeyframes([{ frame: 10, value: 5 }, { frame: 20, value: 10 }], 0, 30);
    expect(v).toBe(5);
  });

  it("holds the last value after the last keyframe", () => {
    const v = evaluateKeyframes([{ frame: 10, value: 5 }, { frame: 20, value: 10 }], 100, 30);
    expect(v).toBe(10);
  });

  it("linearly interpolates at the midpoint with linear easing", () => {
    const v = evaluateKeyframes([{ frame: 0, value: 0 }, { frame: 10, value: 10, easing: "linear" }], 5, 30);
    expect(v).toBeCloseTo(5, 5);
  });

  it("is deterministic — same inputs always produce the same output", () => {
    const kfs = [{ frame: 0, value: 0 }, { frame: 30, value: 100, easing: "spring" as const, spring: { damping: 12, stiffness: 200 } }];
    const a = evaluateKeyframes(kfs, 15, 30);
    const b = evaluateKeyframes(kfs, 15, 30);
    expect(a).toBe(b);
  });

  it("spring easing settles at the target value by the end", () => {
    const v = evaluateKeyframes([{ frame: 0, value: 0 }, { frame: 30, value: 100, easing: "spring", spring: { damping: 20, stiffness: 300 } }], 30, 30);
    expect(v).toBeCloseTo(100, 0);
  });

  it("returns 0 for an empty keyframe list", () => {
    expect(evaluateKeyframes([], 10, 30)).toBe(0);
  });

  it("evaluateTrack evaluates every property present in the track", () => {
    const result = evaluateTrack(
      { scale: [{ frame: 0, value: 1 }, { frame: 10, value: 2 }], opacity: [{ frame: 0, value: 0 }, { frame: 10, value: 1 }] },
      5,
      30
    );
    expect(result.scale).toBeDefined();
    expect(result.opacity).toBeDefined();
    expect(result.rotation).toBeUndefined();
  });

  it("bezier easing never exceeds the value range for a standard ease curve", () => {
    for (let f = 0; f <= 10; f++) {
      const v = evaluateKeyframes([{ frame: 0, value: 0 }, { frame: 10, value: 1, easing: "bezier", bezier: [0.42, 0, 0.58, 1] }], f, 30);
      expect(v).toBeGreaterThanOrEqual(-0.01);
      expect(v).toBeLessThanOrEqual(1.01);
    }
  });
});
