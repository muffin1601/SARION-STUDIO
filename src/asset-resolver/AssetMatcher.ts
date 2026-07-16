import type { GenerationQueueItem } from "../generation-engine/types";
import type { UnifiedAsset } from "../provider-layer/types";
import type { VisualMemoryDocument, GeneratedShotRecord } from "../visual-memory/types";

export function findQueueItemForShot(queue: GenerationQueueItem[], shotId: string): GenerationQueueItem | undefined {
  return queue.find((item) => item.request.shotId === shotId);
}

/** `unified-assets.json` entries are keyed `asset-gen-<shotId>` — the exact id
 * `GenerationPlanner.requestFromShot`/`generation.ts` already assign (`gen-${shot.id}` as the
 * request id, `asset-${request.id}` as the asset id). Reused here rather than re-derived from a
 * new convention. */
export function findUnifiedAssetForShot(assets: UnifiedAsset[], shotId: string): UnifiedAsset | undefined {
  return assets.find((a) => a.assetId === `asset-gen-${shotId}`);
}

export function findVisualMemoryRecordForBeat(memory: VisualMemoryDocument, beatId: string): GeneratedShotRecord | undefined {
  return memory.generatedShots.find((r) => r.beatId === beatId && r.publicPath);
}
