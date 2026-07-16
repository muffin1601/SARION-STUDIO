import { describe, it, expect } from "vitest";
import { nextCandidate, fallbackOrder, allExhausted } from "../ProviderFallbackManager";
import type { RoutingCandidate, ProviderDeclaration } from "../types";

function candidate(id: string): RoutingCandidate {
  const provider: ProviderDeclaration = {
    id, name: id, capabilities: ["text_to_video"], avgLatencyMs: 1000, qualityScore: 80, costPerUnit: 1,
    quota: { dailyLimit: null, monthlyLimit: null }, health: "available",
    supportedAspectRatios: [], durationRange: { minSeconds: 1, maxSeconds: 30 }, maxResolution: "1080p", supportedFps: [], apiVersion: "v1", isRealExecution: false,
  };
  return { provider, score: 1, reasons: [] };
}

describe("ProviderFallbackManager", () => {
  const ranked = [candidate("a"), candidate("b"), candidate("c")];

  it("nextCandidate returns the first candidate that hasn't failed yet", () => {
    expect(nextCandidate(ranked, new Set())?.provider.id).toBe("a");
    expect(nextCandidate(ranked, new Set(["a"]))?.provider.id).toBe("b");
    expect(nextCandidate(ranked, new Set(["a", "b"]))?.provider.id).toBe("c");
  });

  it("nextCandidate returns null once every candidate has failed", () => {
    expect(nextCandidate(ranked, new Set(["a", "b", "c"]))).toBeNull();
  });

  it("fallbackOrder reports the real ranked id order", () => {
    expect(fallbackOrder(ranked)).toEqual(["a", "b", "c"]);
  });

  it("allExhausted is true only when every candidate has failed", () => {
    expect(allExhausted(ranked, new Set(["a", "b"]))).toBe(false);
    expect(allExhausted(ranked, new Set(["a", "b", "c"]))).toBe(true);
  });
});
