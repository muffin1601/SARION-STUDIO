import { describe, it, expect } from "vitest";
import { findQueueItemForShot, findUnifiedAssetForShot, findVisualMemoryRecordForBeat } from "../AssetMatcher";
import type { GenerationQueueItem, GenerationRequest } from "../../generation-engine/types";
import type { UnifiedAsset } from "../../provider-layer/types";
import { emptyVisualMemory } from "../../visual-memory/types";

function request(shotId: string): GenerationRequest {
  return {
    id: `gen-${shotId}`, shotId, modality: "text_to_video", subject: "s", characterIds: [], environmentId: null,
    props: [], lighting: "soft", lens: "35mm", composition: "centered", movement: "static", durationSeconds: 3,
    emotion: "curious", visualStyle: "clean", aspectRatio: "9:16", resolution: "1080p", frameRate: 30,
    negativePrompt: "", brandStyle: "", seed: 1, priority: "normal",
  };
}

function queueItem(shotId: string, status: GenerationQueueItem["status"]): GenerationQueueItem {
  return { id: `gen-${shotId}`, request: request(shotId), status, attempt: 1, estimatedSeconds: 10, progress: 1, createdAt: "now", updatedAt: "now" };
}

function asset(shotId: string): UnifiedAsset {
  return {
    assetId: `asset-gen-${shotId}`, provider: "local-fallback", model: "m", prompt: "p", seed: 1, resolution: "1080p",
    durationSeconds: 3, fps: 30, qualityScore: 90, cost: 0, generationTimeMs: 1000, metadata: {}, storageLocation: "x.mp4",
  };
}

describe("AssetMatcher", () => {
  it("findQueueItemForShot finds by request.shotId", () => {
    const queue = [queueItem("shot-1", "succeeded"), queueItem("shot-2", "failed")];
    expect(findQueueItemForShot(queue, "shot-2")?.status).toBe("failed");
    expect(findQueueItemForShot(queue, "shot-missing")).toBeUndefined();
  });

  it("findUnifiedAssetForShot uses the asset-gen-<shotId> id convention", () => {
    const assets = [asset("shot-1")];
    expect(findUnifiedAssetForShot(assets, "shot-1")?.assetId).toBe("asset-gen-shot-1");
    expect(findUnifiedAssetForShot(assets, "shot-2")).toBeUndefined();
  });

  it("findVisualMemoryRecordForBeat only returns records with a real publicPath", () => {
    const memory = {
      ...emptyVisualMemory(),
      generatedShots: [
        { shotId: "s1", beatId: "beat-1", characterIds: [], environmentId: null, propIds: [], shotType: "medium" as const, lighting: "studio" as const, contentKey: "k", generatedAt: "now", publicPath: "x.mp4", reuseCount: 0, lastUsedAt: null },
        { shotId: "s2", beatId: "beat-2", characterIds: [], environmentId: null, propIds: [], shotType: "medium" as const, lighting: "studio" as const, contentKey: "k2", generatedAt: "now", publicPath: null, reuseCount: 0, lastUsedAt: null },
      ],
    };
    expect(findVisualMemoryRecordForBeat(memory, "beat-1")?.shotId).toBe("s1");
    expect(findVisualMemoryRecordForBeat(memory, "beat-2")).toBeUndefined();
    expect(findVisualMemoryRecordForBeat(memory, "beat-3")).toBeUndefined();
  });
});
