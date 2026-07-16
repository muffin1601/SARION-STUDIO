import type { Layer } from "../types";
import type { ResolvedChecklistAsset } from "./AssetSelector";

export interface TransitionPlan {
  transitionInPresetId: string;
  /** Extra layer for an uploaded transition/mask asset, positioned at the scene's tail — reuses
   * the generic `media` layer instead of a bespoke video-transition compositor. */
  extraLayer?: Layer;
}

/**
 * Transition selection is already rule-based (the Story Engine picks `transitionInPresetId`
 * from beat emotion/pace when the story is generated) — this planner passes that through
 * unchanged and only adds one thing: if the user uploaded a `transition` or `mask` checklist
 * asset for this beat, it's composited as a short full-bleed clip at the scene's tail so it's
 * actually used, not just tracked.
 */
export function planTransition(existingPresetId: string, sceneDurationFrames: number, fps: number, transitionAsset?: ResolvedChecklistAsset): TransitionPlan {
  if (!transitionAsset) return { transitionInPresetId: existingPresetId };

  const clipDurationSeconds = transitionAsset.item.durationSeconds ?? 1;
  const clipFrames = Math.max(1, Math.min(Math.round(clipDurationSeconds * fps), sceneDurationFrames));
  const startFrame = Math.max(0, sceneDurationFrames - clipFrames);

  const extraLayer: Layer = {
    id: `transition-${transitionAsset.item.id}`,
    type: "media",
    props: { src: transitionAsset.publicPath, volume: 0 },
    transform: { x: 0, y: 0, width: 100, height: 100, opacity: 0.9 },
    animation: { enter: "fadeIn", exit: "fadeIn" },
    startFrame,
    durationFrames: clipFrames,
    respectSafeArea: false,
  };

  return { transitionInPresetId: existingPresetId, extraLayer };
}
