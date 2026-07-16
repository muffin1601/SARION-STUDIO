import type { ChecklistItem, ChecklistStatusMap } from "../asset-engine/AssetChecklist";
import { resolveAssetsForBeat } from "../composition-engine/AssetSelector";

const BACKGROUND_CATEGORIES = new Set(["background_video", "stock_footage"]);

/** Tier 1 — an uploaded checklist background for this beat, if one resolves. Reuses the exact
 * same `resolveAssetsForBeat` the checklist-driven Composition Engine already uses; this just
 * narrows the result to the background categories so `AssetPrioritizer` can short-circuit
 * generated-shot binding when an upload already covers the beat's background zone. */
export function resolveUploadedBackgroundForBeat(items: ChecklistItem[], beatId: string, status: ChecklistStatusMap): string | null {
  const resolved = resolveAssetsForBeat(items, beatId, status).find((r) => BACKGROUND_CATEGORIES.has(r.item.category));
  return resolved ? resolved.publicPath : null;
}
