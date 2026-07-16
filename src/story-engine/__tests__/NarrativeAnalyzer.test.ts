import { describe, it, expect } from "vitest";
import { classifyNarrativePurpose } from "../NarrativeAnalyzer";

describe("NarrativeAnalyzer", () => {
  it("always classifies the first sentence as hook, regardless of content", () => {
    expect(classifyNarrativePurpose("The sky is blue.", 0, 5)).toBe("hook");
  });

  it("always classifies the last sentence as cta, regardless of content", () => {
    expect(classifyNarrativePurpose("The sky is blue.", 4, 5)).toBe("cta");
  });

  it("classifies a subscribe-style middle sentence as cta by content", () => {
    expect(classifyNarrativePurpose("Please subscribe for more.", 2, 5)).toBe("cta");
  });

  it("classifies problem language", () => {
    expect(classifyNarrativePurpose("You're wasting money every month.", 1, 5)).toBe("problem");
  });

  it("classifies why/explanation language", () => {
    expect(classifyNarrativePurpose("Here's why this actually works.", 2, 5)).toBe("why");
  });

  it("classifies comparison language", () => {
    expect(classifyNarrativePurpose("Claude is better than ChatGPT for code.", 2, 5)).toBe("comparison");
  });

  it("falls back to why for unclassifiable middle content", () => {
    expect(classifyNarrativePurpose("It was a quiet afternoon.", 2, 5)).toBe("why");
  });
});
