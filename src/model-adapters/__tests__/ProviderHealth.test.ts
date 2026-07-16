import { describe, it, expect } from "vitest";
import { computeProviderHealth } from "../ProviderHealth";
import type { GenerationHistoryEntry } from "../../generation-engine/GenerationHistory";

function entry(provider: string, status: "ok" | "not_configured" | "error"): GenerationHistoryEntry {
  return { requestId: "r1", shotId: "s1", status, publicPath: null, provider, fromCache: false, createdAt: "x", attempt: 1, score: 0 };
}

describe("computeProviderHealth", () => {
  it("reports unavailable with zero attempts recorded", () => {
    const health = computeProviderHealth("stub-text-to-video", []);
    expect(health.status).toBe("unavailable");
    expect(health.recentAttempts).toBe(0);
  });

  it("reports unavailable when every recent attempt is not_configured — the real, current state", () => {
    const history = [entry("stub-text-to-video", "not_configured"), entry("stub-text-to-video", "not_configured")];
    const health = computeProviderHealth("stub-text-to-video", history);
    expect(health.status).toBe("unavailable");
    expect(health.reason).toMatch(/no real provider/i);
  });

  it("reports available when recent attempts are mostly succeeding (failure rate <= 30%)", () => {
    const history = [entry("real-provider", "ok"), entry("real-provider", "ok"), entry("real-provider", "ok"), entry("real-provider", "ok"), entry("real-provider", "error")];
    const health = computeProviderHealth("real-provider", history);
    expect(health.status).toBe("available");
  });

  it("reports slow when failure rate is elevated (>30%) but not total", () => {
    const history = [entry("real-provider", "ok"), entry("real-provider", "error"), entry("real-provider", "error")];
    const health = computeProviderHealth("real-provider", history);
    expect(health.status).toBe("slow");
  });

  it("only counts history entries for the requested adapter", () => {
    const history = [entry("other-adapter", "ok"), entry("other-adapter", "ok")];
    const health = computeProviderHealth("stub-text-to-video", history);
    expect(health.recentAttempts).toBe(0);
  });
});
