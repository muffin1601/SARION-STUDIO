import { describe, it, expect } from "vitest";
import { classifyPace, getPaceAdjustment, getPlatformProfile } from "../PacingEngine";

describe("PacingEngine", () => {
  it("classifies dense information as slow, regardless of emotion", () => {
    expect(classifyPace(0.8, 0.9, "excitement")).toBe("slow");
  });

  it("classifies high-energy, low-density content as fast", () => {
    expect(classifyPace(0.1, 0.8, "excitement")).toBe("fast");
  });

  it("classifies low-energy, low-density content as slow", () => {
    expect(classifyPace(0.1, 0.05, "neutral")).toBe("slow");
  });

  it("provides distinct adjustments per pace", () => {
    const fast = getPaceAdjustment("fast");
    const slow = getPaceAdjustment("slow");
    expect(fast.sceneLengthMultiplier).toBeLessThan(slow.sceneLengthMultiplier);
    expect(fast.motionIntensityMultiplier).toBeGreaterThan(slow.motionIntensityMultiplier);
  });

  it("falls back to the shorts profile for an unknown platform", () => {
    // @ts-expect-error deliberately invalid platform to exercise the fallback
    const profile = getPlatformProfile("unknown-platform");
    expect(profile).toEqual(getPlatformProfile("shorts"));
  });

  it("gives long-form a longer max scene duration than shorts", () => {
    expect(getPlatformProfile("long").maxSceneSeconds).toBeGreaterThan(getPlatformProfile("shorts").maxSceneSeconds);
  });
});
