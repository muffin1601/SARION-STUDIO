import { describe, it, expect } from "vitest";
import { summarizeCostByProvider, checkBudget } from "../ProviderCostManager";
import type { UnifiedAsset } from "../types";

function asset(provider: string, cost: number): UnifiedAsset {
  return {
    assetId: `${provider}-${Math.random()}`, provider, model: "m", prompt: "p", seed: 1, resolution: "1080p",
    durationSeconds: 5, fps: 30, qualityScore: 80, cost, generationTimeMs: 1000, metadata: {}, storageLocation: "x",
  };
}

describe("ProviderCostManager", () => {
  it("summarizeCostByProvider aggregates real cost and count per provider", () => {
    const assets = [asset("a", 1.5), asset("a", 2.5), asset("b", 0.5)];
    const summary = summarizeCostByProvider(assets);
    const a = summary.find((s) => s.providerId === "a")!;
    const b = summary.find((s) => s.providerId === "b")!;
    expect(a.totalCost).toBeCloseTo(4);
    expect(a.assetCount).toBe(2);
    expect(b.totalCost).toBeCloseTo(0.5);
    expect(b.assetCount).toBe(1);
  });

  it("summarizeCostByProvider returns an empty array for no assets", () => {
    expect(summarizeCostByProvider([])).toEqual([]);
  });

  it("checkBudget reports withinBudget and remainingBudget correctly", () => {
    const assets = [asset("a", 3), asset("a", 2)];
    const under = checkBudget(assets, 10);
    expect(under.withinBudget).toBe(true);
    expect(under.totalCost).toBeCloseTo(5);
    expect(under.remainingBudget).toBeCloseTo(5);

    const over = checkBudget(assets, 4);
    expect(over.withinBudget).toBe(false);
    expect(over.remainingBudget).toBe(0);
  });
});
