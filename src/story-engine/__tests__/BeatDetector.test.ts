import { describe, it, expect } from "vitest";
import { detectBeats } from "../BeatDetector";
import type { SentenceAnalysis } from "../types";

function sentence(overrides: Partial<SentenceAnalysis>): SentenceAnalysis {
  return {
    index: 0,
    text: "Some text.",
    start: 0,
    end: 1,
    words: [],
    hook: { type: "none", confidence: 0 },
    emotions: [{ emotion: "neutral", intensity: 1 }],
    dominantEmotion: "neutral",
    topics: [],
    informationDensity: 0.2,
    narrativePurpose: "problem",
    ...overrides,
  };
}

describe("BeatDetector", () => {
  it("merges consecutive sentences with the same purpose into one beat", () => {
    const sentences = [
      sentence({ index: 0, text: "Problem one.", start: 0, end: 1, narrativePurpose: "problem" }),
      sentence({ index: 1, text: "Problem two.", start: 1, end: 2, narrativePurpose: "problem" }),
    ];
    const beats = detectBeats(sentences);
    expect(beats).toHaveLength(1);
    expect(beats[0].sentenceIndexes).toEqual([0, 1]);
  });

  it("splits into a new beat when narrative purpose changes", () => {
    const sentences = [
      sentence({ index: 0, text: "Problem.", start: 0, end: 1, narrativePurpose: "problem" }),
      sentence({ index: 1, text: "Demo.", start: 1, end: 2, narrativePurpose: "demo" }),
    ];
    const beats = detectBeats(sentences);
    expect(beats).toHaveLength(2);
    expect(beats[0].purpose).toBe("problem");
    expect(beats[1].purpose).toBe("demo");
  });

  it("splits into a new beat on a long pause even with the same purpose", () => {
    const sentences = [
      sentence({ index: 0, text: "Problem one.", start: 0, end: 1, narrativePurpose: "problem" }),
      sentence({ index: 1, text: "Problem two.", start: 3, end: 4, narrativePurpose: "problem" }), // 2s gap
    ];
    const beats = detectBeats(sentences);
    expect(beats).toHaveLength(2);
  });

  it("returns an empty array for no sentences", () => {
    expect(detectBeats([])).toEqual([]);
  });

  it("beat headline is derived from the beat's first sentence", () => {
    const sentences = [sentence({ index: 0, text: "You are wasting twenty dollars a month.", start: 0, end: 1 })];
    const beats = detectBeats(sentences);
    expect(beats[0].headline).toBe(beats[0].headline.toUpperCase());
    expect(beats[0].headline.length).toBeGreaterThan(0);
  });
});
