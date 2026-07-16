import { describe, it, expect } from "vitest";
import { extractTopics } from "../TopicAnalyzer";

describe("TopicAnalyzer", () => {
  it("extracts a money amount and an AI tool from 'ChatGPT costs $20'", () => {
    const topics = extractTopics("ChatGPT costs $20");
    expect(topics).toContain("ChatGPT");
    expect(topics.some((t) => t.includes("20"))).toBe(true);
  });

  it("extracts multiple brand mentions", () => {
    const topics = extractTopics("I tested ChatGPT, Claude, and Gemini");
    expect(topics).toEqual(expect.arrayContaining(["ChatGPT", "Claude", "Gemini"]));
  });

  it("returns an empty array for topic-free text", () => {
    expect(extractTopics("the quick fox jumped over it")).toEqual([]);
  });

  it("de-duplicates repeated topics", () => {
    const topics = extractTopics("ChatGPT is great, ChatGPT is fast");
    expect(topics.filter((t) => t.toLowerCase() === "chatgpt")).toHaveLength(1);
  });
});
