import type { ChecklistItem } from "../asset-engine/AssetChecklist";
import { CATEGORY_RULES } from "./CategoryRules";

export interface LayerTiming {
  delayFrames: number;
  /** Local-to-scene start/duration — undefined means "spans the whole scene" (Layer's default). */
  startFrame?: number;
  durationFrames?: number;
  animationEnter: string;
  animationExit?: string;
}

/**
 * Computes a checklist item's on-screen timing within its scene — no hardcoded values, every
 * number derives from the item's own `appearsAtSeconds`/`durationSeconds` (both AI-authored,
 * grounded in the real beat) clamped to the scene's actual frame bounds.
 */
export function planTiming(item: ChecklistItem, beatStartSeconds: number, sceneDurationFrames: number, fps: number): LayerTiming {
  const rule = CATEGORY_RULES[item.category];
  const localStartSeconds = Math.max(0, item.appearsAtSeconds - beatStartSeconds);
  const localStartFrame = Math.round(localStartSeconds * fps);

  // No explicit duration (static categories: logo/icon/chart/screenshot/branding/...) → the
  // item spans from its entrance to the end of the scene, same as every pre-existing layer.
  if (item.durationSeconds === undefined) {
    return {
      delayFrames: Math.min(localStartFrame, Math.max(0, sceneDurationFrames - 1)),
      animationEnter: rule.defaultAnimation.enter,
    };
  }

  const requestedDurationFrames = Math.round(item.durationSeconds * fps);
  const clampedStart = Math.min(localStartFrame, Math.max(0, sceneDurationFrames - 1));
  const clampedDuration = Math.max(1, Math.min(requestedDurationFrames, sceneDurationFrames - clampedStart));
  const endsBeforeScene = clampedStart + clampedDuration < sceneDurationFrames;

  return {
    delayFrames: 0, // local Sequence already starts at the layer's own frame 0
    startFrame: clampedStart,
    durationFrames: clampedDuration,
    animationEnter: rule.defaultAnimation.enter,
    animationExit: endsBeforeScene ? rule.defaultAnimation.exit : undefined,
  };
}
