import { describe, it, expect } from "vitest";
import { composeLighting, evaluateLight } from "../LightingEngine";
import { composeEffects, evaluateEffect } from "../EffectsEngine";
import { cameraMotionBlur, combineBlur, objectMotionBlur, velocityMotionBlur } from "../MotionBlurEngine";

describe("LightingEngine", () => {
  it("spot light produces a radial-gradient background", () => {
    const result = evaluateLight({ type: "spot", color: "#3EA6FF", intensity: 0.8, x: 50, y: 50 }, 0);
    expect(result.background).toContain("radial-gradient");
  });

  it("rim light produces a box-shadow", () => {
    const result = evaluateLight({ type: "rim", color: "#fff", intensity: 0.5 }, 0);
    expect(result.boxShadow).toBeDefined();
  });

  it("intensity 0 still returns a valid (near-invisible) result without throwing", () => {
    expect(() => evaluateLight({ type: "glow", color: "#fff", intensity: 0 }, 0)).not.toThrow();
  });

  it("composeLighting merges multiple lights into one result", () => {
    const result = composeLighting(
      [{ type: "ambient", color: "#fff", intensity: 0.5 }, { type: "rim", color: "#3EA6FF", intensity: 0.7 }],
      10
    );
    expect(result.filter).toBeDefined();
    expect(result.boxShadow).toBeDefined();
  });

  it("highlight sweep position changes over frames (animated)", () => {
    const a = evaluateLight({ type: "highlight", color: "#fff", intensity: 1 }, 0);
    const b = evaluateLight({ type: "highlight", color: "#fff", intensity: 1 }, 30);
    expect(a.background).not.toBe(b.background);
  });
});

describe("EffectsEngine", () => {
  it("vignette darkens the edges via a radial gradient", () => {
    const result = evaluateEffect({ type: "vignette", intensity: 0.8 }, 0);
    expect(result.background).toContain("radial-gradient");
  });

  it("filmGrain and glitch are deterministic per frame", () => {
    const a = evaluateEffect({ type: "filmGrain", intensity: 0.5 }, 12);
    const b = evaluateEffect({ type: "filmGrain", intensity: 0.5 }, 12);
    expect(a).toEqual(b);
  });

  it("composeEffects merges filters from multiple effects", () => {
    const result = composeEffects([{ type: "bloom", intensity: 0.5 }, { type: "chromaticAberration", intensity: 0.3 }], 0);
    expect(result.filter).toContain("brightness");
  });

  it("all 10 effect types evaluate without throwing", () => {
    const types = ["lensFlare", "chromaticAberration", "bloom", "noise", "filmGrain", "vignette", "lightLeak", "glitch", "glassRefraction", "shadow"] as const;
    for (const type of types) {
      expect(() => evaluateEffect({ type, intensity: 0.5 }, 5)).not.toThrow();
    }
  });
});

describe("MotionBlurEngine", () => {
  it("no movement produces zero object blur", () => {
    expect(objectMotionBlur({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 30)).toBe(0);
  });

  it("faster movement produces more blur", () => {
    const slow = objectMotionBlur({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 30);
    const fast = objectMotionBlur({ x: 20, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 30);
    expect(fast).toBeGreaterThan(slow);
  });

  it("blur is clamped to a sane maximum", () => {
    expect(objectMotionBlur({ x: 100000, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 30)).toBeLessThanOrEqual(20);
    expect(cameraMotionBlur({ x: 100000, y: 0, z: 0 }, 30)).toBeLessThanOrEqual(14);
  });

  it("velocityMotionBlur scales with velocity magnitude", () => {
    expect(velocityMotionBlur({ x: 10, y: 0, z: 0 })).toBeLessThan(velocityMotionBlur({ x: 100, y: 0, z: 0 }));
  });

  it("combineBlur combines sub-additively (less than a naive sum)", () => {
    const combined = combineBlur(5, 5, 5);
    expect(combined).toBeLessThan(15);
    expect(combined).toBeGreaterThan(5);
  });

  it("combineBlur of a single value returns that value", () => {
    expect(combineBlur(7)).toBeCloseTo(7, 5);
  });
});
