import { describe, it, expect } from "vitest";
import { parallaxOffset } from "../ParallaxEngine";
import { depthOfFieldBlur, focusSharpness } from "../FocusEngine";

describe("ParallaxEngine", () => {
  it("nearer layers (smaller z) move MORE than farther layers for the same camera motion", () => {
    const camera = { x: 100, y: 0, z: 0 };
    const nearOffset = parallaxOffset(camera, 80);
    const farOffset = parallaxOffset(camera, 700);
    expect(Math.abs(nearOffset.x)).toBeGreaterThan(Math.abs(farOffset.x));
  });

  it("no camera movement produces no parallax offset", () => {
    const offset = parallaxOffset({ x: 0, y: 0, z: 0 }, 300);
    expect(offset.x).toBe(0);
    expect(offset.y).toBe(0);
  });

  it("parallax moves opposite to camera direction (background appears to shift the other way)", () => {
    const offset = parallaxOffset({ x: 50, y: 0, z: 0 }, 300);
    expect(offset.x).toBeLessThan(0);
  });
});

describe("FocusEngine", () => {
  it("a layer exactly at the focus plane has zero blur", () => {
    expect(depthOfFieldBlur(300, 300)).toBe(0);
  });

  it("blur increases the farther a layer is from the focus plane", () => {
    const near = depthOfFieldBlur(310, 300);
    const far = depthOfFieldBlur(600, 300);
    expect(far).toBeGreaterThan(near);
  });

  it("blur is clamped to a maximum (never an unreadable smear)", () => {
    expect(depthOfFieldBlur(5000, 0)).toBeLessThanOrEqual(24);
  });

  it("sharpness is 1 at the focus plane and decreases with distance", () => {
    expect(focusSharpness(300, 300)).toBe(1);
    expect(focusSharpness(600, 300)).toBeLessThan(1);
  });
});
