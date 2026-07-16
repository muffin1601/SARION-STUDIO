import { describe, it, expect } from "vitest";
import { analyzeEmotion, dominantEmotion } from "../EmotionAnalyzer";

describe("EmotionAnalyzer", () => {
  it("detects fear from warning/mistake language", () => {
    const scores = analyzeEmotion("You're making a huge mistake wasting money on this.");
    expect(dominantEmotion(scores)).toBe("fear");
  });

  it("detects excitement from superlative language", () => {
    const scores = analyzeEmotion("This is the most amazing, incredible tool I've ever used.");
    expect(dominantEmotion(scores)).toBe("excitement");
  });

  it("detects urgency", () => {
    const scores = analyzeEmotion("You need to act now before it's too late.");
    expect(dominantEmotion(scores)).toBe("urgency");
  });

  it("falls back to neutral for text with no emotional keywords", () => {
    const scores = analyzeEmotion("The file is located in the project folder.");
    expect(dominantEmotion(scores)).toBe("neutral");
    expect(scores).toEqual([{ emotion: "neutral", intensity: 1 }]);
  });

  it("intensities sum to at most 1 across detected emotions", () => {
    const scores = analyzeEmotion("Warning: this shocking, surprising mistake will cost you.");
    const total = scores.reduce((sum, s) => sum + s.intensity, 0);
    expect(total).toBeCloseTo(1, 5);
  });
});
