import { describe, it, expect } from "vitest";
import { prioritizeBeatBackground } from "../AssetPrioritizer";
import type { ChecklistItem, ChecklistStatusMap } from "../../asset-engine/AssetChecklist";
import type { GenerationQueueItem, GenerationRequest } from "../../generation-engine/types";
import type { UnifiedAsset } from "../../provider-layer/types";
import type { ProductionShot } from "../../director-ai/types";
import { emptyVisualMemory } from "../../visual-memory/types";

function shot(id: string, beatId: string, order: number): ProductionShot {
  return {
    id, beatId, order, shotType: "medium", lensMm: 35, movement: "static", durationSeconds: 3, emotion: "curious",
    composition: "centered", characterNames: [], environmentName: null, propNames: [], startFrame: order * 90, durationFrames: 90,
    lighting: "studio",
    prompt: {
      shotId: id, subject: "s", environment: "e", props: [], lighting: "studio", lens: "35mm", composition: "centered",
      movement: "static", emotion: "curious", style: "clean", cameraPath: "none", colorPalette: [], durationSeconds: 3,
      aspectRatio: "9:16", frameRate: 30, resolution: "1080p", negativePrompts: [],
    },
    decision: { action: "generate", contentKey: `${id}-key`, reason: "test" },
  };
}

function request(shotId: string): GenerationRequest {
  return {
    id: `gen-${shotId}`, shotId, modality: "text_to_video", subject: "s", characterIds: [], environmentId: null,
    props: [], lighting: "studio", lens: "35mm", composition: "centered", movement: "static", durationSeconds: 3,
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

const uploadedItem: ChecklistItem = {
  id: "bg-1", beatId: "beat-1", sceneIndex: 1, category: "background_video", name: "bg", purpose: "p", description: "d",
  searchKeywords: [], aiPrompt: "p", style: [], orientation: "portrait", quality: "1080p", acceptedFormats: ["mp4"],
  appearsAtSeconds: 0, required: true,
};
const uploadedStatus: ChecklistStatusMap = { "bg-1": { status: "uploaded", uploadedAssetRef: { category: "background_video", id: "bg-1", publicPath: "upload.mp4" }, updatedAt: "now" } };

describe("AssetPrioritizer — prioritizeBeatBackground", () => {
  it("an uploaded background wins outright, with no per-shot resolution performed", () => {
    const result = prioritizeBeatBackground([uploadedItem], "beat-1", uploadedStatus, [shot("s1", "beat-1", 0)], [], [], emptyVisualMemory());
    expect(result.uploadedPublicPath).toBe("upload.mp4");
    expect(result.shotResolutions).toEqual([]);
  });

  it("with no upload, resolves each generate-decision shot independently — mixed tiers in one beat", () => {
    const shots = [shot("s1", "beat-1", 0), shot("s2", "beat-1", 1)];
    const queue = [queueItem("s1", "succeeded", true), queueItem("s2", "failed")];
    const assets = [asset("s1")];
    const result = prioritizeBeatBackground([], "beat-1", {}, shots, queue, assets, emptyVisualMemory());
    expect(result.uploadedPublicPath).toBeNull();
    expect(result.shotResolutions).toHaveLength(2);
    expect(result.shotResolutions[0].resolved.source).toBe("generated_approved");
    expect(result.shotResolutions[1].resolved.source).toBe("missing");
  });
});
