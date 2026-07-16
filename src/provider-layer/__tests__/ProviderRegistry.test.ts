import { describe, it, expect } from "vitest";
import { registerProvider, findProvider, findByCapability, updateProviderHealth } from "../ProviderRegistry";
import type { ProviderDeclaration } from "../types";

function makeProvider(id: string, caps: ProviderDeclaration["capabilities"]): ProviderDeclaration {
  return {
    id, name: id, capabilities: caps, avgLatencyMs: 1000, qualityScore: 80, costPerUnit: 1,
    quota: { dailyLimit: null, monthlyLimit: null }, health: "unavailable",
    supportedAspectRatios: [], durationRange: { minSeconds: 1, maxSeconds: 30 }, maxResolution: "1080p",
    supportedFps: [], apiVersion: "v1", isRealExecution: false,
  };
}

describe("ProviderRegistry", () => {
  it("registers and finds providers by id", () => {
    let registry = registerProvider([], makeProvider("a", ["voice"]));
    registry = registerProvider(registry, makeProvider("b", ["music"]));
    expect(findProvider(registry, "a")?.id).toBe("a");
    expect(findProvider(registry, "missing")).toBeUndefined();
  });

  it("rejects registering a duplicate id", () => {
    const registry = registerProvider([], makeProvider("a", ["voice"]));
    expect(() => registerProvider(registry, makeProvider("a", ["music"]))).toThrowError(/already registered/);
  });

  it("findByCapability filters correctly", () => {
    let registry = registerProvider([], makeProvider("a", ["voice", "music"]));
    registry = registerProvider(registry, makeProvider("b", ["music"]));
    registry = registerProvider(registry, makeProvider("c", ["text_to_video"]));
    expect(findByCapability(registry, "music").map((p) => p.id).sort()).toEqual(["a", "b"]);
    expect(findByCapability(registry, "text_to_video").map((p) => p.id)).toEqual(["c"]);
  });

  it("updateProviderHealth updates only the targeted provider", () => {
    let registry = registerProvider([], makeProvider("a", ["voice"]));
    registry = registerProvider(registry, makeProvider("b", ["voice"]));
    registry = updateProviderHealth(registry, "a", "available");
    expect(findProvider(registry, "a")?.health).toBe("available");
    expect(findProvider(registry, "b")?.health).toBe("unavailable");
  });
});
