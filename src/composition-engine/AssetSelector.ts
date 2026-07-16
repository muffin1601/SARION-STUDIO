import type { ChecklistItem, ChecklistStatusMap } from "../asset-engine/AssetChecklist";

export interface ResolvedChecklistAsset {
  item: ChecklistItem;
  publicPath: string;
}

/**
 * Resolves a checklist item to a real, usable file — or nothing. Single-upload-per-item for
 * this pass (the current data model: one upload overwrites the previous one, so there is only
 * ever one candidate), but kept as its own module/signature so a future multi-candidate scorer
 * (resolution/aspect ratio/quality/orientation/duration) can replace the body without any
 * caller (LayoutPlanner/TimelinePlanner/AudioPlanner) needing to change.
 */
export function resolveAsset(item: ChecklistItem, status: ChecklistStatusMap): ResolvedChecklistAsset | null {
  const entry = status[item.id];
  if (!entry || entry.status !== "uploaded" || !entry.uploadedAssetRef) return null;
  if ((entry.validation?.errors.length ?? 0) > 0) return null; // uploaded but invalid — never composited
  return { item, publicPath: entry.uploadedAssetRef.publicPath };
}

export function resolveAssetsForBeat(items: ChecklistItem[], beatId: string, status: ChecklistStatusMap): ResolvedChecklistAsset[] {
  return items
    .filter((i) => i.beatId === beatId)
    .map((i) => resolveAsset(i, status))
    .filter((r): r is ResolvedChecklistAsset => r !== null);
}
