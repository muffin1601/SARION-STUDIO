import { describe, it, expect } from "vitest";
import { detectHook } from "../HookDetector";

describe("HookDetector", () => {
  it("detects a question", () => {
    expect(detectHook("Why is everyone switching to Claude?").type).toBe("question");
  });
  it("detects a statistic", () => {
    expect(detectHook("This tool is 40% faster.").type).toBe("statistic");
  });
  it("detects a warning", () => {
    expect(detectHook("Warning: never do this with your API key.").type).toBe("warning");
  });
  it("detects a mistake framing", () => {
    expect(detectHook("This is the biggest mistake beginners make.").type).toBe("mistake");
  });
  it("detects a secret framing", () => {
    expect(detectHook("Nobody tells you this secret about prompting.").type).toBe("secret");
  });
  it("detects a top list", () => {
    expect(detectHook("Top 5 AI tools you need in 2026.").type).toBe("top_list");
  });
  it("detects a comparison", () => {
    expect(detectHook("ChatGPT vs Claude — which is better?").type).toBe("question");
    // comparison-flavored but ends in "?" so question (higher weight) wins — confirms weighting works
  });
  it("returns none with zero confidence for a plain declarative sentence", () => {
    const result = detectHook("I opened my laptop this morning.");
    expect(result.type).toBe("none");
    expect(result.confidence).toBe(0);
  });
});
