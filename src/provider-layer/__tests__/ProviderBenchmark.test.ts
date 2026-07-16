import { describe, it, expect } from "vitest";
import { benchmarkProvider, benchmarkAllProviders, rankByBenchmark } from "../ProviderBenchmark";
import type { GenerationHistoryEntry } from "../../generation-engine/GenerationHistory";

function entry(provider: string, status: "ok" | "error", attempt: number, score: number, fromCache: boolean): GenerationHistoryEntry {
  return { requestId: `${provider}-${attempt}-${Math.random()}`, shotId: "s1", status, publicPath: "x", provider, fromCache, createdAt: new Date().toISOString(), attempt, score };
}

describe("ProviderBenchmark", () => {
  it("returns a zeroed result for a provider with no history", () => {
    const result = benchmarkProvider("unused", []);
    expect(result).toEqual({ providerId: "unused", attempts: 0, successRate: 0, retryRate: 0, avgScore: 0, cacheHitRate: 0 });
  });

  it("computes real success/retry/score/cache rates from history", () => {
    const history = [
      entry("a", "ok", 1, 90, false),
      entry("a", "ok", 2, 80, true),
      entry("a", "error", 1, 0, false),
    ];
    const result = benchmarkProvider("a", history);
    expect(result.attempts).toBe(3);
    expect(result.successRate).toBeCloseTo(2 / 3);
    expect(result.retryRate).toBeCloseTo(1 / 3); // one entry had attempt=2 -> 1 retry
    expect(result.avgScore).toBeCloseTo((90 + 80 + 0) / 3);
    expect(result.cacheHitRate).toBeCloseTo(1 / 3);
  });

  it("benchmarkAllProviders maps over provider ids independently", () => {
    const history = [entry("a", "ok", 1, 100, false), entry("b", "error", 1, 0, false)];
    const results = benchmarkAllProviders(["a", "b", "c"], history);
    expect(results.map((r) => r.providerId)).toEqual(["a", "b", "c"]);
    expect(results[2].attempts).toBe(0);
  });

  it("rankByBenchmark sorts by successRate*avgScore descending", () => {
    const results = [
      { providerId: "low", attempts: 1, successRate: 0.5, retryRate: 0, avgScore: 50, cacheHitRate: 0 },
      { providerId: "high", attempts: 1, successRate: 1, retryRate: 0, avgScore: 90, cacheHitRate: 0 },
    ];
    expect(rankByBenchmark(results).map((r) => r.providerId)).toEqual(["high", "low"]);
  });
});
