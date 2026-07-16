import { describe, it, expect } from "vitest";
import { classifyCTAType, ensureCTA } from "../CTAPlanner";
import type { RawBeat } from "../BeatDetector";

function beat(overrides: Partial<RawBeat>): RawBeat {
  return {
    id: "beat-1",
    purpose: "problem",
    sentenceIndexes: [0],
    start: 0,
    end: 1,
    dominantEmotion: "neutral",
    intensity: 0.5,
    headline: "TEST",
    ...overrides,
  };
}

describe("CTAPlanner", () => {
  it("classifies explicit CTA types by keyword", () => {
    expect(classifyCTAType("Drop a comment below")).toBe("comment");
    expect(classifyCTAType("Hit like if this helped")).toBe("like");
    expect(classifyCTAType("Visit our website for more")).toBe("visit_website");
    expect(classifyCTAType("Download the app now")).toBe("download");
    expect(classifyCTAType("Join our newsletter")).toBe("newsletter");
    expect(classifyCTAType("Book a demo today")).toBe("book_demo");
  });

  it("defaults to subscribe when no specific CTA keyword is found", () => {
    expect(classifyCTAType("Thanks for watching!")).toBe("subscribe");
  });

  it("does not append a synthetic beat if the story already ends on a CTA", () => {
    const beats = [beat({ purpose: "hook" }), beat({ id: "beat-2", purpose: "cta" })];
    const result = ensureCTA(beats, "SARION");
    expect(result).toHaveLength(2);
    expect(result).toBe(beats); // same reference — genuinely a no-op
  });

  it("appends a synthetic CTA beat when the story doesn't end on one", () => {
    const beats = [beat({ purpose: "hook" }), beat({ id: "beat-2", purpose: "demo", end: 10 })];
    const result = ensureCTA(beats, "SARION");
    expect(result).toHaveLength(3);
    expect(result[2].purpose).toBe("cta");
    expect(result[2].start).toBe(10);
    expect(result[2].headline).toContain("SARION");
  });

  it("handles an empty beat list without throwing", () => {
    expect(() => ensureCTA([], "SARION")).not.toThrow();
    expect(ensureCTA([], "SARION")).toHaveLength(1);
  });
});
