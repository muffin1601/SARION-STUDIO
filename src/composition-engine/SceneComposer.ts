import type { Layer, Scene } from "../types";
import type { Beat } from "../story-engine/types";
import type { BeatDirection } from "../director/types";
import type { ChecklistItem, ChecklistStatusMap } from "../asset-engine/AssetChecklist";
import { CATEGORY_RULES, ZONE_ORDER, type CompositionZone } from "./CategoryRules";
import { resolveAsset, resolveAssetsForBeat, type ResolvedChecklistAsset } from "./AssetSelector";
import { planLayout, boxToTransform } from "./LayoutPlanner";
import { planTiming } from "./TimelinePlanner";
import { planCamera } from "./CameraPlanner";
import { planTransition } from "./TransitionPlanner";

export interface ComposedScenePatch {
  layers: Layer[];
  motionDirective: Scene["motionDirective"];
  transitionInPresetId: string;
}

function layerIdFor(item: ChecklistItem): string {
  return `asset-${item.id}`;
}

/** Builds one item's Layer — geometry from LayoutPlanner, timing/animation from TimelinePlanner.
 * Every checklist category funnels through this one function; there is no per-category
 * component or special-cased branch beyond the CATEGORY_RULES lookup itself. */
function buildLayer(resolved: ResolvedChecklistAsset, transform: { x: number; y: number; width: number; height: number }, beatStartSeconds: number, sceneDurationFrames: number, fps: number): Layer {
  const { item, publicPath } = resolved;
  const rule = CATEGORY_RULES[item.category];
  const timing = planTiming(item, beatStartSeconds, sceneDurationFrames, fps);

  return {
    id: layerIdFor(item),
    type: rule.layerType,
    props: rule.layerType === "particles" ? { seed: hashId(item.id) } : { src: publicPath, mediaType: item.acceptedFormats.some((f) => ["mp4", "mov", "webm"].includes(f)) ? "video" : "image", volume: 0 },
    transform: { x: transform.x, y: transform.y, width: transform.width, height: transform.height },
    animation: { enter: timing.animationEnter, exit: timing.animationExit },
    delayFrames: timing.delayFrames,
    startFrame: timing.startFrame,
    durationFrames: timing.durationFrames,
  };
}

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 1000;
}

/**
 * Composes one beat's full layer stack + camera directive + transition. This is the Composition
 * Engine's core: resolves every checklist item uploaded for this beat, groups them by
 * CategoryRules zone, lays each zone out via the existing collision-free layout templates, times
 * each item from its own AI-authored appearsAtSeconds/durationSeconds, and always produces a
 * real MotionDirective (previously only Inspector-configured scenes got one).
 */
export function composeScene(beat: Beat, fps: number, checklistItems: ChecklistItem[], status: ChecklistStatusMap, direction?: BeatDirection): ComposedScenePatch {
  const sceneDurationFrames = Math.max(Math.round((beat.end - beat.start) * fps), Math.round(0.5 * fps));
  const beatItems = checklistItems.filter((i) => i.beatId === beat.id);

  const visualResolved = resolveAssetsForBeat(
    beatItems.filter((i) => !CATEGORY_RULES[i.category].isAudio),
    beat.id,
    status
  );

  // Group by zone, in ZONE_ORDER, so the emitted layer array is already stack-ordered.
  const byZone = new Map<CompositionZone, ResolvedChecklistAsset[]>();
  for (const r of visualResolved) {
    // "transition"/"mask" category items are composited by TransitionPlanner (scene tail), not
    // as a normal zoned layer — skip here to avoid double-placing them.
    if (r.item.category === "transition" || r.item.category === "mask") continue;
    const zone = CATEGORY_RULES[r.item.category].zone;
    const list = byZone.get(zone) ?? [];
    list.push(r);
    byZone.set(zone, list);
  }

  const layers: Layer[] = [];
  for (const zone of ZONE_ORDER) {
    const items = byZone.get(zone) ?? [];
    if (items.length === 0) continue;
    const placed = planLayout(zone, items.map((r) => r.item.id));
    const placedById = new Map(placed.map((p) => [p.id, p.box]));
    for (const resolved of items) {
      const box = placedById.get(resolved.item.id);
      const transform = box ? boxToTransform(box) : { x: 0, y: 30, width: 60, height: 30 };
      layers.push(buildLayer(resolved, transform, beat.start, sceneDurationFrames, fps));
    }
  }

  const transitionAssetItem = beatItems.find((i) => (i.category === "transition" || i.category === "mask") && resolveAsset(i, status));
  const transitionAsset = transitionAssetItem ? resolveAsset(transitionAssetItem, status) ?? undefined : undefined;
  const transitionPlan = planTransition(beat.transitionInPresetId, sceneDurationFrames, fps, transitionAsset);
  if (transitionPlan.extraLayer) layers.push(transitionPlan.extraLayer);

  const motionDirective = planCamera(beat, fps, direction);

  return { layers, motionDirective, transitionInPresetId: transitionPlan.transitionInPresetId };
}
