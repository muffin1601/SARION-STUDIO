import { describe, it, expect } from "vitest";
import { checkQuota, shouldDeprioritize } from "../ProviderQuotaManager";
import type { ProviderDeclaration } from "../types";
import type { GenerationHistoryEntry } from "../../generation-engine/GenerationHistory";

function makeProvider(dailyLimit: number | null): ProviderDeclaration {
  return {
    id: "p", name: "P", capabilities: ["text_to_video"], avgLatencyMs: 1000, qualityScore: 80, costPerUnit: 1,
    quota: { dailyLimit, monthlyLimit: null }, health: "available",
    supportedAspectRatios: [], durationRange: { minSeconds: 1, maxSeconds: 30 }, maxResolution: "1080p", supportedFps: [], apiVersion: "v1", isRealExecution: false,
  };
}

function entry(hoursAgo: number, now: Date): GenerationHistoryEntry {
  return { requestId: `r-${Math.random()}`, shotId: "s1", status: "ok", publicPath: "x", provider: "p", fromCache: false, createdAt: new Date(now.getTime() - hoursAgo * 60 * 60 * 1000).toISOString(), attempt: 1, score: 80 };
}

describe("ProviderQuotaManager", () => {
  const now = new Date("2026-07-16T12:00:00Z");

  it("null dailyLimit always reports nearLimit/exhausted false regardless of usage", () => {
    const history = [entry(1, now), entry(2, now), entry(3, now)];
    const status = checkQuota(makeProvider(null), history, now);
    expect(status.usedToday).toBe(3);
    expect(status.nearLimit).toBe(false);
    expect(status.exhausted).toBe(false);
  });

  it("only counts real history within the last 24h", () => {
    const history = [entry(1, now), entry(23, now), entry(25, now), entry(48, now)];
    const status = checkQuota(makeProvider(10), history, now);
    expect(status.usedToday).toBe(2);
  });

  it("nearLimit flips at 80% of dailyLimit, exhausted at 100%", () => {
    const provider = makeProvider(10);
    const near = checkQuota(provider, Array.from({ length: 8 }, () => entry(1, now)), now);
    expect(near.nearLimit).toBe(true);
    expect(near.exhausted).toBe(false);

    const exhausted = checkQuota(provider, Array.from({ length: 10 }, () => entry(1, now)), now);
    expect(exhausted.exhausted).toBe(true);
  });

  it("shouldDeprioritize is true when exhausted or near limit", () => {
    expect(shouldDeprioritize({ providerId: "p", usedToday: 10, dailyLimit: 10, nearLimit: true, exhausted: true })).toBe(true);
    expect(shouldDeprioritize({ providerId: "p", usedToday: 8, dailyLimit: 10, nearLimit: true, exhausted: false })).toBe(true);
    expect(shouldDeprioritize({ providerId: "p", usedToday: 1, dailyLimit: 10, nearLimit: false, exhausted: false })).toBe(false);
  });
});
