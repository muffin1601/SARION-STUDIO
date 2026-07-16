import { describe, it, expect } from "vitest";
import { scoreInformationDensity } from "../InformationDensity";

describe("InformationDensity", () => {
  it("scores a short, fact-free sentence low", () => {
    const score = scoreInformationDensity("I like this.", 0);
    expect(score).toBeLessThan(0.2);
  });

  it("scores a long, number- and entity-dense sentence high", () => {
    const text =
      "In 2025, ChatGPT, Claude, and Gemini processed over 500 million requests, 40% faster, at $20 per month, per report.";
    const score = scoreInformationDensity(text, 4);
    expect(score).toBeGreaterThan(0.5);
  });

  it("returns 0 for empty text", () => {
    expect(scoreInformationDensity("", 0)).toBe(0);
  });

  it("stays within [0, 1]", () => {
    const score = scoreInformationDensity("1 2 3 4 5 6 7 8, 9, 10; 11: 12", 10);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });
});
