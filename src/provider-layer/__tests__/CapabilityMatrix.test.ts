import { describe, it, expect } from "vitest";
import { isValidCapability, hasCapability, supportsRequest } from "../CapabilityMatrix";
import type { ProviderDeclaration } from "../types";

const provider: ProviderDeclaration = {
  id: "p1", name: "P1", capabilities: ["text_to_video"], avgLatencyMs: 1000, qualityScore: 80, costPerUnit: 1,
  quota: { dailyLimit: null, monthlyLimit: null }, health: "available",
  supportedAspectRatios: ["9:16"], durationRange: { minSeconds: 2, maxSeconds: 10 }, maxResolution: "1080p",
  supportedFps: [30], apiVersion: "v1", isRealExecution: false,
};

describe("CapabilityMatrix", () => {
  it("validates real capability strings only", () => {
    expect(isValidCapability("text_to_video")).toBe(true);
    expect(isValidCapability("teleportation")).toBe(false);
  });

  it("hasCapability checks the provider's real declared list", () => {
    expect(hasCapability(provider, "text_to_video")).toBe(true);
    expect(hasCapability(provider, "voice")).toBe(false);
  });

  it("supportsRequest checks real aspect ratio/duration/fps limits", () => {
    expect(supportsRequest(provider, { aspectRatio: "9:16", durationSeconds: 5, fps: 30 })).toBe(true);
    expect(supportsRequest(provider, { aspectRatio: "16:9", durationSeconds: 5, fps: 30 })).toBe(false);
    expect(supportsRequest(provider, { aspectRatio: "9:16", durationSeconds: 20, fps: 30 })).toBe(false);
    expect(supportsRequest(provider, { aspectRatio: "9:16", durationSeconds: 5, fps: 60 })).toBe(false);
  });

  it("empty supportedAspectRatios/supportedFps means no restriction", () => {
    const permissive = { ...provider, supportedAspectRatios: [], supportedFps: [] };
    expect(supportsRequest(permissive, { aspectRatio: "1:1", durationSeconds: 5, fps: 24 })).toBe(true);
  });
});
