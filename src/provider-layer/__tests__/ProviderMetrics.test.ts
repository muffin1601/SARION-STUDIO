import { describe, it, expect } from "vitest";
import { computeProviderAnalytics, computeAllProviderAnalytics } from "../ProviderMetrics";
import type { GenerationHistoryEntry } from "../../generation-engine/GenerationHistory";
import type { UnifiedAsset } from "../types";

function historyEntry(overrides: Partial<GenerationHistoryEntry>): GenerationHistoryEntry {
  return { requestId: `r-${Math.random()}`, shotId: "s1", status: "ok", publicPath: "x", provider: "a", fromCache: false, createdAt: new Date().toISOString(), attempt: 1, score: 80, ...overrides };
}

function asset(overrides: Partial<UnifiedAsset>): UnifiedAsset {
  return {
    assetId: `a-${Math.random()}`, provider: "a", model: "m", prompt: "p", seed: 1, resolution: "1080p",
    durationSeconds: 5, fps: 30, qualityScore: 80, cost: 1, generationTimeMs: 1000, metadata: {}, storageLocation: "x", ...overrides,
  };
}

describe("ProviderMetrics", () => {
  it("returns zeroed analytics for a provider with no history or assets", () => {
    const result = computeProviderAnalytics("unused", [], []);
    expect(result).toEqual({ providerId: "unused", usageCount: 0, totalCost: 0, avgLatencyMs: 0, retries: 0, avgQuality: 0, cacheHits: 0, fallbacksTriggered: 0, successRate: 0 });
  });

  it("computes real aggregate stats from history and assets", () => {
    const history = [
      historyEntry({ status: "ok", attempt: 1, score: 90, fromCache: false }),
      historyEntry({ status: "ok", attempt: 2, score: 70, fromCache: true }),
      historyEntry({ status: "error", attempt: 1, score: 0, fromCache: false }),
    ];
    const assets = [asset({ cost: 2, generationTimeMs: 2000 }), asset({ cost: 3, generationTimeMs: 4000 })];
    const result = computeProviderAnalytics("a", history, assets);

    expect(result.usageCount).toBe(3);
    expect(result.totalCost).toBeCloseTo(5);
    expect(result.avgLatencyMs).toBeCloseTo(3000);
    expect(result.retries).toBe(1);
    expect(result.avgQuality).toBeCloseTo((90 + 70 + 0) / 3);
    expect(result.cacheHits).toBe(1);
    expect(result.fallbacksTriggered).toBe(1);
    expect(result.successRate).toBeCloseTo(2 / 3);
  });

  it("computeAllProviderAnalytics maps independently over provider ids", () => {
    const history = [historyEntry({ provider: "a" }), historyEntry({ provider: "b", status: "error" })];
    const results = computeAllProviderAnalytics(["a", "b", "c"], history, []);
    expect(results.map((r) => r.providerId)).toEqual(["a", "b", "c"]);
    expect(results[2].usageCount).toBe(0);
  });
});
