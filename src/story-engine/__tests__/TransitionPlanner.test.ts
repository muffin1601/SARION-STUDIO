import { describe, it, expect } from "vitest";
import { planTransition } from "../TransitionPlanner";

describe("TransitionPlanner", () => {
  it("uses flashWhite for a swing into a high-energy emotion", () => {
    expect(planTransition("neutral", "surprise", "medium")).toBe("flashWhite");
  });

  it("uses swipeLeft for a fast-paced beat with no emotional swing", () => {
    expect(planTransition("trust", "trust", "fast")).toBe("swipeLeft");
  });

  it("falls back to maskReveal for a calm, medium-paced beat", () => {
    expect(planTransition("neutral", "neutral", "medium")).toBe("maskReveal");
  });

  it("treats the very first beat (no previous emotion) as no swing", () => {
    expect(planTransition(undefined, "excitement", "medium")).toBe("maskReveal");
  });
});
