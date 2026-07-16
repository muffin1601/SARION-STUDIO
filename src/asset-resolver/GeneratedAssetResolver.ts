import type { GenerationQueueItem } from "../generation-engine/types";
import type { UnifiedAsset } from "../provider-layer/types";
import type { VisualMemoryDocument } from "../visual-memory/types";
import type { ResolvedSceneAsset } from "./types";
import { findQueueItemForShot, findUnifiedAssetForShot, findVisualMemoryRecordForBeat } from "./AssetMatcher";

/**
 * Resolves one shot to a generated asset via tiers 2-4 (approved / reused / visual-memory) —
 * tier 1 (uploaded) and tiers 5-6 (placeholder/missing) are decided by `AssetPrioritizer`, which
 * calls this only after confirming no uploaded background asset exists for the beat.
 *
 * An explicitly rejected queue item (`approved === false`) is never used, at any tier — "never
 * bypass approved" cuts both ways.
 */
export function resolveGeneratedAssetForShot(
  shotId: string,
  beatId: string,
  queue: GenerationQueueItem[],
  unifiedAssets: UnifiedAsset[],
  visualMemory: VisualMemoryDocument
): ResolvedSceneAsset | null {
  const queueItem = findQueueItemForShot(queue, shotId);

  if (queueItem && queueItem.status === "succeeded" && queueItem.approved !== false) {
    const asset = findUnifiedAssetForShot(unifiedAssets, shotId);
    if (asset && asset.storageLocation) {
      return {
        source: queueItem.approved === true ? "generated_approved" : "generated_reused",
        publicPath: asset.storageLocation,
        provider: asset.provider,
        qualityScore: asset.qualityScore,
        shotId,
        matchedBy: queueItem.approved === true ? "approved-generation" : "unreviewed-successful-generation",
      };
    }
  }

  if (queueItem?.approved === false) return null; // explicitly rejected — never fall through to visual memory either

  const memoryRecord = findVisualMemoryRecordForBeat(visualMemory, beatId);
  if (memoryRecord && memoryRecord.publicPath) {
    return {
      source: "visual_memory",
      publicPath: memoryRecord.publicPath,
      shotId: memoryRecord.shotId,
      qualityScore: null,
      matchedBy: "visual-memory-reuse",
    };
  }

  return null;
}
