import { describe, it, expect } from "vitest";
import { route } from "../ProviderRouter";
import { registerProvider } from "../ProviderRegistry";
import type { ProviderDeclaration, RoutingContext } from "../types";
import type { GenerationHistoryEntry } from "../../generation-engine/GenerationHistory";

function makeProvider(id: string, quality: number, real = false): ProviderDeclaration {
  return {
    id, name: id, capabilities: ["text_to_video"], avgLatencyMs: 1000, qualityScore: quality, costPerUnit: 1,
    quota: { dailyLimit: null, monthlyLimit: null }, health: "unavailable",
    supportedAspectRatios: [], durationRange: { minSeconds: 1, maxSeconds: 30 }, maxResolution: "1080p", supportedFps: [], apiVersion: "v1", isRealExecution: real,
  };
}

const context: RoutingContext = { capability: "text_to_video", mode: "highest_quality", aspectRatio: "9:16", resolution: "1080p", durationSeconds: 5, fps: 30 };

describe("ProviderRouter — route", () => {
  it("chooses the top-ranked real candidate and reports a real fallback order", () => {
    let registry: ProviderDeclaration[] = [];
    registry = registerProvider(registry, makeProvider("high", 90));
    registry = registerProvider(registry, makeProvider("low", 40));

    const history: GenerationHistoryEntry[] = [
      { requestId: "r1", shotId: "s1", status: "ok", publicPath: "x", provider: "high", fromCache: false, createdAt: new Date().toISOString(), attempt: 1, score: 90 },
      { requestId: "r2", shotId: "s2", status: "ok", publicPath: "x", provider: "low", fromCache: false, createdAt: new Date().toISOString(), attempt: 1, score: 40 },
    ];

    const decision = route(registry, context, history);
    expect(decision.chosen?.id).toBe("high");
    expect(decision.fallbackOrder).toEqual(["high", "low"]);
  });

  it("returns chosen: null when no provider declares the requested capability", () => {
    const registry = registerProvider([], { ...makeProvider("voice-only", 90), capabilities: ["voice"] });
    const decision = route(registry, context, []);
    expect(decision.chosen).toBeNull();
    expect(decision.candidates).toEqual([]);
  });

  it("offline_only mode only ever routes to a real-execution provider even at the top of the registry", () => {
    let registry: ProviderDeclaration[] = [];
    registry = registerProvider(registry, makeProvider("commercial", 95));
    registry = registerProvider(registry, makeProvider("local-fallback", 20, true));

    const decision = route(registry, { ...context, mode: "offline_only" }, []);
    expect(decision.chosen?.id).toBe("local-fallback");
  });
});
