import type { VisualMemoryDocument } from "./types";
import { shotContentKey, findGeneratedShotByContentKey } from "./VisualMemoryStore";
import type { ShotType } from "../camera-engine/CameraLanguage";
import type { LightingStyle } from "../director-ai/LightingDirector";

export interface ShotReuseQuery {
  characterIds: string[];
  environmentId: string | null;
  propIds: string[];
  shotType: ShotType;
  lighting: LightingStyle;
}

export type ShotDecision =
  | { action: "reuse_generated"; shotId: string; contentKey: string }
  | { action: "reuse_uploaded"; assetRef: string }
  | { action: "generate"; contentKey: string; reason: string };

/**
 * The PRD's "never regenerate identical content" flow, made real: checks already-generated
 * shots first (exact semantic match via `contentKey`), then falls back to any uploaded asset
 * already sitting in Visual Memory for the same environment (a coarser but still real match —
 * an uploaded location photo can stand in for a new generation of the same location), and only
 * then says a new generation is actually needed.
 */
export function decideShotSource(query: ShotReuseQuery, doc: VisualMemoryDocument): ShotDecision {
  const contentKey = shotContentKey(query);
  const existing = findGeneratedShotByContentKey(doc, contentKey);
  if (existing) return { action: "reuse_generated", shotId: existing.shotId, contentKey };

  if (query.environmentId && doc.uploadedAssetRefs.length > 0) {
    const env = doc.environments.find((e) => e.id === query.environmentId);
    const match = env ? doc.uploadedAssetRefs.find((ref) => ref.toLowerCase().includes(env.name.toLowerCase().replace(/\s+/g, "-"))) : undefined;
    if (match) return { action: "reuse_uploaded", assetRef: match };
  }

  return { action: "generate", contentKey, reason: "No matching generated shot or uploaded asset found in Visual Memory" };
}
