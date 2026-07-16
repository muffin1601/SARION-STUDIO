import { describe, it, expect } from "vitest";
import { computeCategoryPerformance, bestProviderForCategory, inferFeedbackFromHistory } from "../LearningEngine";
import type { ProviderFeedbackEntry } from "../LearningEngine";
import type { GenerationHistoryEntry } from "../../generation-engine/GenerationHistory";

const CATEGORY = "corporate_explainer" as ProviderFeedbackEntry["category"];

function feedback(providerId: string, approved: boolean, score: number): ProviderFeedbackEntry {
  return { providerId, category: CATEGORY, approved, score, createdAt: new Date().toISOString() };
}

describe("LearningEngine", () => {
  it("returns an empty array with no feedback recorded", () => {
    expect(computeCategoryPerformance([])).toEqual([]);
  });

  it("computes real avgScore/approvalRate/sampleSize per (provider, category)", () => {
    const feedbackList = [feedback("a", true, 90), feedback("a", false, 50), feedback("b", true, 100)];
    const perf = computeCategoryPerformance(feedbackList);
    const a = perf.find((p) => p.providerId === "a")!;
    const b = perf.find((p) => p.providerId === "b")!;
    expect(a.sampleSize).toBe(2);
    expect(a.avgScore).toBeCloseTo(70);
    expect(a.approvalRate).toBeCloseTo(0.5);
    expect(b.sampleSize).toBe(1);
    expect(b.approvalRate).toBe(1);
  });

  it("bestProviderForCategory returns null when there's no feedback for that category", () => {
    expect(bestProviderForCategory([], CATEGORY)).toBeNull();
  });

  it("bestProviderForCategory picks the provider with the best score*approval composite", () => {
    const feedbackList = [feedback("weak", true, 40), feedback("strong", true, 95)];
    expect(bestProviderForCategory(feedbackList, CATEGORY)).toBe("strong");
  });

  it("inferFeedbackFromHistory derives approved from a score threshold", () => {
    const history: GenerationHistoryEntry[] = [
      { requestId: "r1", shotId: "s1", status: "ok", publicPath: "x", provider: "a", fromCache: false, createdAt: new Date().toISOString(), attempt: 1, score: 85 },
      { requestId: "r2", shotId: "s2", status: "ok", publicPath: "x", provider: "a", fromCache: false, createdAt: new Date().toISOString(), attempt: 1, score: 40 },
    ];
    const inferred = inferFeedbackFromHistory(history, CATEGORY, 70);
    expect(inferred[0].approved).toBe(true);
    expect(inferred[1].approved).toBe(false);
  });
});
