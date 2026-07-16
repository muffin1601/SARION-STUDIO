import type { ChecklistItem, ChecklistStatusMap } from "../asset-engine/AssetChecklist";
import type { GenerationQueueItem } from "../generation-engine/types";
import type { UnifiedAsset } from "../provider-layer/types";
import type { VisualMemoryDocument } from "../visual-memory/types";
import type { ProductionShot } from "../director-ai/types";
import type { ResolvedSceneAsset } from "./types";
import { resolveUploadedBackgroundForBeat } from "./UploadedAssetResolver";
import { resolveGeneratedAssetForShot } from "./GeneratedAssetResolver";

export interface ShotResolution {
  shot: ProductionShot;
  resolved: ResolvedSceneAsset;
}

export interface BeatBackgroundResolution {
  /** Non-null means an uploaded checklist background wins outright — `shotResolutions` is empty
   * and the caller should not bind any generated layers for this beat. */
  uploadedPublicPath: string | null;
  shotResolutions: ShotResolution[];
}

/**
 * The full priority chain for one beat's background zone: uploaded short-circuits everything;
 * otherwise every `generate`-decision shot is resolved independently (a beat's several shots can
 * land on different tiers — one approved, one still reused, one missing).
 */
export function prioritizeBeatBackground(
  checklistItems: ChecklistItem[],
  beatId: string,
  checklistStatus: ChecklistStatusMap,
  generateShots: ProductionShot[],
  queue: GenerationQueueItem[],
  unifiedAssets: UnifiedAsset[],
  visualMemory: VisualMemoryDocument
): BeatBackgroundResolution {
  const uploadedPublicPath = resolveUploadedBackgroundForBeat(checklistItems, beatId, checklistStatus);
  if (uploadedPublicPath) return { uploadedPublicPath, shotResolutions: [] };

  const shotResolutions: ShotResolution[] = generateShots.map((shot) => {
    const resolved = resolveGeneratedAssetForShot(shot.id, beatId, queue, unifiedAssets, visualMemory);
    return { shot, resolved: resolved ?? { source: "missing", publicPath: null, shotId: shot.id, matchedBy: "no-resolvable-asset" } };
  });

  return { uploadedPublicPath: null, shotResolutions };
}
