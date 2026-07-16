import { describe, it, expect } from "vitest";
import { rankCandidates } from "../ProviderSelector";
import type { ProviderDeclaration, RoutingContext } from "../types";
import type { ProviderHealth } from "../../model-adapters/ProviderHealth";

const highQualityExpensive: ProviderDeclaration = {
  id: "expensive", name: "Expensive", capabilities: ["text_to_video"], avgLatencyMs: 9000, qualityScore: 95, costPerUnit: 10,
  quota: { dailyLimit: null, monthlyLimit: null }, health: "available",
  supportedAspectRatios: [], durationRange: { minSeconds: 1, maxSeconds: 30 }, maxResolution: "4K", supportedFps: [30], apiVersion: "v1", isRealExecution: false,
};
const cheapFast: ProviderDeclaration = {
  id: "cheap", name: "Cheap", capabilities: ["text_to_video"], avgLatencyMs: 500, qualityScore: 60, costPerUnit: 0.1,
  quota: { dailyLimit: null, monthlyLimit: null }, health: "available",
  supportedAspectRatios: [], durationRange: { minSeconds: 1, maxSeconds: 30 }, maxResolution: "1080p", supportedFps: [30], apiVersion: "v1", isRealExecution: false,
};
const localFallback: ProviderDeclaration = {
  id: "local-fallback", name: "Local", capabilities: ["text_to_video"], avgLatencyMs: 1500, qualityScore: 20, costPerUnit: 0,
  quota: { dailyLimit: null, monthlyLimit: null }, health: "available",
  supportedAspectRatios: [], durationRange: { minSeconds: 1, maxSeconds: 30 }, maxResolution: "4K", supportedFps: [30], apiVersion: "local-1", isRealExecution: true,
};

const context: RoutingContext = { capability: "text_to_video", mode: "balanced", aspectRatio: "9:16", resolution: "1080p", durationSeconds: 5, fps: 30 };
const health: ProviderHealth[] = [
  { adapterId: "expensive", status: "available", reason: "ok", recentAttempts: 1, recentFailures: 0 },
  { adapterId: "cheap", status: "available", reason: "ok", recentAttempts: 1, recentFailures: 0 },
  { adapterId: "local-fallback", status: "available", reason: "ok", recentAttempts: 1, recentFailures: 0 },
];

describe("ProviderSelector — rankCandidates", () => {
  it("highest_quality mode ranks the higher qualityScore provider first", () => {
    const ranked = rankCandidates([highQualityExpensive, cheapFast], { ...context, mode: "highest_quality" }, health, [], []);
    expect(ranked[0].provider.id).toBe("expensive");
  });

  it("lowest_cost mode ranks the cheaper provider first", () => {
    const ranked = rankCandidates([highQualityExpensive, cheapFast], { ...context, mode: "lowest_cost" }, health, [], []);
    expect(ranked[0].provider.id).toBe("cheap");
  });

  it("fastest mode ranks the lower-latency provider first", () => {
    const ranked = rankCandidates([highQualityExpensive, cheapFast], { ...context, mode: "fastest" }, health, [], []);
    expect(ranked[0].provider.id).toBe("cheap"); // cheap also has lower latency here
  });

  it("offline_only mode only ever considers isRealExecution providers", () => {
    const ranked = rankCandidates([highQualityExpensive, cheapFast, localFallback], { ...context, mode: "offline_only" }, health, [], []);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].provider.id).toBe("local-fallback");
  });

  it("excludes providers that don't support the request's real technical constraints", () => {
    const narrow: ProviderDeclaration = { ...cheapFast, id: "narrow", durationRange: { minSeconds: 1, maxSeconds: 3 } };
    const ranked = rankCandidates([narrow], context, health, [], []);
    expect(ranked).toHaveLength(0); // request wants 5s, narrow only supports up to 3s
  });

  it("a user-preferred provider gets boosted but health/quality still influence the ranking", () => {
    const ranked = rankCandidates([highQualityExpensive, cheapFast], { ...context, mode: "balanced", userPreferredProviderId: "cheap" }, health, [], []);
    expect(ranked[0].provider.id).toBe("cheap");
    expect(ranked[0].reasons).toContain("user-preferred provider");
  });

  it("unhealthy providers rank below healthy ones with the same declared quality", () => {
    const unhealthyHealth: ProviderHealth[] = [
      { adapterId: "expensive", status: "unavailable", reason: "no attempts", recentAttempts: 0, recentFailures: 0 },
      { adapterId: "cheap", status: "available", reason: "ok", recentAttempts: 1, recentFailures: 0 },
    ];
    const ranked = rankCandidates([{ ...highQualityExpensive, qualityScore: 61 }, cheapFast], { ...context, mode: "balanced" }, unhealthyHealth, [], []);
    expect(ranked[0].provider.id).toBe("cheap");
  });
});
