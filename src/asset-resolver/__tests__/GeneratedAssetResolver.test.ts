import { describe, it, expect } from "vitest";
import { resolveGeneratedAssetForShot } from "../GeneratedAssetResolver";
import type { GenerationQueueItem, GenerationRequest } from "../../generation-engine/types";
import type { UnifiedAsset } from "../../provider-layer/types";
import { emptyVisualMemory } from "../../visual-memory/types";

function request(shotId: string): GenerationRequest {
  return {
    id: `gen-${shotId}`, shotId, modality: "text_to_video", subject: "s", characterIds: [], environmentId: null,
    props: [], lighting: "soft window", lens: "35mm", composition: "centered", movement: "static", durationSeconds: 3,
    emotion: "curious", visualStyle: "clean", aspectRatio: "9:16", resolution: "1080p", frameRate: 30,
    negativePrompt: "", brandStyle: "", seed: 1, priority: "normal",
  };
}

function queueItem(shotId: string, status: GenerationQueueItem["status"], approved?: boolean): GenerationQueueItem {
  return { id: `gen-${shotId}`, request: request(shotId), status, attempt: 1, estimatedSeconds: 10, progress: 1, createdAt: "now", updatedAt: "now", approved };
}

function asset(shotId: string): UnifiedAsset {
  return {
    assetId: `asset-gen-${shotId}`, provider: "local-fallback", model: "m", prompt: "p", seed: 1, resolution: "1080p",
    durationSeconds: 3, fps: 30, qualityScore: 90, cost: 0, generationTimeMs: 1000, metadata: {}, storageLocation: "gen.mp4",
  };
}

describe("GeneratedAssetResolver", () => {
  it("resolves to generated_approved when the queue item is explicitly approved", () => {
    const result = resolveGeneratedAssetForShot("s1", "beat-1", [queueItem("s1", "succeeded", true)], [asset("s1")], emptyVisualMemory());
    expect(result?.source).toBe("generated_approved");
    expect(result?.publicPath).toBe("gen.mp4");
  });

  it("resolves to generated_reused when succeeded but not yet reviewed", () => {
    const result = resolveGeneratedAssetForShot("s1", "beat-1", [queueItem("s1", "succeeded", undefined)], [asset("s1")], emptyVisualMemory());
    expect(result?.source).toBe("generated_reused");
  });

  it("never uses an explicitly rejected generation, and does not fall through to visual memory", () => {
    const memory = { ...emptyVisualMemory(), generatedShots: [{ shotId: "other", beatId: "beat-1", characterIds: [], environmentId: null, propIds: [], shotType: "medium" as const, lighting: "studio" as const, contentKey: "k", generatedAt: "now", publicPath: "memory.mp4", reuseCount: 0, lastUsedAt: null }] };
    const result = resolveGeneratedAssetForShot("s1", "beat-1", [queueItem("s1", "succeeded", false)], [asset("s1")], memory);
    expect(result).toBeNull();
  });

  it("falls back to visual memory when there is no queue record for this shot at all", () => {
    const memory = { ...emptyVisualMemory(), generatedShots: [{ shotId: "old-shot", beatId: "beat-1", characterIds: [], environmentId: null, propIds: [], shotType: "medium" as const, lighting: "studio" as const, contentKey: "k", generatedAt: "now", publicPath: "memory.mp4", reuseCount: 0, lastUsedAt: null }] };
    const result = resolveGeneratedAssetForShot("s1", "beat-1", [], [], memory);
    expect(result?.source).toBe("visual_memory");
    expect(result?.publicPath).toBe("memory.mp4");
  });

  it("returns null when there is nothing to resolve to at any tier", () => {
    expect(resolveGeneratedAssetForShot("s1", "beat-1", [], [], emptyVisualMemory())).toBeNull();
  });

  it("returns null when the queue item succeeded but the unified asset has no storage location", () => {
    const brokenAsset: UnifiedAsset = { ...asset("s1"), storageLocation: null as unknown as string };
    const result = resolveGeneratedAssetForShot("s1", "beat-1", [queueItem("s1", "succeeded", true)], [brokenAsset], emptyVisualMemory());
    expect(result).toBeNull();
  });
});
